/**
 * 토스판 로그인. 원래: src/lib/device-auth.ts (웹: 기기 등록 + 이름·숫자 4자리 되찾기)
 * 앱인토스 규칙(토스 외 로그인 금지)이라 웹 계정 되찾기·빈 자리 들어가기는 없다. "가입" = 토스 자동 로그인.
 */
import { signInWithToss } from '../auth';

export async function registerDevice(_name: { family: string; given: string }): Promise<void> {
  await signInWithToss();
}

export async function restoreWithPin(_userId: string, _pin: string): Promise<void> {
  throw new Error('NOT_AVAILABLE');
}

export async function claimAccount(_userId: string, _code: string): Promise<void> {
  throw new Error('NOT_AVAILABLE');
}
