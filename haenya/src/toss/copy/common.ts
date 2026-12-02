/** 토스판: 여러 화면이 같이 쓰는 문구 (해요체) */

/** "5회 앞섰어요." / "3회 모자라요." / "딱 맞아요." */
export function paceSentence(diff: number): string {
  return diff > 0 ? `${diff}회 앞섰어요.` : diff < 0 ? `${-diff}회 모자라요.` : '딱 맞아요.';
}
