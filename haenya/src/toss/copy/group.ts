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
  scopeGroup: '우리 그룹',
  scopeLeague: '이번 주 리그',
  // 칸 아래 한 줄: 무엇인지 (사용자 결정 2026-12-10, 그룹 / 이번 주 리그 두 칸)
  scopeGroupNote: '내가 초대한 친구들이에요. 사진을 같이 보고, 이름으로 찌를 수 있어요.',
  scopeLeagueNote: '매주 월요일, 모르는 사람 20명과 짝지어 이번 주 횟수로 겨뤄요. 그룹이 혼자여도 돼요.',
  leaguePlace: (rank: number) => `리그 ${rank}위`,
  allLine: (total: number, pct: number) => `전체 ${total}명 중 상위 ${pct}%`,
  // 리그가 아직 덜 찼으면(출시 초반) 비어 보이지 않게 "들어오는 대로 20명까지"를 알려 준다
  leagueNote: (n: number) =>
    n < 20
      ? `지금 리그 ${n}명이에요. 이번 주에 들어오는 사람이 20명까지 같이 들어와요. 이번 주 횟수 순서예요.`
      : `리그 ${n}명 · 이번 주 횟수 순서예요. 월요일에 새로 짝지어요.`,
  nextPlace: (place: number) => `한 번만 더 하면 ${place}위예요.`,
  topPlace: '지금 1위예요.',
  publicOff: '리그·전체 순위에서 빠져 있어요. 설정에서 다시 켤 수 있어요.',
  brag: '내 기록으로 찌르기',
  bragNote: '모르는 사이라 이름으로 찌를 수는 없어요. 내 기록을 친구에게 보내 보세요.',
  bragSent: '보냈어요.',
  bragFailed: '카드를 만들지 못했어요.',
  bragTitle: (name: string, n: number) => `${name} 님은 이번 주 ${n}번 했어요.`,
  bragDescription: '오늘 했나요? 같이 해요.',
  bragButton: '같이 하기',
};
