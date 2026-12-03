/** 토스판: 여러 화면이 같이 쓰는 문구 (해요체) */

/** "5회 앞섰어요." / "3회 모자라요." / "딱 맞아요." */
export function paceSentence(diff: number): string {
  return diff > 0 ? `${diff}회 앞섰어요.` : diff < 0 ? `${-diff}회 모자라요.` : '딱 맞아요.';
}

/** 없는 주소로 들어왔을 때 (src/app/+not-found.tsx) */
export const NOT_FOUND = {
  title: '없는\n화면이에요',
  body: '주소가 틀렸거나 없어진 화면이에요.',
  home: '처음으로',
};

/** 초대 카드를 보낼 때 (src/lib/inviteShare.ts) */
export const INVITE = {
  title: (group: string) => `${group}에서 같이 운동 인증해요`,
  description: '사진 한 장이면 인증 끝이에요.',
  button: '참여하기',
  button2: '친구 초대하기',
  sent: '보냈어요. 친구가 들어오면 순위에 보여요.',
  copied: '초대 링크를 복사했어요.',
  failed: '보내지 않았어요.',
};
