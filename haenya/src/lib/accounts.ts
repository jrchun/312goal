/** 계정 종류 (웹·토스판 공통). 토스 미니앱 계정 = 가짜 이메일 t…@toss.haenya.app (functions/api/toss-login.ts) */
export const TOSS_EMAIL_SUFFIX = '@toss.haenya.app';

export function isTossEmail(email: string | null | undefined): boolean {
  return !!email && email.endsWith(TOSS_EMAIL_SUFFIX);
}
