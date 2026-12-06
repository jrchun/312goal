// /api/toss-login 점검: 토스 서버(mTLS) 대신 가짜를 넣고 성공·거절·설정 없음·CORS를 본다. 실행: bash scripts/test-toss-login.sh
// scripts/test-toss-login.sh 가 worker/index.ts 를 한 파일로 묶어 이 옆에 둔다
import worker from './.worker.bundle.mjs';
const O = 'https://haenya.apps.tossmini.com';
const calls = [];
const mk = (body, status = 200) => ({ fetch: async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify(body), { status }); } });
const env = (mtls) => ({ HAENYA_AUTH_SECRET: 'test-secret', TOSS_MTLS: mtls, EXPO_PUBLIC_SUPABASE_URL: 'https://db.test', EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon', ASSETS: { fetch: async () => new Response('asset') } });
// DB(toss_login_email) 대신: linked[토스 가짜 이메일] = 옮긴 웹 계정 이메일. dbDown이면 500
const linked = {}; let dbDown = false; const dbCalls = [];
globalThis.fetch = async (url, init) => {
  dbCalls.push({ url, init });
  if (dbDown) return new Response('{}', { status: 500 });
  return new Response(JSON.stringify(linked[JSON.parse(init.body).p_toss_email] ?? null), { status: 200 });
};
const post = (e, body, origin = O) => worker.fetch(new Request('https://haenya.woongstudio.com/api/toss-login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) }), e);
let ok = true; const check = (n, c) => { console.log(c ? 'OK ' : 'FAIL', n); ok &&= c; };

// 1) 성공
let r = await post(env(mk({ resultType: 'SUCCESS', success: { anonKey: 'ANON-1' } })), { code: 'abc' });
let b = await r.json();
check('성공 200', r.status === 200 && /^t[0-9a-f]{32}@toss\.haenya\.app$/.test(b.email) && b.password.length > 20);
check('CORS 토스 주소만', r.headers.get('Access-Control-Allow-Origin') === O);
check('교환 경로·메서드·본문', calls[0].url === 'https://apps-in-toss-api.toss.im/api-partner/v1/apps-in-toss/users/anon-key/exchange' && calls[0].init.method === 'POST' && JSON.parse(calls[0].init.body).code === 'abc');
const r2 = await (await post(env(mk({ resultType: 'SUCCESS', success: { anonKey: 'ANON-1' } })), { code: 'zzz' })).json();
check('같은 사람 = 같은 계정', r2.email === b.email && r2.password === b.password);
const r3 = await (await post(env(mk({ resultType: 'SUCCESS', success: { anonKey: 'ANON-2' } })), { code: 'q' })).json();
check('다른 사람 = 다른 계정', r3.email !== b.email);
// 1-1) 웹 계정을 토스로 옮긴 사람 → 그 웹 계정으로
check('옮긴 계정 확인 경로', dbCalls[0].url === 'https://db.test/rest/v1/rpc/toss_login_email' && JSON.parse(dbCalls[0].init.body).p_toss_email === b.email);
linked[b.email] = 'web1@users.haenya.app';
const r4 = await (await post(env(mk({ resultType: 'SUCCESS', success: { anonKey: 'ANON-1' } })), { code: 'w' })).json();
check('옮긴 사람 = 웹 계정으로 로그인', r4.email === 'web1@users.haenya.app' && r4.password.length > 20 && r4.password !== b.password);
dbDown = true;
r = await post(env(mk({ resultType: 'SUCCESS', success: { anonKey: 'ANON-1' } })), { code: 'w' });
check('DB를 못 읽으면 502 (빈 토스 계정을 새로 만들지 않게)', r.status === 502);
dbDown = false;
// 2) HTTP 200 + FAIL
r = await post(env(mk({ resultType: 'FAIL', error: { errorCode: '4011', reason: 'bad' } })), { code: 'abc' });
check('FAIL 봉투 → 401', r.status === 401 && (await r.json()).error === 'TOSS_AUTH_FAILED');
// 3) 봉투 없는 실패(520 등)
r = await post(env(mk('x', 520)), { code: 'abc' });
check('봉투 없음(인증서 문제 등) → 502 UNREACHABLE', r.status === 502 && (await r.json()).error === 'TOSS_UNREACHABLE');
// 4) 설정 없음
r = await post({ HAENYA_AUTH_SECRET: 's', ASSETS: {} }, { code: 'abc' });
check('인증서 없음 → 503', r.status === 503);
// 5) 코드 없음
r = await post(env(mk({})), {});
check('코드 없음 → 400', r.status === 400);
// 6) 다른 주소에서 → CORS 헤더 없음
r = await post(env(mk({ resultType: 'SUCCESS', success: { anonKey: 'A' } })), { code: 'a' }, 'https://evil.example');
check('다른 주소 CORS 없음', !r.headers.get('Access-Control-Allow-Origin'));
// 7) 미리 묻기
r = await worker.fetch(new Request('https://x/api/toss-login', { method: 'OPTIONS', headers: { Origin: 'https://haenya.private-apps.tossmini.com' } }), env(mk({})));
check('OPTIONS 204 + QR 테스트 주소 허용', r.status === 204 && r.headers.get('Access-Control-Allow-Origin') === 'https://haenya.private-apps.tossmini.com');
process.exit(ok ? 0 : 1);
