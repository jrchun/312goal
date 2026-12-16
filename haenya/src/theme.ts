/**
 * 디자인 토큰 — 웹·토스 같은 모양: "TDS 뼈대 + 했나요 포인트" (토스판 B안 2026-12-03, 웹도 같은 모양으로 2026-12-04 사용자 결정).
 *  - 바탕 흰색, 글자 토스 검정·회색, 구분은 연회색 띠·가는 선, 모서리 둥글게
 *  - 빨강(주 버튼·찌르기·제목), 큰 제목과 숫자만 Black Han Sans
 *  - 말투·이름은 그대로 따로: 웹 "했냐"(반말, src/copy) / 토스 "했나요?"(해요체, src/toss/copy)
 *
 * 어둡게 모드(웹만, 사용자 결정 2026-12-04): 웹에서는 색 값이 CSS 변수(var(--c-이름))라서
 * 휴대폰이 어둡게 설정이면 +html.tsx의 CSS가 색을 통째로 바꾼다(화면 코드는 그대로). 토스판은 밝게만(앱인토스 규칙).
 *  - 사진·카메라 위에 얹는 글자·칸은 어둡게에서도 그대로여야 해서 고정색 ink·paper를 쓴다.
 *  - 빨강 블록 위 글자는 onRed(항상 흰색).
 *  - canvas(공유 카드·영상)는 CSS 변수를 못 읽으니 paint(밝게 색 그대로)를 쓴다.
 */
import { Platform } from 'react-native';
import { IS_TOSS } from './lib/target';

const light = {
  cream: '#FFFFFF', // 바탕. 검정 블록 위 글자색으로도 쓰인다(어둡게에선 둘 다 뒤집혀 그대로 읽힘)
  black: '#191F28', // 기본 글자색
  red: '#E0361C',
  gray: '#B0B8C1',
  bodyGray: '#6B7684',
  textRed: '#C4250F',
  highlight: '#FDF1EE', // "나" 줄 바탕 (연한 빨강)
  avatarMe: '#FBDCD4', // 순위 줄 내 이름 동그라미
  gold: '#F2B90F',
  scrim: 'rgba(0,0,0,0.45)',
  line: '#E5E8EB', // 가는 구분선
  surface: '#F2F4F6', // 카드·보조 버튼 바탕
  panel: '#F2F4F6',
  panelText: '#191F28',
  checkLine: '#D1D6DB',
  meTag: '#191F28',
  mochiBg: '#F2F4F6', // 모찌 캐릭터 칸 바탕
  shutter: '#D1D6DB', // 인증샷 셔터 안쪽 (회색 — 빨강은 영상 촬영처럼 보여서)
  onRed: '#FFFFFF', // 빨강 블록 위 글자 (고정)
  ink: '#191F28', // 사진·카메라 위 검정 (고정)
  paper: '#FFFFFF', // 사진·카메라 위 흰색 (고정)
  photoShade: 'rgba(0,0,0,0.28)', // 사진 아래 글자 받침 (고정, 마이 탭 사진 날짜)
};

type Palette = { [K in keyof typeof light]: string };

const dark: Palette = {
  cream: '#17171C',
  black: '#ECECEE',
  red: '#E0361C',
  gray: '#62626D',
  bodyGray: '#9E9EA4',
  textRed: '#FF7A66',
  highlight: '#3A221D',
  avatarMe: '#5C2C24',
  gold: '#F2B90F',
  scrim: 'rgba(0,0,0,0.6)',
  line: '#2C2C35',
  surface: '#24242B',
  panel: '#24242B',
  panelText: '#ECECEE',
  checkLine: '#4D4D59',
  meTag: '#191F28',
  mochiBg: '#24242B',
  shutter: '#8B95A1',
  onRed: '#FFFFFF',
  ink: '#191F28',
  paper: '#FFFFFF',
  photoShade: 'rgba(0,0,0,0.28)',
};

/**
 * 웹판 밝게: 바탕만 예전 크림(사용자 요청 2026-12-05 "배경은 기존처럼 크림"). 토스판은 흰 바탕 그대로.
 * 연회색 칸·선은 크림 위에서 푸르게 떠 보여서 같은 계열의 진한 크림으로 맞췄다.
 */
const webLight: Palette = {
  ...light,
  cream: '#F1EDE4',
  surface: '#E8E3D8',
  panel: '#E8E3D8',
  mochiBg: '#E8E3D8',
  line: '#E0DACD',
  checkLine: '#CCC5B6',
};

/** 어둡게에서도 안 바뀌는 색 — CSS 변수 대신 값 그대로(SVG 선 색 등에도 쓸 수 있게) */
const FIXED = new Set<keyof Palette>(['onRed', 'ink', 'paper', 'meTag', 'gold', 'photoShade']);

