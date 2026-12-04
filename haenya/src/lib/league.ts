/**
 * 이번 주 리그 (토스판, DB `league_board()`): 그룹 탭 리그 화면과 홈 순위 제목 줄이 같이 쓴다.
 */
import { fetchInto } from './cache';
import { supabase } from './supabase';

export type LeagueRow = { rank: number; name: string; week_count: number; is_me: boolean };
export type League = { league: number; rows: LeagueRow[] } | null;

export const leagueKey = (uid: string) => `league:${uid}`;

/** 리그 읽기(처음 열면 이번 주 리그에 배정됨). 토스 계정이 아니거나 빠지기를 골랐으면 null */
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
