import { useEffect, useState } from 'react';
import type { Exercise } from './mochi';
import { supabase } from './supabase';

/** 첫 화면 숫자 (DB landing_pulse, 로그인 전에도 읽힌다. 2026-12-19). 이름(성 빼고)·캐릭터·운동·시각·횟수만, 사진 없음 */
export type Pulse = {
  recent: { at: string; name: string; mochi: unknown; exercise: Exercise | null }[];
  week_total: number;
  /** 지금 새로 들어오는 사람이 이번 주 1번 하면 몇 위 */
  rank_one: number | null;
};

let cached: Pulse | null = null;

export function usePulse(): Pulse | null {
  const [p, setP] = useState<Pulse | null>(cached);
  useEffect(() => {
    let live = true;
    supabase.rpc('landing_pulse').then(({ data }) => {
      if (!live || !data) return;
      cached = data as Pulse;
      setP(cached);
    });
    return () => {
      live = false;
    };
  }, []);
  return p;
}
