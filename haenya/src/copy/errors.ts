/**
 * DB 함수 오류 코드 → 화면 문구 (웹판: 반말, 짧게, 마침표). 토스판은 src/toss/copy/errors.ts (해요체).
 * 코드는 docs/schema.sql 의 raise exception 과 짝을 맞춘다. 새 코드를 만들면 두 파일 다 고친다.
 */
export const messages: Record<string, string> = {
  PHOTO_NOT_TODAY: '오늘 찍은 사진만 된다.',
  ALREADY_NUDGED: '오늘은 이미 찔렀다.',
  CHECKIN_FIRST: '오늘 인증하면 찌를 수 있다.',
  NOBODY_TO_NUDGE: '오늘은 다 했다. 찌를 사람이 없다.',
  CANNOT_NUDGE_SELF: '자기는 못 찌른다.',
  TARGET_NOT_IN_GROUP: '우리 그룹 사람이 아니다.',
  GROUP_FULL: '꽉 찼다. 한 그룹은 12명까지.',
  ALREADY_IN_GROUP: '이미 다른 그룹에 있다.',
  INVITE_EXPIRED: '기한(3일)이 지난 초대장이다. 친구한테 새로 보내 달라고 해.',
  INVITE_NEEDED: '새로 들어오려면 초대장이 필요하다. 친구한테 초대 링크를 받아.',
  NAME_BANNED: '그 이름은 못 쓴다. 금지어가 들어 있다. 다른 이름으로 해.',
  INVALID_CODE: '없는 초대 링크다.',
  NOT_A_MEMBER: '이 그룹 멤버가 아니다.',
  NOT_LOGGED_IN: '로그인부터 하자.',
  BAD_PHOTO_PATH: '사진을 다시 올려줘.',
  UPLOAD_FAILED: '사진이 안 올라갔다. 다시 해봐.',
  PHOTO_UNREADABLE: '이 사진은 못 읽는다. 다른 사진으로 해봐.',
  PHOTO_DELETE_FAILED: '사진이 안 지워졌다. 다시 해봐.',
  BAD_PIN: '비밀번호는 숫자 4자리로 해줘.',
  WRONG: '비밀번호가 틀렸다.',
  LOCKED: '너무 많이 틀려서 잠겼다. 나중에 다시 해봐. 급하면 그룹장한테 비밀번호 초기화해달라고 해.',
  NO_PIN: '비밀번호를 안 정한 계정이다. 그룹장한테 초기화해달라고 해.',
  NOT_OWNER: '그룹장만 할 수 있다.',
  REGISTER_FAILED: '가입이 안 됐다. 잠깐 뒤에 다시 해봐.',
  CLAIM_FAILED: '이미 누가 들어온 자리다. 그룹장한테 물어봐.',
  RESTORE_FAILED: '되찾기가 안 됐다. 다시 해봐.',
  MOVE_WEB_ONLY: '웹 계정만 토스로 옮길 수 있다.',
  MOVE_CODE_INVALID: '코드가 틀렸거나 10분이 지났다. 새 코드를 만들어.',
  MOVE_ALREADY: '이미 옮긴 계정이다.',
};

export const fallbackError: string = '잠깐 문제가 생겼다. 다시 해봐.';
