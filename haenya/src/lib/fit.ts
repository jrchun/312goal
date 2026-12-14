import { type TextStyle, useWindowDimensions } from 'react-native';
import { useHydrated } from './useHydrated';
import { layout, type } from '../theme';

/**
 * 큰 제목이 화면 폭(390 - 양옆 20)을 넘지 않는 글자 크기.
 * 웹에서는 adjustsFontSizeToFit가 안 먹어서 넘치면 "했…"처럼 잘린다(토스판 "했나요?" 제보 2026-12-03).
 * Black Han Sans 폭 어림: 한글 0.8em(0.75면 토스판 "화면이에요"가 넘쳐 줄이 끊겼다), 공백 0.3em, 그 밖(?, . 등) 0.5em. 넘치지 않으면 원래 크기 그대로(웹 "했냐?"는 150 그대로).
 */
export function fitHeadline(text: string, base: number = type.headline.fontSize, width = layout.maxWidth - layout.gutter * 2 - 10) {
  const em = Math.max(
    ...text.split('\n').map((l) => [...l].reduce((s, ch) => s + (/[가-힣]/.test(ch) ? 0.8 : ch === ' ' ? 0.3 : 0.5), 0)),
  );
  const size = Math.min(base, Math.floor(width / Math.max(em, 0.1)));
  return { fontSize: size, lineHeight: size * 0.85, letterSpacing: -0.04 * size };
}

/**
 * 큰 제목에 쓸 수 있는 실제 폭(화면이 390보다 좁은 폰: 375·360 등). fitHeadline의 세 번째 값으로 넘긴다.
 * 웹은 화면이 뜬 뒤 창 폭을 읽는다(정적 HTML은 390 기준).
 */
export function useHeadlineWidth(): number {
  const hydrated = useHydrated();
  const { width } = useWindowDimensions();
  const w = hydrated && width ? Math.min(width, layout.maxWidth) : layout.maxWidth;
  return w - layout.gutter * 2 - 10;
}

/**
 * 그룹 이름처럼 길이가 정해지지 않은 큰 이름(Black Han Sans, 최대 20자). 웹은 adjustsFontSizeToFit가 안 먹어서
 * 넘치면 "건강모…"처럼 잘렸다(오픈 전 점검 2026-12-15). 한 줄에 들어가게 줄이고, min보다 작아지면 두 줄로.
 * 폭 어림(Black Han Sans 실제 글자 폭에서): 한글 0.84em, 공백 0.3, 숫자 0.6, 영문 대문자 0.85·소문자 0.75(m·w·M·W는 1.03), 그 밖 0.8.
 */
const nameEm = (ch: string) =>
  /[가-힣]/.test(ch) ? 0.84 : ch === ' ' ? 0.3 : /[0-9]/.test(ch) ? 0.6 : /[mwMW]/.test(ch) ? 1.03 : /[A-Z]/.test(ch) ? 0.85 : /[a-z]/.test(ch) ? 0.75 : 0.8;

export function fitName(text: string, base: number, width: number, min = 30) {
  const em = [...text].reduce((s, ch) => s + nameEm(ch), 0) || 0.1;
  const one = Math.floor(width / em);
  if (one >= min) {
    const size = Math.min(base, one);
    return { style: { fontSize: size, lineHeight: Math.round(size * 1.08) }, lines: 1 as const };
  }
  // 두 줄: 줄바꿈 자리에서 남는 폭을 생각해 0.85만 쓴다
  // 웹 body가 word-break: keep-all이라 띄어쓰기 없는 이름은 줄이 안 바뀐다 → 이 글자만 글자 단위로 바꿀 수 있게
  const size = Math.max(16, Math.min(base, Math.floor((width * 2 * 0.85) / em)));
  return { style: { fontSize: size, lineHeight: Math.round(size * 1.08), ...breakAnywhere }, lines: 2 as const };
}

/**
 * 웹 body가 word-break: keep-all이라 띄어쓰기 없는 긴 이름은 줄이 안 바뀌고 넘친다.
 * 이 스타일을 준 글자만 글자 단위로 줄을 바꾼다(react-native-web이 CSS로 넘긴다, 앱에선 무시). RN 타입에 없어서 형 변환.
 */
export const breakAnywhere = { wordBreak: 'break-word' } as unknown as TextStyle;
