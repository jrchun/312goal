/**
 * 나의 1년 카드 (사용자 결정 2026-12-12): 12월엔 올해 카드, 1월엔 작년 카드.
 * 홈 확인 창은 12월에 한 번, 1월에 한 번(완성본) — 기기에 기억.
 */
import { checkDate } from './dates';
import { getPref, setPref } from './prefs';
import { signedUrls, thumbOf } from './photos';
import { supabase } from './supabase';

export type MyYear = {
  year: number;
  days: { d: string; photo: string | null }[];
  legacy: number;
  bonus: number;
  goal: number;
  joined: string;
};

/** 지금 보여 줄 카드의 해: 12월 = 올해, 1월 = 작년, 그 밖엔 없음 */
export function cardYear(today: string = checkDate()): number | null {
  const [y, mo] = today.split('-').map(Number);
  return mo === 12 ? y : mo === 1 ? y - 1 : null;
}

/** 그해 누적 = 인정된 날 + 날짜 없는 옛 기록 + 2+1 보너스 (순위표 season_count와 같은 셈) */
/**
 * 확인 창은 이 시각 전에 가입한 사람만 (사용자 결정 2026-12-17: 새로 온 사람은 기록이 하루뿐이라 의미 없다).
 * 가입 시각 = 약관 동의 시각(terms_agreed_at). 마이 탭 링크는 그대로.
 */
export const YEAR_ASK_BEFORE = '2026-12-17T09:00:00+09:00';
export const yearAskFor = (termsAgreedAt: string | null | undefined) =>
  !!termsAgreedAt && new Date(termsAgreedAt).getTime() < new Date(YEAR_ASK_BEFORE).getTime();

export const yearTotal = (y: MyYear) => y.days.length + y.legacy + y.bonus;

export async function fetchMyYear(gid: string, year: number): Promise<MyYear | null> {
  const { data, error } = await supabase.rpc('my_year', { p_group_id: gid, p_year: year });
  if (error) throw new Error(error.message);
  return (data as MyYear | null) ?? null;
}

/** 카드 칸에 깔 작은 사진 주소 {날짜: 주소} */
export async function yearPhotoUrls(y: MyYear): Promise<Record<string, string>> {
  const withPhoto = y.days.filter((d) => d.photo);
  const urls = await signedUrls(withPhoto.map((d) => thumbOf(d.photo as string)));
  const out: Record<string, string> = {};
  for (const d of withPhoto) {
    const u = urls[thumbOf(d.photo as string)];
    if (u) out[d.d] = u;
  }
  return out;
}

const askKey = (year: number, uid: string, today: string) => `year-card-ask:${year}:${today.slice(5, 7)}:${uid}`;
export const yearAskSeen = (year: number, uid: string, today: string = checkDate()) => getPref(askKey(year, uid, today)) === '1';
export const markYearAsk = (year: number, uid: string, today: string = checkDate()) => setPref(askKey(year, uid, today), '1');
