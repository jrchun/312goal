/** 토스판: 나의 1년 카드 화면(/year)과 홈 확인 창 문구 (해요체) */
export const T = {
  head: (y: number) => `${y} 나의 1년`,
  close: '닫기',
  loading: '카드를 만들고 있어요.',
  failed: '카드를 만들지 못했어요. 다시 열어 주세요.',
  empty: '이 해에는 기록이 없어요.',
  webOnly: '카드는 지금 볼 수 없어요.',
  save: '카드 저장하기',
  saved: '저장했어요.',
  /** 홈 확인 창 (12월·1월에 한 번씩) */
  askTitle: (y: number) => `${y}년, 나의 1년`,
  askLine: (n: number, thisYear: boolean) => `${thisYear ? '올해' : '작년에'} ${n}번 했어요. 한 장으로 볼까요?`,
  askOpen: '카드 보기',
  askLater: '다음에',
};
