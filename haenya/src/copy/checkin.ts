/** 인증샷 화면 문구 (웹판). 토스판은 src/toss/copy/checkin.ts */
export const T = {
  title: '인증샷 남기기.',
  rule: '오늘 찍은 사진만 된다.',
  exercise: { strength: '근력', run: '러닝', yoga: '요가', home: '홈트' } as Record<'strength' | 'run' | 'yoga' | 'home', string>,
  pickExercise: '뭐 했는지 먼저 골라.',
  /** 카메라 위 사진 숨김 버튼 (누를 때마다 바뀜) */
  photoHidden: '사진 숨김',
  photoShown: '사진 공개',
  /** 설정에서 '내 사진 나만 보기'를 켰을 때: 끌 수 없는 표시 (2026-12-15) */
  photoLocked: '그룹엔 캐릭터만',
  uploading: '올리는 중.',
  camera: '지금 찍기',
  album: '앨범에서 →',
  close: '닫기',
  camStarting: '카메라 켜는 중.',
  camOff: '카메라를 못 열었다.',
  camFallback: '기본 카메라로 찍기',
  ghost: '직전 사진 겹치기',
  flip: '앞뒤 바꾸기',
  zoom: '확대',
  shutter: '찍기',
  retake: '다시 찍기',
  upload: '이걸로 올린다',
  /** 사진은 있는데 운동을 안 골랐을 때 꺼진 버튼 글자 */
  pickFirst: '운동부터 골라.',
  noGhost: '다음부터 직전 사진이 여기 흐릿하게 겹친다.',
};
