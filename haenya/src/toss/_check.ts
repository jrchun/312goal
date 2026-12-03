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
  Same<typeof import('./copy/errors'), typeof import('../copy/errors')>,
  Same<typeof import('./copy/common'), typeof import('../copy/common')>,
  Same<typeof import('./copy/feed'), typeof import('../copy/feed')>,
  Same<typeof import('./copy/cards'), typeof import('../copy/cards')>,
  Same<typeof import('./copy/components'), typeof import('../copy/components')>,
  Same<typeof import('./copy/checkin'), typeof import('../copy/checkin')>,
  Same<typeof import('./copy/checkin-done'), typeof import('../copy/checkin-done')>,
  Same<typeof import('./copy/home'), typeof import('../copy/home')>,
  Same<typeof import('./copy/group'), typeof import('../copy/group')>,
  Same<typeof import('./copy/my'), typeof import('../copy/my')>,
  Same<typeof import('./copy/start'), typeof import('../copy/start')>,
  Same<typeof import('./copy/join'), typeof import('../copy/join')>,
  Same<typeof import('./copy/clip'), typeof import('../copy/clip')>,
  Same<typeof import('./copy/event'), typeof import('../copy/event')>,
  Same<typeof import('./copy/settings'), typeof import('../copy/settings')>,
  Same<typeof import('./copy/mochi'), typeof import('../copy/mochi')>,
  Same<typeof import('./components/docs/terms'), typeof import('../components/docs/terms')>,
  Same<typeof import('./components/docs/privacy'), typeof import('../components/docs/privacy')>,
  Same<typeof import('./components/Button'), typeof import('../components/Button')>,
  Same<typeof import('./components/RankRow'), typeof import('../components/RankRow')>,
  Same<typeof import('./components/Rule'), typeof import('../components/Rule')>,
  Same<typeof import('./components/PokePicker'), typeof import('../components/PokePicker')>,
  Same<typeof import('./components/HomeProgress'), typeof import('../components/HomeProgress')>,
  Same<typeof import('./lib/tabBar'), typeof import('../lib/tabBar')>,
  Same<typeof import('./components/BonusStar'), typeof import('../components/BonusStar')>,
  // 토큰은 이름(모양)만 같으면 된다 (값은 토스판이 다름)
  Same<keyof typeof import('./theme'), keyof typeof import('../theme')>,
  Same<keyof typeof import('./theme').color, keyof typeof import('../theme').color>,
  Same<keyof typeof import('./theme').type, keyof typeof import('../theme').type>,
  Same<keyof typeof import('./theme').radius, keyof typeof import('../theme').radius>,
  Same<keyof typeof import('./theme').home, keyof typeof import('../theme').home>,
];
