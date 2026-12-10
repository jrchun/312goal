/**
 * 찌르기 알림(토스 푸시). 웹판: 알림을 받을 수는 없고(동의 창 없음), 내가 찌른 토스 친구에게 알림만 보낸다.
 * 토스판은 src/toss/lib/push.ts 로 갈아 끼운다. 서버: functions/api/nudge-push.ts, push-key.ts
 */
import { supabase } from './supabase';

/** 이 화면에서 알림 동의를 물어볼 수 있나 (웹은 늘 false) */
export const PUSH_ASK: boolean = false;

/** 알림 동의 창 → 동의하면 서버에 등록. 켜졌으면 true */
export async function askPush(): Promise<boolean> {
  return false;
}

/** 찌르기를 보낸 직후 한 번: 알림이 꺼져 있으면 동의 창 (웹은 아무것도 안 함) */
export async function askPushAfterPoke(_uid: string): Promise<void> {}

/** 알림 끄기 */
export async function stopPush(): Promise<void> {
  await supabase.rpc('set_toss_push_key', { p_key_enc: null });
}

/** 찌르기가 기록된 뒤 부른다. 받는 사람이 토스에서 알림을 켰을 때만 서버가 보낸다. 결과는 기다리지 않는다 */
export function pushNudge(toUser: string, origin = ''): void {
  void (async () => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch(`${origin}/api/nudge-push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ to: toUser }),
    });
  })().catch(() => undefined);
}
