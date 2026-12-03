import { INVITE } from '../copy/common';
import { makeInviteCard } from './cards';
import { copyOrShareInvite, inviteUrl } from './invite';
import { shareCardToKakao } from './kakao';

/**
 * 초대 카드를 카톡으로 보낸다 (그룹 만든 직후·혼자인 홈). 토스판은 shareCardToKakao가 토스 링크·공유 창으로 바뀐다.
 * 카드가 안 되면 링크 복사/공유로. 돌려주는 값은 화면에 띄울 문장 (취소면 빈 문자열).
 */
export async function sendInviteCard(g: { name: string; invite_code: string }): Promise<string> {
  try {
    const image = await makeInviteCard({ groupName: g.name });
    await shareCardToKakao({
      image,
      title: INVITE.title(g.name),
      description: INVITE.description,
      link: inviteUrl(g.invite_code),
      buttonTitle: INVITE.button,
    });
    return INVITE.sent;
  } catch (e) {
    if (e instanceof Error && e.message === 'CANCELLED') return '';
    console.warn('invite card failed', e);
  }
  const r = await copyOrShareInvite(g.invite_code);
  return r === 'copied' ? INVITE.copied : r === 'failed' ? INVITE.failed : '';
}
