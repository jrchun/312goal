/**
 * 토스판 찌르기 알림. 원래: src/lib/push.ts
 * 동의: 토스 알림 동의 창 → 동의하면 1회용 코드를 /api/push-key 로 보내 서버가 식별키를 (암호화해) 저장한다.
 */
import { pushNudge as pushNudgeWeb, stopPush } from '../../lib/push';
import { supabase } from '../../lib/supabase';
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

export function pushNudge(toUser: string, origin = API_ORIGIN): void {
  pushNudgeWeb(toUser, origin);
}
