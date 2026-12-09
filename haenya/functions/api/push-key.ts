/**
 * POST /api/push-key — 토스판에서 "찌르기 알림 받기"에 동의한 뒤 부른다. { code } + Authorization: Bearer <Supabase 토큰>
 *
 * 토스 SDK 1회용 코드를 토스 서버에서 사용자 식별키로 바꾸고(로그인과 같은 방식, mTLS), 서버 비밀값으로 암호화해
 * 그 사람의 로그인으로 DB set_toss_push_key()에 넣는다. 식별키는 화면에도 DB에도 원래 값으로 남지 않는다.
 * 끄기는 화면이 직접 set_toss_push_key(null)을 부른다.
 */
import { exchangeCode } from './toss-login';
import { bearer, pushCors, PushEnv, pushJson, rpcAsUser, sealKey, TOSS_NUDGE_TEMPLATE } from './nudge-push';

export async function onRequestOptions({ request }: { request: Request }): Promise<Response> {
  return new Response(null, { status: 204, headers: pushCors(request) });
}

export async function onRequestPost({ request, env }: { request: Request; env: PushEnv }): Promise<Response> {
  if (!TOSS_NUDGE_TEMPLATE) return pushJson(request, { error: 'PUSH_OFF' }, 503);
  if (!env.HAENYA_AUTH_SECRET || !env.TOSS_MTLS || !env.EXPO_PUBLIC_SUPABASE_URL || !env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
    return pushJson(request, { error: 'NOT_CONFIGURED' }, 503);
  }
  const token = bearer(request);
  let code = '';
  try {
    code = String(((await request.json()) as { code?: unknown }).code ?? '');
  } catch {
    return pushJson(request, { error: 'BAD_REQUEST' }, 400);
  }
  if (!token || !code || code.length > 512) return pushJson(request, { error: 'BAD_REQUEST' }, 400);

  const r = await exchangeCode(env.TOSS_MTLS, code);
  if ('fail' in r) return pushJson(request, { error: r.fail === 'rejected' ? 'TOSS_AUTH_FAILED' : 'TOSS_UNREACHABLE' }, r.fail === 'rejected' ? 401 : 502);

  const res = await rpcAsUser(env, token, 'set_toss_push_key', { p_key_enc: await sealKey(env.HAENYA_AUTH_SECRET, r.anonKey) });
  if (!res.ok) {
    console.log('push-key: 저장 실패', res.status, (await res.text()).slice(0, 200));
    return pushJson(request, { error: 'SAVE_FAILED' }, res.status === 401 ? 401 : 502);
  }
  return pushJson(request, { ok: true });
}
