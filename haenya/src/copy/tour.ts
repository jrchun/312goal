/** 웹판: 로그인 전 둘러보기(예시 그룹) 문구 (반말). 토스판은 src/toss/copy/tour.ts. 지금은 토스판만 이 화면으로 보낸다 */
export const T = {
  tag: '예시 그룹 둘러보는 중',
  group: '예시 그룹',
  headline: '했냐?',
  me: '민지',
  sentence: '민지. 이번 주 한 번 남았다.',
  caption: '올해 41 / 150회 · 지난 4주 중 3주 달성',
  bubble: '2일 연속\n했다.',
  notYetHead: '아직 안 한 사람: ',
  notYetTail: '. 누르면 찌른다.',
  upload: '인증샷 올리기',
  poke: '찌르기',
  /** 실제 홈엔 순위가 없다(2026-12-11) → 그룹 탭에서 보는 것이라고 밝힌다(2026-12-12) */
  rank: '그룹 탭 · 이번 주 순위',
  feed: '소식',
  start: '나도 시작하기',
  startNote: '이름만 정하면 내 그룹이 생긴다.',
  times: (n: number, goal: number) => `${n}/${goal}`,
};
