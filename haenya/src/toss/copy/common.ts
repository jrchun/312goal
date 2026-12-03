/** 토스판: 여러 화면이 같이 쓰는 문구 (해요체) */

/** "5회 앞섰어요." / "3회 모자라요." / "딱 맞아요." */
export function paceSentence(diff: number): string {
  return diff > 0 ? `${diff}회 앞섰어요.` : diff < 0 ? `${-diff}회 모자라요.` : '딱 맞아요.';
}

/** 없는 주소로 들어왔을 때 (src/app/+not-found.tsx) */
export const NOT_FOUND = {
  title: '없는\n화면이에요',
  body: '주소가 틀렸거나 없어진 화면이에요.',
  home: '처음으로',
};
