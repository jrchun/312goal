/**
 * 토스판 찌르기 알림. 원래: src/lib/push.ts
 * 동의: 토스 알림 동의 창 → 동의하면 1회용 코드를 /api/push-key 로 보내 서버가 식별키를 (암호화해) 저장한다.
 */
import { pushNudge as pushNudgeWeb, stopPush } from '../../lib/push';
import { supabase } from '../../lib/supabase';
import { getPref, setPref } from '../../lib/prefs';
import { API_ORIGIN, TOSS_NUDGE_TEMPLATE } from '../config';
import { tossAuthCode, tossNotificationAgreement } from '../sdk';

export const PUSH_ASK: boolean = !!TOSS_NUDGE_TEMPLATE;

export async function askPush(): Promise<boolean> {
  if (!TOSS_NUDGE_TEMPLATE) return false;
  const r = await tossNotificationAgreement(TOSS_NUDGE_TEMPLATE);
  if (r !== 'agreed') return false;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return false;
  const res = await fetch(`${API_ORIGIN}/api/push-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ code: await tossAuthCode() }),
  });
  return res.ok;
}

export { stopPush };

/**
 * 첫 찌르기 뒤 묻기 (사용자 결정 2026-12-10, 첫 인증 뒤 묻기를 대신함). 사람마다 한 번(push-asked-poke:<id>),
 * 이미 알림을 켰으면 안 묻는다. 방금 찔러 봐서 "상대에게 알림이 간다"를 안 순간이라 여기서 묻는다.
 */
export async function askPushAfterPoke(uid: string): Promise<void> {
  if (!PUSH_ASK || !uid || getPref(`push-asked-poke:${uid}`)) return;
  setPref(`push-asked-poke:${uid}`, '1');
  const { data: on, error } = await supabase.rpc('toss_push_on');
  if (error || on) return;
  await new Promise((r) => setTimeout(r, 600)); // "찔렀어요" 안내가 먼저 보이게
  await askPush().catch(() => false);
}

export function pushNudge(toUser: string, origin = API_ORIGIN): void {
  pushNudgeWeb(toUser, origin);
}
