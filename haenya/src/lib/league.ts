/**
 * 이번 주 리그 (DB `league_board()`, 2026-12-15부터 웹도): 순위 탭과 홈 리그 줄이 같이 쓴다.
 */
import { fetchInto } from './cache';
import { supabase } from './supabase';
import type { Exercise } from './mochi';

/** mochi = 그 사람 캐릭터(profiles.mochi), exercise = 이번 주 가장 최근 운동 (2026-12-15, 순위 탭 캐릭터). 사진은 없다 */
export type LeagueRow = { rank: number; name: string; week_count: number; is_me: boolean; mochi?: unknown; exercise?: Exercise | null };
export type League = { league: number; rows: LeagueRow[] } | null;

export const leagueKey = (uid: string) => `league:${uid}`;

/** 리그 읽기(가입을 마친 사람 모두 이번 주 리그에 들어간다, 2026-12-16). 빠지기를 골랐으면 null */
export function loadLeague(uid: string): Promise<League> {
  return fetchInto(leagueKey(uid), async () => {
    const { data, error } = await supabase.rpc('league_board');
    if (error) throw new Error(error.message);
    return (data as League) ?? null;
  });
}

/** 한 번 더 하면 몇 위? = 나보다 횟수가 많은 사람 중 나+1 이하인 사람만큼 올라간다. 오를 자리가 없으면 null */
export function nextPlace(rows: LeagueRow[], me: LeagueRow): number | null {
  if (me.rank === 1) return null;
  const place = 1 + rows.filter((r) => !r.is_me && r.week_count > me.week_count + 1).length;
  return place < me.rank ? place : null;
}
