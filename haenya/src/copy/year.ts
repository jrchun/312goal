/** 나의 1년 카드 화면(/year)과 홈 확인 창 문구 (웹판). 토스판은 src/toss/copy/year.ts */
export const T = {
  head: (y: number) => `${y} 나의 1년`,
  close: '닫기',
  loading: '카드 만드는 중.',
  failed: '카드를 못 만들었다. 다시 열어 봐.',
  empty: '이 해엔 기록이 없다.',
  webOnly: '카드는 지금 웹에서만 된다.',
  save: '카드 저장하기',
  saved: '저장했다.',
  /** 홈 확인 창 (12월·1월에 한 번씩) */
  askTitle: (y: number) => `${y}년, 나의 1년.`,
  askLine: (n: number, thisYear: boolean) => `${thisYear ? '올해' : '작년에'} ${n}번 했다. 한 장으로 봐.`,
  askOpen: '카드 보기',
  askLater: '나중에',
};
