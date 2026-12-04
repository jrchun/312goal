/** 토스판: DB 오류 코드 → 화면 문구 (해요체). 웹판은 src/copy/errors.ts. 새 코드를 만들면 두 파일 다 고친다. */
export const messages: Record<string, string> = {
  PHOTO_NOT_TODAY: '오늘 찍은 사진만 올릴 수 있어요.',
  ALREADY_NUDGED: '오늘은 이미 찔렀어요.',
  CHECKIN_FIRST: '오늘 인증하면 찌를 수 있어요.',
  NOBODY_TO_NUDGE: '오늘은 모두 인증했어요. 찌를 사람이 없어요.',
  CANNOT_NUDGE_SELF: '나 자신은 찌를 수 없어요.',
  TARGET_NOT_IN_GROUP: '우리 그룹 멤버가 아니에요.',
  GROUP_FULL: '그룹이 가득 찼어요. 한 그룹은 12명까지예요.',
  ALREADY_IN_GROUP: '이미 다른 그룹에 들어가 있어요.',
  NAME_BANNED: '금지어가 들어 있어 쓸 수 없는 이름이에요. 다른 이름으로 정해 주세요.',
  INVALID_CODE: '없는 초대 링크예요.',
  NOT_A_MEMBER: '이 그룹 멤버가 아니에요.',
  NOT_LOGGED_IN: '다시 들어와 주세요.',
  BAD_PHOTO_PATH: '사진을 다시 올려 주세요.',
  UPLOAD_FAILED: '사진을 올리지 못했어요. 다시 시도해 주세요.',
  PHOTO_UNREADABLE: '이 사진은 읽을 수 없어요. 다른 사진으로 해 주세요.',
  PHOTO_DELETE_FAILED: '사진을 지우지 못했어요. 다시 시도해 주세요.',
  BAD_PIN: '숫자 4자리로 입력해 주세요.',
  WRONG: '숫자가 맞지 않아요.',
  LOCKED: '너무 많이 틀렸어요. 15분 뒤에 다시 시도해 주세요.',
  NO_PIN: '숫자를 정하지 않은 계정이에요. 그룹장에게 초기화를 부탁해 주세요.',
  NOT_OWNER: '그룹장만 할 수 있어요.',
  REGISTER_FAILED: '시작하지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
  CLAIM_FAILED: '이미 다른 사람이 들어온 자리예요. 그룹장에게 물어봐 주세요.',
  RESTORE_FAILED: '들어가지 못했어요. 다시 시도해 주세요.',
};

export const fallbackError = '잠시 문제가 생겼어요. 다시 시도해 주세요.';
