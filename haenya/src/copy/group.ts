/** 그룹 탭 문구 (웹판). 토스판은 src/toss/copy/group.ts */
export const T = {
  unverifiedTail: ' · 날짜 미확인',
  copied: '초대 링크 복사했다. 단톡방에 붙여넣어.',
  copyFailed: '복사가 안 됐다.',
  weeks: (n: number) => `${n}주`,
  rankNoteFirst: '이번 주 많이 한 순. 그룹이 4주를 채우면 지난 4주 순위로 바뀐다.',
  thisWeek: (n: number) => `${n}번`,
  rankNoteAnnual: '각자 올해 목표 대비. 같으면 누적 순.',
  rankNoteWeekly: (goal: number) => `지난 4주 중 주 ${goal}회 채운 주가 많은 순. 같으면 올해 많이 한 순.`,
  loading: '불러오는 중.',
  noFeed: '아직 소식이 없다.',
  feedNote: '그룹에서 일어난 일. 아무도 못 지운다.',
  noPhotos: '이번 주는 아직 아무도 안 했다.',
  head: (year: string | number, count: number | string, annual: boolean, goal: number) =>
    `${year}년 · ${count}명 · ${annual ? '연간 목표' : `주 ${goal}회`}`,
  invite: '초대 →',
  tabRank: '순위',
  tabPhotos: (n: number) => `사진 ${n}`,
  tabFeed: '소식',
};
