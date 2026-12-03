/** 내 모찌 꾸미기 화면 문구 (웹판). 토스판은 src/toss/copy/mochi.ts */
export const T = {
  title: '내 모찌.',
  nextPose: '다른 운동 모습 보기',
  poseHint: (name: string) => `${name} · 누르면 다른 운동`,
  exercise: { strength: '근력', run: '러닝', yoga: '요가', home: '홈트' } as Record<'strength' | 'run' | 'yoga' | 'home', string>,
  bodyShape: '몸 색',
  grad: { belly: '배에서 퍼짐', v: '위에서 아래', d: '비스듬히', top: '머리에 빛' } as Record<'belly' | 'v' | 'd' | 'top', string>,
  startTop: '위쪽 색',
  endBottom: '아래쪽 색',
  startCenter: '가운데 색',
  endEdge: '바깥 색',
  band: '머리띠 색',
  save: '이걸로 한다',
  reset: '기본 모찌로',
  close: '닫기',
};
