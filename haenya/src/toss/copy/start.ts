/** 토스판: 시작 흐름 화면 문구 (해요체) */
export const LOGIN = {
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
  title: '그룹\n만들기',
  name: '그룹 이름',
  nameHint: '운동 4인방',
  weekly: '주간 목표',
  season: '올해 목표',
  unit: '회',
  seasonNote: '오늘부터 연말까지 기준이에요. 멤버마다 나중에 바꿀 수 있어요.',
  submit: '그룹 만들기',
  copied: '복사했어요. 단톡방에 붙여 넣어 주세요.',
  copyFailed: '복사하지 못했어요.',
  done: '만들었어요.',
  doneLine: (name: string) => `${name} 그룹이 생겼어요. 이제 친구들을 초대해 보세요.`,
  invite: '초대',
  copy: '친구 초대하기',
  next: '다음',
};

export const JOINED = {
  saveFailed: '저장하지 못했어요. 다시 시도해 주세요.',
  annual: '연간 목표',
  weekly: (n: number) => `주 ${n}회`,
  title: '들어왔어요.',
  line: (name: string, group: string) => `${name} 님, 이제 ${group} 멤버예요.\n내 올해 목표를 정해 주세요.`,
  goal: '내 올해 목표',
  unit: '회',
  base: (n: number) => `그룹 기본은 ${n}회예요. 나에게 맞게 바꿔도 돼요.`,
  prorated: (n: number) => `그룹 기본 ${n}회를 연말까지 남은 날만큼 줄였어요. 바꿔도 돼요.`,
  ok: '확인',
};

export const ONBOARD = {
  memo: '0번째 · 연습',
  title: '0번째\n인증',
  line: '샘플 사진으로 만든 예시예요. 기록에는 남지 않아요. 운동하고 사진을 찍으면 이렇게 나와요.',
  start: '시작하기',
  real: '지금 사진 찍고 인증하기',
};
