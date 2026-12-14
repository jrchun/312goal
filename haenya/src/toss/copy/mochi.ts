/** 토스판: 내 캐릭터 꾸미기 화면 문구 (해요체) */
export const T = {
  title: '내 캐릭터',
  exercise: { strength: '근력', run: '러닝', yoga: '요가', home: '홈트' } as Record<'strength' | 'run' | 'yoga' | 'home', string>,
  skin: '피부색',
  hair: '머리 모양',
  hairColor: '머리 색',
  wall: '내 벽',
  prev: (what: string) => `${what} 이전`,
  next: (what: string) => `${what} 다음`,
  preview: '인증하면 그룹에 이렇게 보여요',
  save: '저장하기',
  close: '닫기',
  firstTitle: '내 캐릭터',
  firstSave: '이걸로 할게요',
  later: '나중에 할게요',
  random: '아무거나 골라 주기',
};
