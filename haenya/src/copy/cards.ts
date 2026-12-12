/** 공유 카드(canvas) 위 글자 (웹판). 토스판은 src/toss/copy/cards.ts */
export const T = {
  /** 왼쪽 위 로고 스티커·띠의 워드마크 */
  logo: '했냐?',
  /** 인증 카드 가장 큰 스티커 */
  did: '했다.',
  /** 숫자 스티커 앞 작은 글자 (이번 주 2/3 · 연간 목표만 그룹은 올해 42/150) */
  countWeek: '이번 주',
  countYear: '올해',
  /** 인증 카드 오른쪽 아래 유입 문구 */
  didInvite: '너도 했냐 →',
  /** 재촉 카드 둘째 줄 (첫 줄은 부르는 이름) */
  nudgeAsk: '했냐?',
  nudgeGroupNotYet: '오늘 아직 안 했다.',
  nudgeMore: (n: number) => `외 ${n}명`,
  nudgeSilent: (days: number) => `${days}일째 무소식.`,
  nudgeNotYet: '이번 주 아직이다.',
  nudgeWaiting: '다들 기다리는 중.',
  /** 재촉 카드 아래 띠 (한 번 더 재촉) */
  nudgeBand: '했냐고.',
  /** 내 기록 카드 (공개 순위에서 찌르기 대신, 2026-12-04) */
  bragDid: '했다.',
  bragCount: (n: number) => `이번 주 ${n}번`,
  bragBand: '너는 했냐?',
  weeklyHead: ['지난주', '우리는', '했다.'],
  weeklyTotal: '그룹 합계',
  weeklyAchieved: '주간 목표 달성',
  weeklyNudges: '서로 찌른 횟수',
  weeklyBand1: '친구랑 운동 인증',
  weeklyBand2: '너네 그룹도 했냐',
  eventTop: '연말 한정 이벤트',
  eventLine1: '이틀 연속 하면',
  eventLine2: '하나 더 준다.',
  eventBand1: '올해 누적에 +1',
  eventBand2: '너네 그룹도 했냐',
  /** 초대 카드 (그룹 만든 직후·혼자인 홈) */
  inviteTop: (group: string) => `${group} 초대`,
  inviteHead: ['너도', '했냐?'],
  inviteLine: '친구끼리 운동 인증. 안 하면 찔린다.',
  inviteBand: '눌러서 들어와 →',
};

/** 내 영상(canvas) 위 글자 (웹판) */
export const CLIP = {
  myRecord: (year: number | string) => `${year} 내 기록`,
  introLine1: '한 장씩',
  introLine2: '본다.',
  introSince: (counted: number, before: number) => `했냐로 ${counted}번. 그 전까지 ${before}번.`,
  introTotal: (total: number) => `올해 ${total}번 했다.`,
  nth: (n: number) => `올해 ${n}번째`,
  extra: '그날 한 장 더',
  unverified: '날짜 미확인',
  endTotal: (total: number) => `올해 ${total}번 했다.`,
  endLeft: (left: number) => `${left}번 남았다.`,
  endOver: '목표 넘겼다.',
  endAsk: '오늘 했냐?',
  weekIntro: (count: number) => `이번 주 ${count}번 했다.`,
  weekNth: (n: number) => `이번 주 ${n}번째`,
  weekEnd: (label: string, count: number) => `${label} ${count}번 했다.`,
  weekMet: '주 목표 채웠다.',
  weekShort: (left: number) => `${left}번 모자랐다.`,
  /** 그룹 사진 영상 (시제품) */
  groupRecord: (year: number | string) => `${year} 우리 기록`,
  groupLine: (people: number, photos: number) => `${people}명이 올린 사진 ${photos}장.`,
};

/** 나의 1년 카드(canvas) 위 글자 (웹판) */
export const YEAR = {
  top: (name: string, year: number) => `${name} · ${year} 나의 1년`,
  pastLabel: (year: number) => `${year}년`,
  done: '목표 채웠다.',
  left: (n: number) => `목표까지 ${n}번.`,
  short: (n: number) => `${n}번 모자랐다.`,
  month: (m: number) => `${m}월`,
  monthCount: (n: number) => `${n}번`,
  legacy: (n: number) => `날짜 없는 기록 ${n}번(150 Challenge)`,
  bonus: (n: number) => `2+1 보너스 ${n}번`,
};
