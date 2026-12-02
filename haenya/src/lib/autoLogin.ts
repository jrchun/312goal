/**
 * 들어오자마자 하는 자동 로그인. 웹판은 없음(이 브라우저에 저장된 로그인만 쓴다).
 * 토스판은 src/toss/lib/autoLogin.ts 로 갈아 끼운다(토스 식별키 로그인).
 * @returns 로그인했으면 true
 */
export async function autoLogin(): Promise<boolean> {
  return false;
}
