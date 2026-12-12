/** 내 영상 — 웹·앱 공용 타입 */
export type ClipPhoto = {
  url: string;
  date: string; // check_date
  verified: boolean;
  counted: boolean;
  n: number; // 이 사진까지 올해 누적
  /** 그룹 영상: 사진 올린 사람 이름 */
  who?: string;
};

export type ClipInput = {
  name: string;
  groupName: string;
  year: number;
  total: number; // 올해 누적 (옛 기록 포함)
  before: number; // 사진 없는 앞선 기록 (옛 사이트 등)
  goal: number | null;
  photos: ClipPhoto[]; // 오래된 것부터
  /** 'year' 올해 전체(빨리감기) / 'week' 한 주(사진 1초씩) / 'group' 그룹 사진 모음(시제품, 2026-12-12) */
  kind: 'year' | 'week' | 'group';
  /** 그룹 영상: 사진을 올린 사람 수 */
  people?: number;
  /** 주간 영상: "12월 첫째 주" · 그 주 횟수 · 주간 목표 */
  weekLabel?: string;
  weekCount?: number;
  weeklyGoal?: number | null;
};

export type ClipEvents = {
  state: (s: 'loading' | 'playing' | 'done') => void;
  progress: (loaded: number, total: number) => void;
  recorded: (blob: Blob | null) => void;
  /** 영상 파일을 만드는 중 (바로 굽기) */
  baking?: (done: number, total: number) => void;
  time?: (ratio: number) => void;
};

export type ClipHandle = { replay: () => void; destroy: () => void };
export type ClipSaveResult = 'shared' | 'cancelled' | 'downloaded' | 'kakao';

/** my_tab 데이터 → 영상 재료. 오래된 것부터.
 * 올해 영상: 올해 사진, 인정된 사진마다 숫자가 하나씩 오른다(보너스는 2).
 * 주간 영상(week = 그 주 월요일): 그 주 사진만, 숫자는 그 주 횟수(실제 횟수). */
export function buildClipInput(o: {
  name: string; groupName: string; year: number; total: number; goal: number | null;
  photos: { check_date: string; created_at: string; counted: boolean; date_verified: boolean; photo_path: string; bonus?: boolean }[];
  urls: Record<string, string>;
  week?: { start: string; label: string; weeklyGoal: number | null };
}): ClipInput {
  const inWeek = (d: string) => !o.week || (d >= o.week.start && d < addDays(o.week.start, 7));
  const ps = o.photos
    .filter((p) => (o.week ? inWeek(p.check_date) : p.check_date.startsWith(String(o.year))) && o.urls[p.photo_path])
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (o.week) {
    let n = 0;
    const photos = ps.map((p) => {
      if (p.counted) n += 1;
      return { url: o.urls[p.photo_path], date: p.check_date, verified: p.date_verified, counted: p.counted, n: Math.max(n, 1) };
    });
    return { name: o.name, groupName: o.groupName, year: o.year, total: o.total, before: 0, goal: o.goal, photos,
      kind: 'week', weekLabel: o.week.label, weekCount: n, weeklyGoal: o.week.weeklyGoal };
  }
  // 연말 2+1 보너스를 받은 인증은 2씩 오른다
  const counted = ps.reduce((s, p) => s + (p.counted ? (p.bonus ? 2 : 1) : 0), 0);
  const before = Math.max(0, o.total - counted);
  let n = before;
  const photos = ps.map((p) => {
    if (p.counted) n += p.bonus ? 2 : 1;
    return { url: o.urls[p.photo_path], date: p.check_date, verified: p.date_verified, counted: p.counted, n: Math.max(n, 1) };
  });
  return { name: o.name, groupName: o.groupName, year: o.year, total: o.total, before, goal: o.goal, photos, kind: 'year' };
}

/**
 * 그룹 사진 영상(시제품, 사용자 요청 2026-12-12): DB group_year_photos(공개 사진 + 내 사진) → 영상 재료. 오래된 것부터.
 * 숨긴 사진이 빠져 있어 횟수를 세면 틀리므로 숫자 대신 사진마다 올린 사람 이름을 보여 준다.
 */
export function buildGroupClipInput(o: {
  groupName: string; year: number;
  rows: { user_id: string; nickname: string; check_date: string; photo_path: string; created_at: string; counted: boolean; date_verified: boolean }[];
  urls: Record<string, string>;
}): ClipInput {
  const ps = o.rows.filter((r) => o.urls[r.photo_path]).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const photos = ps.map((p, i) => ({ url: o.urls[p.photo_path], date: p.check_date, verified: p.date_verified, counted: p.counted, n: i + 1, who: p.nickname }));
  return { name: o.groupName, groupName: o.groupName, year: o.year, total: photos.length, before: 0, goal: null, photos, kind: 'group',
    people: new Set(ps.map((p) => p.user_id)).size };
}

/** YYYY-MM-DD + n일 */
export function addDays(d: string, n: number): string {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day + n)).toISOString().slice(0, 10);
}

/** 그 주(월요일 start)에 내 사진이 몇 장인지 — 주간 영상 입구·"지난주보다 N장" */
export function photosInWeek(photos: { check_date: string }[], start: string): number {
  const end = addDays(start, 7);
  return photos.filter((p) => p.check_date >= start && p.check_date < end).length;
}
