import { INVITE } from '../copy/common';
import { makeInviteCard } from './cards';
import { copyOrShareInvite, inviteUrl } from './invite';
import { createInvite } from './inviteToken';
import { shareCardToKakao } from './kakao';

/**
 * 초대 카드를 카톡으로 보낸다 (그룹 만든 직후·혼자인 홈). 토스판은 shareCardToKakao가 토스 링크·공유 창으로 바뀐다.
 * 카드가 안 되면 링크 복사/공유로. 돌려주는 값은 화면에 띄울 문장 (취소면 빈 문자열).
 */
export async function sendInviteCard(g: { id: string; name: string }): Promise<string> {
  try {
    // 링크는 3일짜리 초대장 (그룹 고정 코드로는 새 멤버가 못 들어온다)
    const [image, token] = await Promise.all([makeInviteCard({ groupName: g.name }), createInvite(g.id)]);
    await shareCardToKakao({
      image,
      title: INVITE.title(g.name),
      description: INVITE.description,
      link: inviteUrl(token),
      buttonTitle: INVITE.button,
    });
    return INVITE.sent;
  } catch (e) {
    if (e instanceof Error && e.message === 'CANCELLED') return '';
    console.warn('invite card failed', e);
  }
  const r = await copyOrShareInvite(g.id);
  return r === 'copied' ? INVITE.copied : r === 'failed' ? INVITE.failed : '';
}
