/**
 * 토스판 자동 로그인. 화면에 로그인 단계가 없다(앱인토스 규칙: 토스 로그인 외 다른 로그인 금지).
 *  토스 SDK 1회용 코드 → /api/toss-login(토스 서버에서 사용자 식별키 확인) → 그 사람 전용 계정으로 로그인(처음이면 가입)
 * 계정은 웹 계정과 따로다. 숫자 4자리 없음. 성·이름·약관만 처음 한 번 정한다(/login).
 */
import { siteUrl } from './invite';
import { supabase } from './supabase';
import { IS_TOSS } from './target';
import { tossAuthCode } from './toss';

/** 토스 계정의 가짜 이메일 끝 (functions/api/toss-login.ts의 TOSS_EMAIL_DOMAIN과 같게) */
export const TOSS_EMAIL_SUFFIX = '@toss.haenya.app';

export function isTossEmail(email: string | null | undefined): boolean {
  return !!email && email.endsWith(TOSS_EMAIL_SUFFIX);
}

export async function signInWithToss(): Promise<void> {
  if (!IS_TOSS) throw new Error('NOT_TOSS');
  const code = await tossAuthCode();
  const res = await fetch(`${siteUrl()}/api/toss-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const cred = (await res.json().catch(() => ({}))) as { email?: string; password?: string; error?: string };
  if (!res.ok || !cred.email || !cred.password) throw new Error(cred.error ?? 'TOSS_LOGIN_FAILED');

  const signIn = await supabase.auth.signInWithPassword({ email: cred.email, password: cred.password });
  if (!signIn.error) return;
  // 처음 온 사람 → 가입 (Supabase "Confirm email" 꺼져 있어서 바로 로그인된다)
  const signUp = await supabase.auth.signUp({ email: cred.email, password: cred.password, options: { data: { toss: true } } });
  if (signUp.error || !signUp.data.session) throw new Error('TOSS_LOGIN_FAILED');
}
