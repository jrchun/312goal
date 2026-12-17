import type { Profile } from './types';
import { isNewAvatar } from './mochi';
import { getPref } from './prefs';

/** 처음 한 번 요정 만들기 화면을 봤는지(이 기기). 저장하거나 "나중에"를 누르면 '1' */
export const MOCHI_INTRO_PREF = 'mochi-intro-2';

/**
 * 아직 요정을 안 만들었고 이 기기에서 안내를 본 적 없으면 true (사용자 요청 2026-12-03).
 * 2026-12-08 도트 캐릭터로 바뀜: 예전 모찌만 꾸민 사람도 새로 한 번 만들게 띄운다(기억 이름도 새로 'mochi-intro-2').
 */
export function needsMochiIntro(profile: Profile | null | undefined): boolean {
  return !!profile && !isNewAvatar(profile.mochi) && getPref(MOCHI_INTRO_PREF) !== '1';
}

/**
 * 그룹에 막 들어온 사람의 첫 흐름: 요정 만들기(아직이면) → 목표 설명(/goal, 2026-12-17) → 홈 (0번째 연습 인증은 2026-12-17에 뺐다).
 * 초대받은 사람(/joined)과 그룹을 만든 사람(가입하며 자동 생성) 모두 같은 흐름 (사용자 결정 2026-12-12 "맞춰주기")
 */
export function firstRunRoute(profile: Profile | null | undefined, skipGoal = false): string {
  // 웹 첫 화면·/2027에서 바로 시작한 손님은 목표 설명을 첫 화면에서 봤다 → /goal 건너뜀 (2026-12-17)
  const after = skipGoal ? '/home' : '/goal';
  return needsMochiIntro(profile) ? `/mochi?first=1&next=${after}` : after;
}
