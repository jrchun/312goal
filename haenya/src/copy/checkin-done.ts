/** 인증 완료 화면 문구 (웹판). 토스판은 src/toss/copy/checkin-done.ts */
export const T = {
  hideToggle: '사진 숨기기',
  hideFailed: '바꾸지 못했다. 다시 눌러 봐.',
  memoExtra: '오늘 한 장 더',
  unverified: '날짜 미확인',
  title: '했다.',
  titleAgain: '이미 했다.',
  already: '오늘은 이미 했다. 사진만 저장할게.',
  shareTitle: (name: string) => `${name} 했다.`,
  year: '올해',
  week: '이번 주',
  shareButton: '나도 인증하러 가기',
  kakaoFailed: '카톡 공유가 안 열렸다. 카드를 저장해서 직접 보내.',
  bonus: '이틀 연속. 올해 누적 하나 더 줬다.',
  unverifiedNote: '촬영 날짜가 없는 사진이라 "날짜 미확인"으로 남는다. 판단은 친구들 몫.',
  toKakao: '단톡방에 "나 했다" 던지기',
  toStory: '인스타 스토리',
  toThreads: '스레드',
  // 스레드 글에 같이 넣는 한 줄 (공개 글이라 그룹 이름·초대 주소는 넣지 않는다)
  threadsText: (count: string, site: string) => `오늘도 했다. ${count}\n${site}`,
  threadsSave: '카드를 저장해서 스레드 글에 붙여.\n글쓰기 창은 새 탭에 열어 뒀다.',
  later: '나중에. 홈으로',
};
