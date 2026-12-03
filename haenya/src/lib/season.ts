import { checkDate } from './dates';

/**
 * "연간 목표만" 그룹 (주간 목표 없음, weekly_goal null — 사용자 결정 2026-11-10, 312_2026).
 * 옛 312goal처럼 각자 올해 목표 대비 %와 "연도 대비 몇 회 앞섬/모자람"으로 본다.
 */
export const isAnnual = (weeklyGoal: number | null | undefined): boolean => weeklyGoal == null;

const utc = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/**
 * 올해 목표 대비 %와, 오늘까지 있어야 할 횟수 대비 차이(+면 앞섬).
 * 늦게 시작한 사람은 **내 시작일**(board.start_date)부터 연말까지를 목표 기간으로 본다(사용자 결정 2026-12-03).
 */
export function seasonPace(count: number, goal: number, today = checkDate(), startDate?: string): { pct: number; diff: number } {
  const y = Number(today.slice(0, 4));
  const jan1 = Date.UTC(y, 0, 1);
  const start = startDate && startDate.slice(0, 4) === String(y) ? Math.max(jan1, utc(startDate)) : jan1;
  const day = (utc(today) - start) / 86400000 + 1;
  const days = (Date.UTC(y + 1, 0, 1) - start) / 86400000;
  const expected = Math.round((goal * Math.max(0, day)) / days);
  return { pct: goal > 0 ? Math.floor((count / goal) * 100) : 0, diff: count - expected };
}

/**
 * 오늘 시작하는 사람에게 제안할 올해 목표: 기본 목표를 남은 날만큼 줄인다 (10 단위, 최소 10).
 * 예: 기본 150, 12월 3일 → 10. 1월 15일 → 140.
 */
export function suggestSeasonGoal(base: number, today = checkDate()): number {
  const y = Number(today.slice(0, 4));
  const left = (Date.UTC(y + 1, 0, 1) - utc(today)) / 86400000;
  const days = (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 86400000;
  return Math.max(10, Math.round((base * left) / days / 10) * 10);
}

export { paceSentence } from '../copy/common';