/** canvas(공유 카드·영상 굽기)용: 밝게 색 그대로 */
export const paint: Palette = light;

export const color: Palette =
  Platform.OS === 'web'
    ? (Object.fromEntries(
        (Object.keys(light) as (keyof Palette)[]).map((k) => [k, FIXED.has(k) ? light[k] : `var(--c-${k})`]),
      ) as Palette)
    : light;

/** +html.tsx가 넣는 색 변수 CSS. web = 웹판(크림 바탕 + 휴대폰 어둡게 설정을 따름), 아니면 토스판(흰 바탕, 밝게만) */
export function colorCss(web: boolean): string {
  const vars = (p: Palette) => (Object.keys(p) as (keyof Palette)[]).filter((k) => !FIXED.has(k)).map((k) => `--c-${k}:${p[k]}`).join(';');
  return web ? `:root{${vars(webLight)}}@media (prefers-color-scheme: dark){:root{${vars(dark)}}}` : `:root{${vars(light)}}`;
}

/** 주소창 색(meta theme-color) */
export const pageColor = { toss: light.cream, light: webLight.cream, dark: dark.cream };

const web = Platform.OS === 'web';
// 본문 글꼴: Gothic A1. 토스판만 토스 앱에 있는 Toss Product Sans 를 먼저 쓴다(웹은 토스처럼 보이지 않게 — 2026-12-13 사용자 결정)
const BODY_FONT = IS_TOSS ? "'Toss Product Sans', 'Gothic A1', sans-serif" : "'Gothic A1', sans-serif";
const gothic = (nativeName: string, weight: '400' | '600' | '800') =>
  web ? { fontFamily: BODY_FONT, fontWeight: weight } : { fontFamily: nativeName };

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
  /** 화면 폭을 다 쓰는 화면(인증샷 카메라)의 최대 폭 — 430pt 큰 휴대폰에서도 양옆이 비지 않게 */
  wideMaxWidth: 480,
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

/** 했나요정 크기 (사용자 결정 2026-12-11: 사진 구석·순위·홈 카드·내 정보) */
export const mochi = {
  corner: 30, // 공개 사진 오른쪽 아래
  rank: 32, // 그룹 순위 이름 앞
  home: 120, // 홈 진행 카드 왼쪽 아래 (2026-12-11 2안, 정수 배율 1배)
  my: 120, // 내 정보 맨 위 (정수 배율 1배)
} as const;

/** 내 벽: 요정 뒤 바탕색 (꾸미기에서 고름, 사용자 결정 2026-12-11). gray = 기본 연회색(어둡게 모드에선 어둡게).
 *  나머지는 밝은 파스텔 고정색이라 어둡게 모드에서도 같은 색 (도트 외곽선이 진해서 잘 보인다). 빨강 계열은 주 버튼과 겹쳐 뺀다 */
export const walls: { id: string; label: string; color: string }[] = [
  { id: 'gray', label: '기본', color: color.mochiBg },
  { id: 'cream', label: '크림', color: '#F6EEDC' },
  { id: 'yellow', label: '노랑', color: '#FFF1BF' },
  { id: 'mint', label: '민트', color: '#D6F1E2' },
  { id: 'sky', label: '하늘', color: '#D9EAFB' },
  { id: 'lilac', label: '보라', color: '#E7E0F7' },
  { id: 'pink', label: '분홍', color: '#FBE0E6' },
];

export const home = {
  /** 홈 진행 카드의 최근 잔디 (사용자 확정 2026-12-10 A안): 12주 × 7일, 칸 10 · 사이 3 (홈 높이가 막대 때와 거의 같게) */
  grassWeeks: 12,
  grassCell: 12, // 2026-12-11 2안: 요정 120px 옆에 들어가게 (10 → 12)
  grassGap: 3,
  headline: 58, // 홈은 소식 2줄까지 한 화면에 (사용자 확정 2026-12-04, 72 → 58)
  progress: 44,
  /** 요정 위 말풍선 (사용자 결정 2026-12-11 1-A안) */
  bubbleText: 14,
  bubbleRadius: 14,
  bubbleTail: 7,
  headlineTop: 4, // 토스판은 줄 높이가 넉넉해(0.95) 덜 필요 — 소식 2줄 자리
} as const;

/** 시작할 때 목표 설명의 주 칸 (2026-12-17 3-B안): 50주 = 10칸 × 5줄, 칸마다 세 번 */
export const goalGrid = {
  cols: 10,
  cellH: 14,
  gap: 4,
  pad: 2,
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
