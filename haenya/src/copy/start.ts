/** 시작 흐름 화면 문구 (웹판): 시작하기·그룹 만들기·합류·0번째 인증. 토스판은 src/toss/copy/start.ts */
export const LOGIN = {
  titleTemp: '새 숫자.',
  titleAlmost: '거의 다 됐다.',
  title: '시작하자.',
  introTemp: '임시 숫자로 들어왔다. 내 숫자 4자리를 새로 정하자.',
  introToss: '이름만 정하면 끝. 친구들이 이 이름으로 너를 찾는다.',
  intro: '이름이랑 숫자 4자리면 끝. 숫자는 다른 폰이나 홈 화면 아이콘에서 내 기록 찾을 때 쓴다.',
  family: '성',
  familyHint: '천',
  given: '이름',
  givenHint: '성우',
  pinNew: '새 숫자 4자리',
  pin: '숫자 4자리 (잊지 말 것)',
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
  title: '그룹\n만들기.',
  name: '그룹 이름',
  nameHint: '운동 4인방',
  weekly: '주간 목표',
  season: '올해 목표',
  unit: '회',
  seasonNote: '오늘부터 연말까지 기준. 멤버마다 나중에 바꿀 수 있다.',
  submit: '그룹 만들기',
  copied: '복사했다. 단톡방에 붙여넣어.',
  copyFailed: '복사가 안 됐다. 주소를 길게 눌러 복사해.',
  done: '만들었다.',
  doneLine: (name: string) => `${name}. 이제 친구들 끌어들일 차례.`,
  invite: '초대 링크',
  copy: '초대 링크 복사',
  next: '다음',
};

export const JOINED = {
  saveFailed: '저장이 안 됐다. 다시 해봐.',
  annual: '연간 목표',
  weekly: (n: number) => `주 ${n}회`,
  title: '들어왔다.',
  line: (name: string, group: string) => `${name}. 이제 ${group} 멤버다.\n내 올해 목표만 정하자.`,
  goal: '내 올해 목표',
  unit: '회',
  base: (n: number) => `그룹 기본은 ${n}회. 나한테 맞게 바꿔도 된다.`,
  prorated: (n: number) => `그룹 기본 ${n}회를 연말까지 남은 날만큼 줄였다. 바꿔도 된다.`,
  ok: '확인',
};

export const ONBOARD = {
  memo: '0번째 · 연습',
  title: '0번째\n인증.',
  line: '샘플 사진으로 해본 거다. 기록엔 안 남는다. 진짜는 운동하고 찍으면 이렇게 나온다.',
  start: '시작하기',
  real: '샘플 말고 지금 진짜로 찍기',
};
