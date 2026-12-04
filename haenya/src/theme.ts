/**
 * 했냐 디자인 토큰 — 디자인 가이드라인 v0.1 (2026.11) 기준.
 * 모든 화면은 여기 정의된 값만 쓴다. 새 색·크기가 필요하면 먼저 여기에 추가한다.
 *
 * 원칙: 크림 70 · 검정 20 · 빨강 10. 빨강은 화면에서 가장 중요한 한 곳에만.
 * 모서리 0, 그림자 0, 그라데이션 0. 구분은 검정 선, 강조는 블록.
 */

import { Platform } from 'react-native';

export const color = {
  // 주 색
  cream: '#F1EDE4', // 모든 화면의 바탕. 순백(#FFF) 대신 항상 이 색
  black: '#141414', // 본문, 굵은 구분선, 주 버튼, 하단 메뉴
  red: '#E0361C', // 워드마크, "했다." 띠지, 찌르기, 재촉 카드 바탕. 크림 위 글자로는 24px 이상만

  // 보조 색
  gray: '#9A948A', // 큰 숫자의 남은 부분(/3), 취소선 이름. 24px 이상에서만
  bodyGray: '#5E5950', // 작은 보조 문구 (크림 위 대비 6:1 이상)
  textRed: '#C4250F', // 작은 빨간 글자 ("5일째 무소식")
  highlight: '#F3C8BE', // 순위표의 "나" 줄 밑줄 하이라이트
  gold: '#F2B90F', // 연말 2+1 이벤트 보너스 별(★)에만. 검정 블록 위에만 쓴다 (사용자 요청 2026-12-01, 강조색 예외)
  scrim: 'rgba(20,20,20,0.6)', // 아래에서 올라오는 창 뒤 어두운 막 (검정 60%)

  // 쓰임새 이름 (웹판은 위 색과 같다. 토스판 src/toss/theme.ts 에서만 다른 값)
  line: '#141414', // 구분선 (= 검정)
  surface: '#F1EDE4',
  /** 결산 같은 강조 묶음 칸 바탕·글자 (웹판 검정 블록 / 토스판 연회색 칸) */
  panel: '#141414',
  panelText: '#F1EDE4',
  /** 체크 상자 테두리 (안 고른 상태) */
  checkLine: '#141414',
  /** 사진 격자의 내 이름표 바탕 (웹판 빨강, 토스판은 튀지 않게 검정) */
  meTag: '#E0361C', // 카드처럼 묶은 칸의 바탕 (= 크림, 웹판은 바탕과 같아 안 보인다)
  mochiBg: '#E6DFD2', // 모찌 캐릭터 칸 바탕 (크림보다 한 단계 진하게, 2026-12-03)
} as const;

const web = Platform.OS === 'web';

/** Gothic A1: 웹은 Google Fonts 한 가족 + 굵기, 앱은 굵기마다 다른 폰트 파일 이름 */
const gothic = (nativeName: string, weight: '400' | '600' | '800') =>
  web ? { fontFamily: "'Gothic A1', sans-serif", fontWeight: weight } : { fontFamily: nativeName };

/**
 * 글꼴. 스타일에 펼쳐서 쓴다: { ...font.display, fontSize: 32 }
 *  웹: Google Fonts (src/app/+html.tsx 에서 불러옴, 한글을 잘게 나눠 필요한 글자만 받음)
 *  앱: @expo-google-fonts 폰트 파일 (src/lib/fonts.native.ts)
 */
export const font = {
  /** 제목·숫자·버튼. 굵기 1종뿐이라 fontWeight를 주지 않는다. */
  display: web ? { fontFamily: "'Black Han Sans', sans-serif" } : { fontFamily: 'BlackHanSans_400Regular' },
  /** 본문·UI */
  body: gothic('GothicA1_400Regular', '400'),
  bodySemi: gothic('GothicA1_600SemiBold', '600'),
  bodyBold: gothic('GothicA1_800ExtraBold', '800'),
} as const;

/**
 * 글자 크기 (모바일 390px 기준).
 * 한 화면에서 가장 큰 글자와 가장 작은 글자는 10배 이상 차이 나게 한다.
 */
export const type = {
  headline: { ...font.display, fontSize: 150, lineHeight: 150 * 0.85, letterSpacing: -6 },
  progress: { ...font.display, fontSize: 92, lineHeight: 92 },
  rankName: { ...font.display, fontSize: 32, lineHeight: 38 },
  button: { ...font.display, fontSize: 21, lineHeight: 26 },
  sentence: { ...font.bodyBold, fontSize: 15, lineHeight: 15 * 1.35 },
  label: { ...font.bodyBold, fontSize: 12, letterSpacing: 2 },
  caption: { ...font.bodySemi, fontSize: 12, color: color.bodyGray },
  /** 전환 버튼(순위/사진/소식) 글자 */
  tab: { ...font.display, fontSize: 18 },
} as const;

/** 요소 간격은 4의 배수 */
export const space = (n: number) => n * 4;

export const layout = {
  /** 설계 기준 폭. 웹/데스크톱에서는 이 폭으로 가운데 정렬, 양옆은 크림 여백 */
  maxWidth: 390,
  gutter: 20,
  /** 터치 영역 최소 */
  minTouch: 44,
} as const;

/** 모서리. 웹판은 전부 0 (모서리 0 원칙). 토스판만 둥글게 */
export const radius = {
  card: 0,
  button: 0,
  /** 내 잔디 칸 */
  cell: 0,
  /** 사진 격자 칸 */
  photo: 0,
  /** 체크 상자 */
  check: 0,
} as const;

/** 홈만 쓰는 크기 (아이폰 Safari 보이는 높이 약 690px에 맞춤, 사용자 요청 2026-11-11) */
export const home = {
  headline: 124,
  progress: 76,
  /** 제목 위 여유 (글자 윗부분이 잘리지 않게) */
  headlineTop: 12,
} as const;

export const line = {
  /** 큰 구획 (머리와 몸 구분) */
  section: 6,
  /** 순위 행 */
  row: 1.5,
  /** 버튼처럼 누르는 네모의 테두리 (그룹 탭 전환, −/+) */
  box: 2,
  /** 내 잔디의 빈 날 칸 테두리 (토스판은 테두리 대신 연회색 바탕) */
  cell: 1,
  /** 고른 칸(운동·몸 색 모양) 테두리 */
  selected: 2,
  /** 체크 상자 테두리 */
  check: 2,
} as const;

/** 스티커 기울기 범위 (-6° ~ +3°), 한 카드에 스티커 7개 이하 */
export const sticker = {
  minRotate: -6,
  maxRotate: 3,
  maxCount: 7,
} as const;
