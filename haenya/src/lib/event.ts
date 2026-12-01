/**
 * 연말 2+1 이벤트 (사용자 결정 2026-12-01).
 * 2026-12-01 ~ 12-31, 이틀 연속 인증하면 둘째 날 +1 (연속 2·4·6…일째). 올해 누적에만.
 * 실제 계산은 DB `event_bonus`(docs/schema.sql). 여기는 화면용 날짜만.
 */
import { checkDate } from './dates';

export const EVENT_START = '2026-12-01';
export const EVENT_END = '2026-12-31';

/** 이벤트 기간인지 (하루 기준 새벽 3시) */
export const eventOn = (d: string = checkDate()) => d >= EVENT_START && d <= EVENT_END;

/** 오늘 포함 남은 날 (기간 밖이면 0) */
export function eventDaysLeft(d: string = checkDate()): number {
  if (!eventOn(d)) return 0;
  const ms = Date.parse(`${EVENT_END}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`);
  return Math.round(ms / 86400000) + 1;
}
