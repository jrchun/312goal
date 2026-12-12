/** 내 영상 화면 문구 (웹판). 토스판은 src/toss/copy/clip.ts */
export const T = {
  kakao: '카톡 안에서는 영상 저장이 안 된다. 오른쪽 아래 ⋯ → 다른 브라우저로 열기(사파리)에서 해줘.',
  downloaded: '저장했다.',
  shared: '보냈다. 인스타 스토리에 올려.',
  head: (year: number | string) => `내 영상 · ${year}`,
  close: '닫기',
  zero: '0장.',
  noPhotos: '올해 사진이 아직 없다. 인증부터.',
  upload: '인증샷 올리기',
  webOnly: '영상은 지금 웹에서만 된다.',
  loading: (a: number, b: number) => `사진 모으는 중. ${a}/${b}`,
  playing: (n: number) => `${n}장. 끝까지 보면 저장할 수 있다.`,
  save: '영상 저장',
  cantSave: '이 브라우저는 영상 저장이 안 된다. 보기만.',
  replay: '다시 보기',
  headWeek: (label: string) => `내 영상 · ${label}`,
  noWeekPhotos: '이 주에는 사진이 없다.',
  baking: (a: number, b: number) => `영상 만드는 중. ${a}/${b}`,
  /** 그룹 사진 영상 (시제품, 운영자 화면에서) */
  headGroup: (year: number | string) => `그룹 영상 · ${year}`,
  noGroupPhotos: '올해 그룹 사진이 없다.',
};
