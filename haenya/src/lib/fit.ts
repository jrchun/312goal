import { layout, type } from '../theme';

/**
 * 큰 제목이 화면 폭(390 - 양옆 20)을 넘지 않는 글자 크기.
 * 웹에서는 adjustsFontSizeToFit가 안 먹어서 넘치면 "했…"처럼 잘린다(토스판 "했나요?" 제보 2026-12-03).
 * Black Han Sans 폭 어림: 한글 0.75em, 공백 0.3em, 그 밖(?, . 등) 0.5em. 넘치지 않으면 원래 크기 그대로(웹 "했냐?"는 150 그대로).
 */
export function fitHeadline(text: string, base: number = type.headline.fontSize, width = layout.maxWidth - layout.gutter * 2 - 10) {
  const em = Math.max(
    ...text.split('\n').map((l) => [...l].reduce((s, ch) => s + (/[가-힣]/.test(ch) ? 0.75 : ch === ' ' ? 0.3 : 0.5), 0)),
  );
  const size = Math.min(base, Math.floor(width / Math.max(em, 0.1)));
  return { fontSize: size, lineHeight: size * 0.85, letterSpacing: -0.04 * size };
}
