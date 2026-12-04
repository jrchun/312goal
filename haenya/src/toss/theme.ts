/**
 * 토스판 디자인 토큰 — B안 "TDS 뼈대 + 했나요 포인트" (사용자 결정 2026-12-03).
 * 원래: src/theme.ts (웹판 포스터 디자인). 이름·모양은 같고 값만 토스(TDS)에 맞춘다.
 *  - 바탕 흰색, 글자 토스 검정·회색, 구분은 연회색 띠·가는 선, 모서리 둥글게
 *  - 했나요다움은 남긴다: 빨강(주 버튼·찌르기·제목), 큰 제목과 숫자만 Black Han Sans
 * 웹판 토큰을 바꾸면 여기도 같은 이름이 있어야 한다(src/toss/_check.ts).
 */
import { Platform } from 'react-native';

export const color = {
  cream: '#FFFFFF', // 바탕 (토스는 흰 바탕). 검정·빨강 블록 위 글자색으로도 쓰인다
  black: '#191F28', // 토스 기본 글자색
  red: '#E0361C',
  gray: '#B0B8C1',
  bodyGray: '#6B7684',
  textRed: '#C4250F',
  highlight: '#FDF1EE', // "나" 줄 바탕 (연한 빨강)
  gold: '#F2B90F',
  scrim: 'rgba(0,0,0,0.45)',
  line: '#E5E8EB', // 가는 구분선
  surface: '#F2F4F6', // 카드·보조 버튼 바탕
  panel: '#F2F4F6',
  panelText: '#191F28',
  checkLine: '#D1D6DB',
  meTag: '#191F28',
  mochiBg: '#F2F4F6', // 모찌 캐릭터 칸 바탕
} as const;

const web = Platform.OS === 'web';
// 토스 앱은 Toss Product Sans 를 갖고 있으면 그걸, 없으면 Gothic A1
const gothic = (nativeName: string, weight: '400' | '600' | '800') =>
  web ? { fontFamily: "'Toss Product Sans', 'Gothic A1', sans-serif", fontWeight: weight } : { fontFamily: nativeName };

export const font = {
  display: web ? { fontFamily: "'Black Han Sans', sans-serif" } : { fontFamily: 'BlackHanSans_400Regular' },
  body: gothic('GothicA1_400Regular', '400'),
  bodySemi: gothic('GothicA1_600SemiBold', '600'),
  bodyBold: gothic('GothicA1_800ExtraBold', '800'),
} as const;

export const type = {
  // 큰 제목은 웹판(150)보다 작게: 토스 화면 안에서 한 문장으로 보이게
  headline: { ...font.display, fontSize: 72, lineHeight: 72 * 0.95, letterSpacing: -2 },
  progress: { ...font.display, fontSize: 56, lineHeight: 60 },
  rankName: { ...font.display, fontSize: 32, lineHeight: 38 },
  // 버튼은 TDS처럼 본문 글꼴 굵게
  button: { ...font.bodyBold, fontSize: 17, lineHeight: 22 },
  sentence: { ...font.bodySemi, fontSize: 16, lineHeight: 16 * 1.45 },
  label: { ...font.bodySemi, fontSize: 13, letterSpacing: 0 },
  caption: { ...font.body, fontSize: 13, color: color.bodyGray },
  tab: { ...font.bodyBold, fontSize: 15 },
} as const;

export const space = (n: number) => n * 4;

export const layout = {
  maxWidth: 390,
  gutter: 20,
  minTouch: 44,
} as const;

export const radius = {
  card: 20,
  button: 16,
  cell: 8, // 내 잔디 칸
  photo: 10,
  check: 6,
} as const;

export const home = {
  headline: 58, // 홈은 소식 2줄까지 한 화면에 (사용자 확정 2026-12-04, 72 → 58)
  progress: 44,
  headlineTop: 4, // 토스판은 줄 높이가 넉넉해(0.95) 덜 필요 — 소식 2줄 자리
} as const;

export const line = {
  section: 1,
  row: 1,
  box: 0, // 토스판은 테두리 대신 연회색 바탕
  /** 내 잔디의 빈 날 칸 테두리 (토스판은 테두리 대신 연회색 바탕) */
  cell: 0,
  selected: 2, // 고른 칸은 토스판도 테두리로 보여 준다 (box 0이면 안 보였다)
  check: 2,
} as const;

export const sticker = {
  minRotate: -6,
  maxRotate: 3,
  maxCount: 7,
} as const;
