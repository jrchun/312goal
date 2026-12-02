/** 토스판: 들어오자마자 토스 식별키로 자동 로그인. 원래: src/lib/autoLogin.ts */
import { signInWithToss } from '../auth';

export async function autoLogin(): Promise<boolean> {
  try {
    await signInWithToss();
    return true;
  } catch {
    return false; // 첫 화면의 [시작하기]로 다시 시도
  }
}
