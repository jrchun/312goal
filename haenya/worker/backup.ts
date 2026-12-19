/**
 * 자동 백업 (사용자 결정 2026-12-12: 무료로 직접 백업). wrangler.jsonc의 cron(30분마다)이 부른다.
 *
 * - 백업 전용 계정 backup@system.haenya.app 으로 로그인한다(비밀번호 = HMAC(HAENYA_AUTH_SECRET, 이메일), 가입·되찾기와 같은 방식).
 *   계정이 없으면 만든다. DB `backup_users`에 들어 있어야 백업 함수가 열린다(처음 한 번 운영자가 SQL로 넣는다).
 * - DB: 서울 날짜로 하루 한 번 backup_dump() → KV `db/YYYY-MM-DD.json` (14일 뒤 저절로 지워짐).
 * - 사진: backup_photo_paths()와 KV `photos-index`를 비교해 새 사진은 한 번에 40장까지 `photo/<경로>`로 복사하고,
 *   지운 사진은 복사본도 지운다(무료 Worker는 한 번에 바깥 요청 50개까지라 나눠서. 30분마다 도니 하루 1900장까지).
 * - 결과는 DB backup_log. 확인: bash scripts/db-apply.sh "select * from backup_log order by id desc limit 5"
 * 되살리는 법: docs/backup.md
 */
import { passwordFor } from '../functions/api/register';

type KV = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string | ArrayBuffer, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
};

export type BackupEnv = {
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
  HAENYA_AUTH_SECRET?: string;
  BACKUP?: KV;
};

export const BACKUP_EMAIL = 'backup@system.haenya.app';
const PER_RUN = 40; // 사진 복사 (바깥 요청: 로그인 1~2 + DB 2~3 + 사진 40 < 50)
const GONE_PER_RUN = 200; // 지운 사진 복사본 지우기 (KV 작업)
const DB_TTL = 14 * 86400;

/** 서울 날짜 YYYY-MM-DD */
const kstDate = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

async function login(url: string, anon: string, password: string): Promise<string> {
  const headers = { apikey: anon, 'Content-Type': 'application/json' };
  const body = JSON.stringify({ email: BACKUP_EMAIL, password });
  let r = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: 'POST', headers, body });
  // 처음 한 번: 계정이 없으면 만든다(이메일 확인이 꺼져 있어 바로 로그인된다)
  if (r.status === 400) r = await fetch(`${url}/auth/v1/signup`, { method: 'POST', headers, body });
  if (!r.ok) throw new Error(`login ${r.status}`);
  const j = (await r.json()) as { access_token?: string };
  if (!j.access_token) throw new Error('login: no token');
  return j.access_token;
}

export async function runBackup(env: BackupEnv): Promise<void> {
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const anon = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const kv = env.BACKUP;
  if (!url || !anon || !env.HAENYA_AUTH_SECRET || !kv) {
    console.log('backup: 설정 없음');
    return;
  }
  const token = await login(url, anon, await passwordFor(env.HAENYA_AUTH_SECRET, BACKUP_EMAIL));
  const headers = { apikey: anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const rpc = (fn: string, body: unknown = {}) => fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(body) });
  const report = (kind: string, ok: boolean, detail: unknown) =>
    rpc('backup_report', { p_kind: kind, p_ok: ok, p_detail: detail }).then(() => undefined, () => undefined);

  // 1) DB 전체: 하루 한 번
  const day = kstDate();
  const newDay = (await kv.get('db-last')) !== day;
  if (newDay) {
    const r = await rpc('backup_dump');
    if (!r.ok) {
      const msg = (await r.text()).slice(0, 200);
      console.log('backup: DB 실패', r.status, msg); // 백업 계정을 아직 backup_users에 안 넣었으면 여기서 멈춘다
      await report('db', false, { status: r.status, msg });
      return;
    }
    const text = await r.text();
    await kv.put(`db/${day}.json`, text, { expirationTtl: DB_TTL });
    await kv.put('db-last', day);
    await report('db', true, { key: `db/${day}.json`, bytes: text.length });
  }

  // 1-1) 안 쓰는 손님 계정 정리: 하루 한 번, 그날 DB 백업을 받은 뒤 (사용자 결정 2026-12-19: 이름·인증 없이 3일, 규칙은 DB idle_guests)
  if ((await kv.get('cleanup-last')) !== day) {
    const c = await rpc('cleanup_idle_guests');
    const n = c.ok ? Number(await c.text()) : null;
    await report('cleanup', c.ok, c.ok ? { deleted: n } : { status: c.status, msg: (await c.text()).slice(0, 200) });
    if (c.ok) await kv.put('cleanup-last', day);
  }

  // 2) 사진: 새로 생긴 것만 복사, 지운 것은 복사본도 지움.
  //    색인 {경로: 1 복사함 | 0 파일 없음}. 파일 없음은 하루에 한 번(새 날) 다시 시도
  const pr = await rpc('backup_photo_paths');
  if (!pr.ok) {
    await report('photos', false, { status: pr.status });
    return;
  }
  const want = (await pr.json()) as string[];
  const wantSet = new Set(want);
  const index = JSON.parse((await kv.get('photos-index')) ?? '{}') as Record<string, 0 | 1>;
  if (newDay) for (const k of Object.keys(index)) if (index[k] === 0) delete index[k];
  const add = want.filter((p) => !(p in index)).slice(0, PER_RUN);
  const gone = Object.keys(index).filter((p) => !wantSet.has(p)).slice(0, GONE_PER_RUN);
  if (!add.length && !gone.length) return;

  let added = 0;
  let missing = 0;
  let failed = 0;
  for (const p of add) {
    const path = p.split('/').map(encodeURIComponent).join('/');
    const r = await fetch(`${url}/storage/v1/object/authenticated/checkins/${path}`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } });
    if (r.ok) {
      await kv.put(`photo/${p}`, await r.arrayBuffer());
      index[p] = 1;
      added++;
    } else if (r.status === 400 || r.status === 404) {
      index[p] = 0; // 파일이 없다(Supabase는 없는 파일에 400을 준다)
      missing++;
    } else failed++;
  }
  for (const p of gone) {
    if (index[p] === 1) await kv.delete(`photo/${p}`);
    delete index[p];
  }
  await kv.put('photos-index', JSON.stringify(index));
  const copied = Object.values(index).filter((v) => v === 1).length;
  await report('photos', failed === 0, { added, removed: gone.length, missing, failed, copied, left: want.filter((p) => !(p in index)).length });
}
