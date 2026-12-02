/**
 * 타입 검사 전용(실행 안 됨): 토스판 파일이 원래 파일과 같은 모양(내보내는 이름·타입)인지 확인한다.
 * 원래 파일의 함수 모양을 바꾸면 여기서 오류가 나서, 토스판 파일도 같이 고쳐야 한다는 걸 알 수 있다.
 * 새 토스판 파일을 만들면 아래에 한 줄 추가.
 */
type Same<A extends B, B> = A;

export type Checks = [
  Same<typeof import('./lib/autoLogin'), typeof import('../lib/autoLogin')>,
  Same<typeof import('./lib/device-auth'), typeof import('../lib/device-auth')>,
  Same<typeof import('./lib/invite'), typeof import('../lib/invite')>,
  Same<typeof import('./lib/kakao'), typeof import('../lib/kakao')>,
  Same<typeof import('./lib/share'), typeof import('../lib/share')>,
  Same<typeof import('./lib/useScheme'), typeof import('../lib/useScheme')>,
  Same<typeof import('./components/Landing'), typeof import('../components/Landing')>,
];
