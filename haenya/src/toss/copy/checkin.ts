/** 토스판: 인증샷 화면 문구 (해요체) */
export const T = {
  title: '인증샷 남기기',
  rule: '오늘 찍은 사진만 올릴 수 있어요.',
  exercise: { strength: '근력', run: '러닝', yoga: '요가', home: '홈트' } as Record<'strength' | 'run' | 'yoga' | 'home', string>,
  pickExercise: '어떤 운동을 했는지 먼저 골라 주세요.',
  /** 카메라 위 사진 숨김 버튼 (누를 때마다 바뀜) */
  photoHidden: '사진 숨김',
  photoShown: '사진 공개',
  /** 설정에서 '내 사진 나만 보기'를 켰을 때: 끌 수 없는 표시 (2026-12-15) */
  photoLocked: '그룹엔 캐릭터만',
  uploading: '올리는 중이에요.',
  camera: '지금 찍기',
  album: '앨범에서 고르기',
  close: '닫기',
  camStarting: '카메라를 켜는 중이에요.',
  camOff: '카메라를 열 수 없어요.',
  camFallback: '기본 카메라로 찍기',
  ghost: '직전 사진 겹치기',
  flip: '앞뒤 바꾸기',
  zoom: '확대',
  shutter: '찍기',
  retake: '다시 찍기',
  upload: '이걸로 올릴게요',
  pickFirst: '운동을 먼저 골라 주세요',
  noGhost: '다음부터 직전 사진이 여기 흐릿하게 겹쳐 보여요.',
};
