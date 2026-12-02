/** 여러 화면이 같이 쓰는 문구 (웹판). 토스판은 src/toss/copy/common.ts */

/** "5회 앞섰다." / "3회 모자라다." / "딱 맞다." */
export function paceSentence(diff: number): string {
  return diff > 0 ? `${diff}회 앞섰다.` : diff < 0 ? `${-diff}회 모자라다.` : '딱 맞다.';
}
