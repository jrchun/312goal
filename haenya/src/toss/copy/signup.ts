/**
 * 첫 방문 → 가입 흐름 문구 (토스판, 사용자 결정 2026-12-19 "두 길 다 만들기").
 * 첫 화면은 [시작하기] 하나, 가입(이름)은 첫 인증 뒤 완료 화면에서 (2026-12-19 저녁 수정). 웹판은 src/copy/signup.ts
 */
export const SIGNUP = {
  // 첫 화면
  landingLine: '운동하고 사진 한 장 올리면 1번이에요.',
  start: '시작하기',
  restore: '내 기록 찾기',
  recentHead: '방금 한 사람',
  weekTotal: (n: number) => `이번 주 다 같이 ${n}번`,
  // 동의 한 줄 (사진·이름을 저장하기 전에 받는다)
  agreeAll: '필수 항목 모두 동의',
  agreeItems: '이용약관 · 개인정보 수집·이용 · 만 14세 이상',
  agreeOpen: '펼치기',
  agreeClose: '접기',
  terms: '이용약관',
  privacy: '개인정보 수집·이용',
  age: '만 14세 이상이에요',
  privacySummary: '이름·사진·인증 기록을 모아 기록과 순위에 써요. 탈퇴하면 지워요. 동의하지 않아도 되지만, 그러면 기록을 남길 수 없어요.',
  view: '보기',
  needAgree: '동의해야 올릴 수 있어요.',
  // 이름 한 칸
  nameHint: '이름 (예: 천성우)',
  split: (family: string, given: string) => `성 ${family} · 이름 ${given}`,
  splitChange: '바꾸기',
  family: '성',
  given: '이름',
  nameNeed: '성과 이름을 나눠서 넣어 주세요.',
  save: '저장',
  later: '나중에',
  // 완료 화면(사진 길)
  doneAsk: (rank: number | null) => (rank ? `이름을 넣으면 이번 주 리그 ${rank}위예요.` : '이름을 넣으면 이번 주 리그에 올라요.'),
  doneSub: '지금 올린 사진도 내 기록에 이어져요.',
  doneSaved: (name: string, rank: number | null) => (rank ? `${name}님, 리그 ${rank}위에 올랐어요.` : `${name}님, 리그에 올랐어요.`),
  // 홈 (손님)
  homeName: '이름을 넣으면 리그에 올라요.',
  homeNameRank: (rank: number) => `지금 넣으면 ${rank}위`,
  homeNameButton: '이름 넣기',
  homeAddr: '운동이 끝나면 이 주소로 다시 와요.',
  homeRestore: '전에 쓰던 기록 찾기',
  homeAddrButton: '주소 복사',
  copied: '복사했어요.',
  failed: '잘 안 됐어요. 다시 해 주세요.',
};
