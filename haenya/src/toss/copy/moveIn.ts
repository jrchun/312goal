/** 토스판: 예전 기록 가져오기 화면 문구 (해요체, 토스판 전용 화면). 웹판 옮기기 화면은 src/copy/move.ts */
export const T = {
  title: '예전 기록 가져오기',
  line: '받은 코드 8자리를 넣으면 예전 기록·그룹·요정을 이 토스 계정에서 그대로 쓸 수 있어요.',
  codeLabel: '코드 8자리',
  check: '확인하기',
  whose: (name: string, group: string | null) => (group ? `${name} 님의 기록이에요. ${group}` : `${name} 님의 기록이에요.`),
  lose: (n: number) => `지금 이 계정에 있는 인증 ${n}번은 사라져요.`,
  loseNone: '지금 이 계정은 비어 있어서 사라지는 기록이 없어요.',
  confirm: '가져오기',
  cancel: '그만두기',
  already: '이미 기록을 가져왔어요.',
  home: '홈으로',
  retry: '다시 시도하기',
  loginFailed: '토스에서 확인하지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
};
