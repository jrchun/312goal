/** 내 요정 꾸미기 화면 문구 (웹판). 토스판은 src/toss/copy/mochi.ts */
export const T = {
  title: '내 했나요정.',
  exercise: { strength: '근력', run: '러닝', yoga: '요가', home: '홈트' } as Record<'strength' | 'run' | 'yoga' | 'home', string>,
  skin: '피부색',
  hair: '머리 모양',
  hairColor: '머리 색',
  prev: (what: string) => `${what} 이전`,
  next: (what: string) => `${what} 다음`,
  preview: '운동할 때 이렇게 보인다.',
  save: '이걸로 한다',
  close: '닫기',
  firstTitle: '했나요정.',
  firstLine: '사진 대신 그룹에 보여줄 너의 요정. 골라.',
  firstSave: '이걸로 한다',
  later: '나중에',
  random: '아무거나',
};
