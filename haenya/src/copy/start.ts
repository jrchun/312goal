/** 시작 흐름 화면 문구 (웹판): 시작하기·그룹 만들기·합류·0번째 인증. 토스판은 src/toss/copy/start.ts */
export const LOGIN = {
  titlePin: '비밀번호.',
  introPin: '다른 폰이나 홈 화면 아이콘에서 내 기록 찾을 때 쓴다.',
  savePin: '저장',
  titleTemp: '새 비밀번호.',
  titleAlmost: '거의 다 됐다.',
  title: '시작하자.',
  introTemp: '임시 비밀번호로 들어왔다. 내 비밀번호(숫자 4자리)를 새로 정하자.',
  introToss: '이름만 정하면 끝. 친구들이 이 이름으로 너를 찾는다.',
  intro: '이름이랑 비밀번호(숫자 4자리)면 끝. 비밀번호는 다른 폰이나 홈 화면 아이콘에서 내 기록 찾을 때 쓴다.',
  family: '성',
  familyHint: '천',
  given: '이름',
  givenHint: '성우',
  pinNew: '새 비밀번호 (숫자 4자리)',
  pin: '비밀번호 (숫자 4자리, 잊지 말 것)',
  agreeAll: '모두 동의',
  view: '보기',
  terms: '이용약관 (필수)',
  privacy: '개인정보 수집·이용 (필수)',
  age: '만 14세 이상이다 (필수)',
  saveStart: '저장하고 시작',
  join: '참여하기',
  start: '시작하기',
  restore: '나 이미 있어. 내 기록 찾기',
  saveFailed: '저장이 안 됐다. 다시 해봐.',
};

export const CREATE = {
  /** 그룹 만들기 화면은 없앴다(2026-12-04): 이름을 정하면 내 그룹이 저절로 생긴다. 이름은 설정에서 바꾼다 */
  autoName: (given: string) => `${given}네 그룹`,
  /** 이름 전에 시작한 사람의 그룹 이름(2026-12-17). 이름을 정하면 autoName으로 바뀐다 */
  guestGroup: '내 그룹',
  preparing: '그룹 만드는 중.',
  retry: '다시 해본다',
};

export const JOINED = {
  saveFailed: '저장이 안 됐다. 다시 해봐.',
  annual: '연간 목표',
  weekly: (n: number) => `주 ${n}회`,
  title: '들어왔다.',
  line: (name: string, group: string) => `${name}. 이제 ${group} 멤버다.`,
  goalLabel: '내 목표',
  goal: (n: number) => `주 3회 · 올해 ${n}회`,
  goalNote: '모두 같은 목표. 올해는 오늘부터 연말까지 남은 날만큼.',
  ok: '확인',
};

/** 시작할 때 한 번: 목표 설명 (사용자 결정 2026-12-17 3-B안). 150보다 "주 3번"을 먼저 */
export const GOAL = {
  title: '목표는 하나.\n주 3번.',
  line: '일주일에 세 번만 하면 된다.',
  times: (n: number) => `${n}번`,
  weeks: (n: number) => `${n}주`,
  note: '한 칸이 한 주. 1년은 52주라 두 주는 쉬어도 된다.',
  /** 한 해 중간에 들어온 사람: 올해 목표는 남은 날만큼 */
  thisYear: (n: number) => `올해는 남은 날만큼 ${n}번. 내년부터 150번.`,
  ok: '알겠다',
};

/** 첫 사진 올릴 때 이름·약관 창 (사용자 결정 2026-12-17: 처음 온 사람을 바로 가입시키지 않는다) */
export const NAME = {
  title: '이름 하나만.',
  line: '그래야 기록이 네 거로 남는다. 친구들도 이 이름으로 너를 찾는다.',
  save: '저장하고 올린다',
  later: '닫기',
  startFailed: '시작이 안 됐다. 다시 해봐.',
};

/** 홈 안내 줄: 이름은 정했고 비밀번호는 아직 (2026-12-17부터 비밀번호는 나중에) */
export const PIN_ASK = {
  line: '다른 폰에서 내 기록 찾으려면 비밀번호 정하기',
};
