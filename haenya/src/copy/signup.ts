import { subj } from '../lib/korean';

/**
 * 첫 방문 → 가입 흐름 문구 (웹판, 사용자 결정 2026-12-19 "두 길 다 만들기").
 * 첫 화면 "했냐?"에 답해서 두 길: 했다(사진 먼저 → 이름 한 칸) / 아직(이름 먼저 → 친구 부르기). 토스판은 src/toss/copy/signup.ts
 */
export const SIGNUP = {
  // 첫 화면
  landingLine: '운동하고 사진 한 장 올리면 1번이다.',
  did: '했다. 한 장 올리기',
  notYet: '아직. 이따 할 거다',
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
  age: '만 14세 이상이다',
  privacySummary: '이름·사진·인증 기록을 모아 기록과 순위에 쓴다. 탈퇴하면 지운다. 동의 안 해도 되지만, 그러면 기록을 못 남긴다.',
  view: '보기',
  needAgree: '동의해야 올릴 수 있다.',
  needAgreeName: '동의해야 저장할 수 있다.',
  // 이름 한 칸
  nameHint: '이름 (예: 천성우)',
  split: (family: string, given: string) => `성 ${family} · 이름 ${given}`,
  splitChange: '바꾸기',
  family: '성',
  given: '이름',
  nameNeed: '성이랑 이름을 나눠서 넣어줘.',
  save: '저장',
  later: '나중에',
  // 완료 화면(사진 길)
  doneAsk: (rank: number | null) => (rank ? `이름 넣으면 이번 주 리그 ${rank}위다.` : '이름 넣으면 이번 주 리그에 오른다.'),
  doneSub: '지금 올린 사진도 내 기록에 이어진다.',
  doneSaved: (name: string, rank: number | null) => (rank ? `${name}. 리그 ${rank}위에 올랐다.` : `${name}. 리그에 올랐다.`),
  // 아직 길
  laterTitle: (rank: number | null) => (rank ? `이름 넣어 두면\n한 번만 해도 리그 ${rank}위다.` : '이름 넣어 두면\n첫 사진부터 리그에 오른다.'),
  laterSave: '이름 넣어 두기',
  laterSkip: '둘러보기만',
  laterDone: (name: string) => `${name}.\n리그에 들어갔다.`,
  laterWhen: '언제 할지',
  when: { tonight: '오늘 저녁', tomorrowMorning: '내일 아침', tomorrowNight: '내일 저녁' } as Record<'tonight' | 'tomorrowMorning' | 'tomorrowNight', string>,
  inviteText: (name: string, when: string) => `${subj(name)} ${when} 운동한다. 같이 하자.`,
  invitePreview: '카톡으로 가는 글',
  invite: '같이 할 친구 부르기',
  inviteNote: '3일 안에 이 링크로 온 친구는 내 그룹이 된다.',
  copyLink: '링크 복사',
  copied: '복사했다. 카톡에 붙여넣으면 된다.',
  kakaoFallback: '이 창에선 카톡이 안 열렸다. 복사해서 보내면 된다.',
  toHome: '홈으로',
  // 홈 (손님)
  homeName: '이름 넣으면 리그에 오른다.',
  homeNameRank: (rank: number) => `지금 넣으면 ${rank}위`,
  homeNameButton: '이름 넣기',
  homeAddr: '운동 끝나면 이 주소로 다시.',
  homeAddrButton: '주소 복사',
  failed: '안 됐다. 다시 해봐.',
};
