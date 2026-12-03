import type { Profile } from './types';
import { getPref } from './prefs';

/** 처음 한 번 요정 만들기 화면을 봤는지(이 기기). 저장하거나 "나중에"를 누르면 '1' */
export const MOCHI_INTRO_PREF = 'mochi-intro';

/** 아직 요정을 안 만들었고 이 기기에서 안내를 본 적 없으면 true (사용자 요청 2026-12-03) */
export function needsMochiIntro(profile: Profile | null | undefined): boolean {
  return !!profile && profile.mochi == null && getPref(MOCHI_INTRO_PREF) !== '1';
}
