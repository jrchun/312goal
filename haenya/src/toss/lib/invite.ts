/**
 * 토스판 초대. 원래: src/lib/invite.ts
 * 앱인토스 규칙: 공유 링크가 우리 웹사이트로 가면 안 된다 → 토스 앱에서 열리는 링크(intoss://haenya?join=코드).
 * 경로 대신 쿼리: 웹뷰가 딥링크 경로를 어떤 주소로 여는지 문서에 없어서, 첫 화면에서 ?join= 을 읽는다.
 */
import { createInvite } from '../../lib/inviteToken';
import { API_ORIGIN } from '../config';
import { tossShareLink, tossShareText } from '../sdk';
import { TOSS_OG_IMAGE } from './kakao';

/** 우리 서버 주소 (/api/*, 그림). 토스판 화면은 토스 쪽 주소에서 열려서 고정 주소를 쓴다 */
export function siteUrl(): string {
  return API_ORIGIN;
}

/** 웹 초대 주소. 토스판 화면에는 보여 주지 않는다(inviteLabel을 쓴다) */
export function inviteUrl(code: string): string {
  return `${API_ORIGIN}/join/${code}`;
}

export function inviteLabel(code: string): string {
  return `초대 코드 ${code}`;
}

/** 토스 앱에서 열리는 초대 링크 (https, 카톡으로 보내도 토스 앱이 열린다) */
export function tossInviteLink(code: string): Promise<string> {
  return tossShareLink({ join: code }, TOSS_OG_IMAGE);
}

/** 초대장(3일) 링크를 공유 창으로. 누를 때마다 초대장을 받아 온다 */
export async function copyOrShareInvite(groupId: string): Promise<'copied' | 'shared' | 'failed'> {
  try {
    await tossShareText(`우리 그룹에서 같이 운동 인증해요. 3일 안에 들어와 주세요. ${await tossInviteLink(await createInvite(groupId))}`);
    return 'shared';
  } catch {
    return 'failed';
  }
}
