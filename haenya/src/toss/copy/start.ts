/** 토스판: 시작 흐름 화면 문구 (해요체) */
export const LOGIN = {
  titlePin: '비밀번호',
  introPin: '다른 기기에서 기록을 찾을 때 써요.',
  savePin: '저장',
  titleTemp: '새 숫자',
  titleAlmost: '다 왔어요.',
  title: '시작해요.',
  introTemp: '임시 숫자로 들어왔어요. 내 숫자 4자리를 새로 정해 주세요.',
  introToss: '이름만 정하면 시작할 수 있어요. 친구들이 이 이름으로 나를 찾아요.',
  intro: '이름과 숫자 4자리를 정해 주세요.',
  family: '성',
  familyHint: '김',
  given: '이름',
  givenHint: '토스',
  pinNew: '새 숫자 4자리',
  pin: '숫자 4자리',
  agreeAll: '모두 동의',
  view: '보기',
  terms: '이용약관 (필수)',
  privacy: '개인정보 수집·이용 (필수)',
  age: '만 14세 이상이에요 (필수)',
  saveStart: '저장하고 시작하기',
  join: '참여하기',
  start: '시작하기',
  restore: '내 기록 찾기',
  saveFailed: '저장하지 못했어요. 다시 시도해 주세요.',
};

export const CREATE = {
  /** 그룹 만들기 화면은 없앴다(2026-12-04): 이름을 정하면 내 그룹이 저절로 생긴다. 이름은 설정에서 바꾼다 */
  autoName: (given: string) => `${given} 님의 그룹`,
  /** 웹 손님 전용(토스는 손님 없음). 키만 맞춘다 */
  guestGroup: '내 그룹',
  preparing: '그룹을 준비하고 있어요.',
  retry: '다시 시도하기',
};

export const JOINED = {
  saveFailed: '저장하지 못했어요. 다시 시도해 주세요.',
  annual: '연간 목표',
  weekly: (n: number) => `주 ${n}회`,
  title: '들어왔어요.',
  line: (name: string, group: string) => `${name} 님, 이제 ${group} 멤버예요.`,
  goalLabel: '내 목표',
  goal: (n: number) => `주 3회 · 올해 ${n}회`,
  goalNote: '모두 같은 목표예요. 올해는 오늘부터 연말까지 남은 날만큼이에요.',
  ok: '확인',
};

export const GOAL = {
  title: '목표는 하나예요.\n주 3번.',
  line: '일주일에 세 번만 하면 돼요.',
  times: (n: number) => `${n}번`,
  weeks: (n: number) => `${n}주`,
  note: '한 칸이 한 주예요. 1년은 52주라 두 주는 쉬어도 돼요.',
  thisYear: (n: number) => `올해는 남은 날만큼 ${n}번이에요. 내년부터 150번.`,
  ok: '알겠어요',
};

/** 첫 사진 올릴 때 이름·약관 창 — 웹 손님 전용(토스 계정은 처음부터 이름을 정한다). 키만 맞춘다 */
export const NAME = {
  title: '이름만 알려주세요.',
  line: '그래야 기록이 내 것으로 남아요. 친구들도 이 이름으로 찾아요.',
  save: '저장하고 올리기',
  later: '닫기',
  startFailed: '시작하지 못했어요. 다시 해주세요.',
};

/** 홈 안내 줄 — 웹 전용(토스는 비밀번호 없음). 키만 맞춘다 */
export const PIN_ASK = {
  line: '다른 폰에서 기록을 찾으려면 비밀번호 정하기',
};
