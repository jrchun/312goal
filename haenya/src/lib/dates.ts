/**
 * 날짜 규칙 (DB의 to_check_date / week_start 와 같은 계산).
 * 한국 시간 기준, 새벽 3시 이전은 전날. 한 주는 월요일 시작.
 * 화면 표시·사전 확인용이고, 최종 판정은 항상 DB(submit_checkin)가 한다.
 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_START_MS = 3 * 60 * 60 * 1000;

/** 시각 → 인정 날짜 'YYYY-MM-DD' */
export function checkDate(at: Date = new Date()): string {
  return new Date(at.getTime() + KST_OFFSET_MS - DAY_START_MS).toISOString().slice(0, 10);
}

function parse(d: string): Date {
  return new Date(`${d}T00:00:00Z`);
}

/** 1년이 통째로 남았을 때의 연간 목표 (DB default_season_goal의 1월 1일 값) */
export const FULL_SEASON_GOAL = 150;

/**
 * 그해 목표: 들어온 해에는 저장된 목표(늦게 오면 남은 날만큼), 다음 해부터는 150.
 * DB season_goal_for와 같은 규칙(2026-12-12). 12월에 들어온 사람이 이듬해에도 10회로 남지 않게.
 */
export function seasonGoalNow(goal: number, joinedAt: string, today: string = checkDate()): number {
  return checkDate(new Date(joinedAt)).slice(0, 4) < today.slice(0, 4) ? FULL_SEASON_GOAL : goal;
}

/** 날짜가 속한 주의 월요일 */
export function weekStart(d: string): string {
  const x = parse(d);
  const dow = (x.getUTCDay() + 6) % 7; // 월=0 … 일=6
  x.setUTCDate(x.getUTCDate() - dow);
  return x.toISOString().slice(0, 10);
}

/** 날짜 + n일 */
export function addDays(d: string, n: number): string {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

/** "12월 첫째 주" — 그 주 목요일이 속한 달 기준 (W49 같은 주차 번호 대신 화면에 쓰는 말, 2026-12-03) */
export function weekName(d: string): string {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + 3 - ((x.getUTCDay() + 6) % 7)); // 그 주의 목요일
  const nth = Math.ceil(x.getUTCDate() / 7);
  return `${x.getUTCMonth() + 1}월 ${['첫째', '둘째', '셋째', '넷째', '다섯째'][nth - 1]} 주`;
}

/** 공유 카드 스티커용 짧은 주 이름 "12월 1주" (화면의 "12월 첫째 주"와 같은 기준, 자리가 좁아 줄임) */
export function weekShort(d: string): string {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + 3 - ((x.getUTCDay() + 6) % 7)); // 그 주의 목요일
  return `${x.getUTCMonth() + 1}월 ${Math.ceil(x.getUTCDate() / 7)}주`;
}

/** "1월 14일 목 · 7:42" (한국 시간) */
export function stickerTime(at: Date): string {
  const k = new Date(at.getTime() + KST_OFFSET_MS);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const hh = k.getUTCHours();
  const mm = String(k.getUTCMinutes()).padStart(2, '0');
  return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 ${days[k.getUTCDay()]} · ${hh}:${mm}`;
}

/** 1~7 → 한·두·세… (그 이상은 숫자) */
export function countWord(n: number): string {
  return ['', '한', '두', '세', '네', '다섯', '여섯', '일곱'][n] ?? String(n);
}

/** 지금 요일 + 때 ("월요일 밤") — 재촉 카드 위 작은 글씨 */
export function weekdayLabel(at: Date = new Date()): string {
  const k = new Date(at.getTime() + KST_OFFSET_MS);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const h = k.getUTCHours();
  const part = h < 6 ? '새벽' : h < 12 ? '아침' : h < 18 ? '낮' : '밤';
  return `${days[k.getUTCDay()]}요일 ${part}`;
}
