/** 토스판: 내 영상 화면 문구 (해요체) */
export const T = {
  kakao: '이 화면에서는 영상을 저장할 수 없어요.',
  downloaded: '저장했어요.',
  shared: '보냈어요.',
  head: (year: number | string) => `내 영상 · ${year}`,
  close: '닫기',
  zero: '0장',
  noPhotos: '올해 사진이 아직 없어요. 먼저 인증해 주세요.',
  upload: '인증샷 올리기',
  webOnly: '영상은 지금 볼 수 없어요.',
  loading: (a: number, b: number) => `사진을 모으는 중이에요. ${a}/${b}`,
  playing: (n: number) => `${n}장이에요. 끝까지 보면 저장할 수 있어요.`,
  save: '영상 저장',
  cantSave: '이 기기에서는 영상을 저장할 수 없어요. 보기만 할 수 있어요.',
  replay: '다시 보기',
};
