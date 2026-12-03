/** 여러 화면이 같이 쓰는 문구 (웹판). 토스판은 src/toss/copy/common.ts */

/** "5회 앞섰다." / "3회 모자라다." / "딱 맞다." */
export function paceSentence(diff: number): string {
  return diff > 0 ? `${diff}회 앞섰다.` : diff < 0 ? `${-diff}회 모자라다.` : '딱 맞다.';
}

/** 없는 주소로 들어왔을 때 (src/app/+not-found.tsx) */
export const NOT_FOUND = {
  title: '없는\n화면이다.',
  body: '주소가 틀렸거나 없어진 화면이다.',
  home: '처음으로',
};

/** 초대 카드를 카톡으로 보낼 때 (src/lib/inviteShare.ts) */
export const INVITE = {
  title: (group: string) => `${group}. 너도 했냐?`,
  description: '친구끼리 운동 인증. 사진 한 장이면 끝.',
  button: '들어가기',
  button2: '카톡으로 초대하기',
  sent: '보냈다. 들어오면 순위에 뜬다.',
  copied: '초대 링크 복사했다. 단톡방에 붙여넣어.',
  failed: '안 보냈다.',
};
