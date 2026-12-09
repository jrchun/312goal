/** 토스판: 찌르기 알림을 누르면 열리는 화면(/poked) 문구 (해요체) */
export const T = {
  head: (name: string) => `${name} 님이 찔렀어요.`,
  headNone: '찌른 사람이 없어요.',
  noneLine: '최근 일주일 동안 찌른 사람이 없어요.',
  askedToday: '오늘 운동하고 물어봤어요.',
  askedOn: (label: string) => `${label}에 찔렀어요.`,
  today: '오늘',
  noPhoto: '보여 줄 사진이 없어요.',
  week: '이번 주',
  year: '올해',
  me: '나',
  checkin: '나도 인증하기',
  home: '홈으로',
  failed: '불러오지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
};
