/**
 * 그룹 소식 (사용자 결정 2026-11-10) — 그룹에서 일어난 일을 한 줄씩.
 * 기록은 DB가 남기고(docs/schema.sql 2-1, 9-4), 여기서는 읽어서 문장으로 바꾼다.
 * 새 종류를 DB에 추가하면 feedText에도 추가한다(모르는 종류는 화면에서 건너뛴다).
 */
import { fetchInto } from './cache';
import { checkDate } from './dates';
import { supabase } from './supabase';

export type FeedEvent = {
  id: number;
  kind: string;
  actor: string | null;
  target: string | null;
  data: Record<string, unknown> & { actor_name?: string; target_name?: string };
  created_at: string;
};

export const feedKey = (gid: string) => `feed:${gid}`;

export function loadFeed(gid: string): Promise<FeedEvent[]> {
  return fetchInto(feedKey(gid), async () => {
    const { data, error } = await supabase.rpc('group_feed', { p_group_id: gid });
    if (error) throw new Error(error.message);
    return (data as FeedEvent[]) ?? [];
  });
}

/** 홈에서 "소식"을 누르고 그룹 탭으로 갈 때, 그룹 탭이 소식 칸을 열도록 남기는 쪽지 */
let openFeed = false;
export const askFeedView = () => {
  openFeed = true;
};
export const takeFeedView = () => {
  const v = openFeed;
  openFeed = false;
  return v;
};

export { feedText } from '../copy/feed';

const KST_MS = 9 * 60 * 60 * 1000;

/** 오늘이면 "16:47", 아니면 "11월 9일" (하루 기준은 새벽 3시) */
export function feedTime(iso: string): string {
  const at = new Date(iso);
  const k = new Date(at.getTime() + KST_MS);
  if (checkDate(at) === checkDate()) return `${k.getUTCHours()}:${String(k.getUTCMinutes()).padStart(2, '0')}`;
  const [, m, d] = checkDate(at).split('-');
  return `${Number(m)}월 ${Number(d)}일`;
}

/** 날짜 묶음 제목: 오늘 / 어제 / 11월 8일 */
export function feedDay(iso: string): string {
  const day = checkDate(new Date(iso));
  const today = checkDate();
  if (day === today) return '오늘';
  if (day === checkDate(new Date(Date.now() - 86400000))) return '어제';
  const [, m, d] = day.split('-');
  return `${Number(m)}월 ${Number(d)}일`;
}

/** 묶음 안에서는 시각만 */
export function feedClock(iso: string): string {
  const k = new Date(new Date(iso).getTime() + KST_MS);
  return `${k.getUTCHours()}:${String(k.getUTCMinutes()).padStart(2, '0')}`;
}
