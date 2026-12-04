/** 토스판: 그룹 탭 문구 (해요체) */
export const T = {
  unverifiedTail: ' · 날짜 미확인',
  copied: '초대 링크를 복사했어요. 단톡방에 붙여 넣어 주세요.',
  copyFailed: '복사하지 못했어요.',
  weeks: (n: number) => `${n}주`,
  rankNoteFirst: '이번 주 많이 한 순서예요. 그룹이 4주를 채우면 지난 4주 순위로 바뀌어요.',
  thisWeek: (n: number) => `${n}번`,
  rankNoteAnnual: '각자 올해 목표 대비 순위예요. 같으면 누적이 많은 순서예요.',
  rankNoteWeekly: (goal: number) => `지난 4주 동안 주 ${goal}회를 채운 주가 많은 순서예요. 같으면 올해 많이 한 순서예요.`,
  loading: '불러오는 중이에요.',
  noFeed: '아직 소식이 없어요.',
  feedNote: '그룹에서 있었던 일이에요. 아무도 지울 수 없어요.',
  noPhotos: '이번 주는 아직 아무도 인증하지 않았어요.',
  head: (year: string | number, count: number | string, annual: boolean, goal: number) =>
    `${year}년 · ${count}명 · ${annual ? '연간 목표' : `주 ${goal}회`}`,
  invite: '초대 →',
  tabRank: '순위',
  tabPhotos: (n: number) => `사진 ${n}`,
  tabFeed: '소식',
};
