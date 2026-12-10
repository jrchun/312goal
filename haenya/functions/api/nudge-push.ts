/**
 * POST /api/nudge-push — 찌르기 알림(토스 푸시). 찌르기(DB send_nudge)가 성공한 뒤 찌른 사람 화면이 부른다(웹·토스 둘 다).
 *
 * 1) 찌른 사람의 로그인(Authorization: Bearer <Supabase 토큰>)으로 DB nudge_push_claim(받는 사람)을 부른다.
 *    오늘 실제로 찔렀고, 아직 알림을 안 보냈고, 받는 사람이 토스에서 "찌르기 알림 받기"에 동의했을 때만 1행이 온다
 *    (보낸 것으로 표시까지 DB가 한다 → 같은 찌르기로 두 번 못 보낸다).
 * 2) 그 행의 암호문을 서버 비밀값으로 풀어 토스 사용자 식별키를 얻고, 앱인토스 메시지 API(mTLS)로 한 사람에게 보낸다.
 *
 * - 템플릿(TOSS_NUDGE_TEMPLATE)이 비어 있으면 아무것도 안 한다(콘솔 검수 통과 전).
 *   콘솔 템플릿에 넣을 것: 본문 변수 {{name}}(찌른 사람 이름), 누르면 열 화면 `?poked={{from}}`(찌른 사람 id).
 * - 화면은 결과를 기다리지 않는다. 실패는 로그에만.
 * - 식별키 암호화(AES-GCM): 열쇠 = HMAC(HAENYA_AUTH_SECRET, 'haenya-push-key-v1'). 비밀값을 바꾸면 모두 다시 동의해야 한다.
 */
import { TOSS_ORIGINS } from './toss-login';

type Fetcher = { fetch: (input: string, init?: RequestInit) => Promise<Response> };
export type PushEnv = {
  HAENYA_AUTH_SECRET?: string;
  TOSS_MTLS?: Fetcher;
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
};

/**
 * 앱인토스 콘솔 "찌르기 알림" 템플릿 코드. 검수 통과 뒤 여기와 src/toss/config.ts 의 TOSS_NUDGE_TEMPLATE 에 같은 값을 넣는다.
 * 비어 있으면 알림 기능 전체가 꺼져 있다(동의 창도 안 뜬다).
 */
export const TOSS_NUDGE_TEMPLATE = 'haenya-nudge';
const SEND_URL = 'https://apps-in-toss-api.toss.im/api-partner/v1/apps-in-toss/messenger/send-message';

/** 토스판(다른 주소)에서 부를 수 있게. 웹은 같은 주소라 필요 없다 */
export function pushCors(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  if (!TOSS_ORIGINS.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

export const pushJson = (request: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...pushCors(request) },
  });

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function aesKey(secret: string): Promise<CryptoKey> {
  const hk = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const raw = await crypto.subtle.sign('HMAC', hk, new TextEncoder().encode('haenya-push-key-v1'));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** 식별키 → "v1.<iv>.<암호문>" */
export async function sealKey(secret: string, anonKey: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(secret), new TextEncoder().encode(anonKey)));
  return `v1.${b64(iv)}.${b64(ct)}`;
}

export async function openKey(secret: string, sealed: string): Promise<string | null> {
  const [v, iv, ct] = sealed.split('.');
  if (v !== 'v1' || !iv || !ct) return null;
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await aesKey(secret), unb64(ct));
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}

/** 요청한 사람의 로그인으로 DB 함수 부르기 */
export async function rpcAsUser(env: PushEnv, token: string, fn: string, args: unknown): Promise<Response> {
  return fetch(`${env.EXPO_PUBLIC_SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
}

export const bearer = (request: Request) => (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function onRequestOptions({ request }: { request: Request }): Promise<Response> {
  return new Response(null, { status: 204, headers: pushCors(request) });
}

export async function onRequestPost({ request, env }: { request: Request; env: PushEnv }): Promise<Response> {
  if (!TOSS_NUDGE_TEMPLATE) return pushJson(request, { sent: false, reason: 'off' });
  if (!env.HAENYA_AUTH_SECRET || !env.TOSS_MTLS || !env.EXPO_PUBLIC_SUPABASE_URL || !env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
    return pushJson(request, { error: 'NOT_CONFIGURED' }, 503);
  }
  const token = bearer(request);
  let to = '';
  try {
    to = String(((await request.json()) as { to?: unknown }).to ?? '');
  } catch {
    return pushJson(request, { error: 'BAD_REQUEST' }, 400);
  }
  if (!token || !UUID.test(to)) return pushJson(request, { error: 'BAD_REQUEST' }, 400);

  const res = await rpcAsUser(env, token, 'nudge_push_claim', { p_to_user: to });
  if (!res.ok) {
    console.log('nudge-push: claim 실패', res.status, (await res.text()).slice(0, 200));
    return pushJson(request, { error: 'CLAIM_FAILED' }, res.status === 401 ? 401 : 502);
  }
  const rows = (await res.json()) as { key_enc: string; from_name: string; from_user: string }[];
  const row = rows[0];
  if (!row) return pushJson(request, { sent: false, reason: 'not_eligible' });

  const anonKey = await openKey(env.HAENYA_AUTH_SECRET, row.key_enc);
  if (!anonKey) {
    console.log('nudge-push: 식별키 풀기 실패');
    return pushJson(request, { sent: false, reason: 'bad_key' });
  }
  try {
    const r = await env.TOSS_MTLS.fetch(SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-anon-key': anonKey },
      body: JSON.stringify({ templateSetCode: TOSS_NUDGE_TEMPLATE, context: { name: row.from_name, from: row.from_user } }),
    });
    const body = (await r.json().catch(() => null)) as { resultType?: string; error?: unknown } | null;
    if (body?.resultType !== 'SUCCESS') {
      console.log('nudge-push: 토스 발송 거절', r.status, JSON.stringify(body?.error ?? body ?? null).slice(0, 200));
      return pushJson(request, { sent: false, reason: 'toss_rejected' });
    }
  } catch (e) {
    console.log('nudge-push: 토스 연결 실패', String(e));
    return pushJson(request, { sent: false, reason: 'toss_unreachable' });
  }
  return pushJson(request, { sent: true });
}
