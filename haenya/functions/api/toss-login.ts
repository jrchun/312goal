/**
 * POST /api/toss-login — 토스 미니앱(토스판) 자동 로그인. 사용자는 로그인 화면을 보지 않는다.
 *
 * 1) 토스판 화면이 SDK로 받은 1회용 코드(User.createAnonymousKeyAuthCode, 5분·한 번만)를 보낸다: { code }
 * 2) 이 서버가 앱인토스 파트너 API로 코드를 "사용자 식별키(anonKey)"로 바꾼다. 이 호출은 mTLS(서로 인증서 확인)라
 *    Worker의 인증서 바인딩 TOSS_MTLS(wrangler.jsonc mtls_certificates, 앱인토스 콘솔에서 받은 인증서)로만 부른다.
 * 3) 식별키로 우리 계정을 정한다: 가짜 이메일 t<식별키 해시>@toss.haenya.app + 서버 비밀값으로 만든 비밀번호
 *    (웹판 /api/register와 같은 방식, 같은 HAENYA_AUTH_SECRET). 화면은 이걸로 로그인하고, 처음이면 가입한다.
 *
 * - 식별키를 화면이 직접 보내게 하지 않는다(남이 흉내 낼 수 있음). 토스 서버에서 직접 받은 값만 쓴다.
 * - 성공 판정은 HTTP 상태가 아니라 resultType === 'SUCCESS'. 실패 사유는 로그에만 남기고 화면엔 짧은 코드만.
 * - CORS: 토스판 화면 주소(실제 서비스·QR 테스트)만 허용한다. '*' 금지.
 * - 웹 계정(이름+숫자 4자리)과는 따로다(docs/toss-miniapp.md 결정). 숫자 4자리 없음.
 * - 단, 웹 계정을 토스로 옮긴 사람(DB toss_links, 2026-12-06)은 토스 계정 대신 그 웹 계정으로 로그인시킨다
 *   (기록·그룹 그대로, 웹에서도 계속 된다). 연결을 못 읽으면 빈 토스 계정이 새로 생기지 않게 실패로 돌려준다.
 */
import { passwordFor } from './register';

type Fetcher = { fetch: (input: string, init?: RequestInit) => Promise<Response> };
type Env = {
  HAENYA_AUTH_SECRET?: string;
  TOSS_MTLS?: Fetcher;
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
};

const APP_NAME = 'haenya';
export const TOSS_ORIGINS = [`https://${APP_NAME}.apps.tossmini.com`, `https://${APP_NAME}.private-apps.tossmini.com`];
const EXCHANGE_URL = 'https://apps-in-toss-api.toss.im/api-partner/v1/apps-in-toss/users/anon-key/exchange';
export const TOSS_EMAIL_DOMAIN = 'toss.haenya.app';

function cors(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  if (!TOSS_ORIGINS.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

const json = (request: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(request) },
  });

/** 식별키 → 가짜 이메일. 식별키 자체는 저장·노출하지 않으려고 해시(앞 32자)만 쓴다 */
export async function tossEmail(anonKey: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`haenya-toss:${anonKey}`)));
  const hex = Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
  return `t${hex.slice(0, 32)}@${TOSS_EMAIL_DOMAIN}`;
}

/**
 * 코드 → 식별키. 실패 사유(로그에도 남김):
 *  'rejected'    토스 서버가 답했지만 거절(코드 틀림·만료 등) = 인증서(mTLS)는 통과한 것
 *  'unreachable' 토스 서버 답이 봉투 형식이 아님(인증서 문제면 520 등) 또는 연결 실패
 */
export async function exchangeCode(mtls: Fetcher, code: string): Promise<{ anonKey: string } | { fail: 'rejected' | 'unreachable' }> {
  let res: Response;
  try {
    res = await mtls.fetch(EXCHANGE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
  } catch (e) {
    console.log('toss-login: 교환 호출 실패', String(e));
    return { fail: 'unreachable' };
  }
  const body = (await res.json().catch(() => null)) as
    | { resultType?: string; success?: { anonKey?: unknown } | null; error?: { errorCode?: unknown; reason?: unknown } | string }
    | null;
  if (!body || body.resultType !== 'SUCCESS' || typeof body.success?.anonKey !== 'string' || !body.success.anonKey) {
    const err = body && typeof body.error === 'object' ? body.error : body?.error;
    console.log('toss-login: 교환 거절', res.status, body?.resultType ?? '-', JSON.stringify(err ?? null).slice(0, 200));
    return { fail: body && typeof body.resultType === 'string' ? 'rejected' : 'unreachable' };
  }
  return { anonKey: body.success.anonKey };
}

/** 토스로 옮긴 웹 계정의 이메일 (없으면 null). 못 읽으면 오류 */
async function linkedEmail(env: Env, tossAddr: string): Promise<string | null> {
  const res = await fetch(`${env.EXPO_PUBLIC_SUPABASE_URL}/rest/v1/rpc/toss_login_email`, {
    method: 'POST',
    headers: {
      apikey: env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
      Authorization: `Bearer ${env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_toss_email: tossAddr }),
  });
  if (!res.ok) throw new Error(`toss_login_email ${res.status}`);
  const v = (await res.json()) as unknown;
  return typeof v === 'string' && v ? v : null;
}

export async function onRequestOptions({ request }: { request: Request }): Promise<Response> {
  return new Response(null, { status: 204, headers: cors(request) });
}

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  if (!env.HAENYA_AUTH_SECRET || !env.TOSS_MTLS || !env.EXPO_PUBLIC_SUPABASE_URL || !env.EXPO_PUBLIC_SUPABASE_ANON_KEY) return json(request, { error: 'TOSS_NOT_CONFIGURED' }, 503);

  let code = '';
  try {
    code = String(((await request.json()) as { code?: unknown }).code ?? '');
  } catch {
    return json(request, { error: 'BAD_REQUEST' }, 400);
  }
  if (!code || code.length > 512) return json(request, { error: 'BAD_REQUEST' }, 400);

  const r = await exchangeCode(env.TOSS_MTLS, code);
  // 거절(코드 문제) = 401 TOSS_AUTH_FAILED / 토스 서버에 못 닿음(인증서 문제 등) = 502 TOSS_UNREACHABLE
  if ('fail' in r) return r.fail === 'rejected' ? json(request, { error: 'TOSS_AUTH_FAILED' }, 401) : json(request, { error: 'TOSS_UNREACHABLE' }, 502);

  const tossAddr = await tossEmail(r.anonKey);
  let email: string;
  try {
    email = (await linkedEmail(env, tossAddr)) ?? tossAddr;
  } catch (e) {
    console.log('toss-login: 옮긴 계정 확인 실패', String(e));
    return json(request, { error: 'TOSS_UNREACHABLE' }, 502);
  }
  return json(request, { email, password: await passwordFor(env.HAENYA_AUTH_SECRET, email) });
}
