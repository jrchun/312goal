/**
 * 행동 기록 (토스 콘솔 "핵심 지표"용, 2026-12-07). 웹판은 아무것도 안 한다.
 * 토스판은 src/toss/lib/track.ts 가 토스 SDK Analytics.log 로 보낸다. 기록이 실패해도 화면 동작에는 영향 없음.
 * 이름: signup_complete(이름·약관 저장) · checkin_complete(인증, first=첫 인증) · invite_create(초대장 만들기)
 *       nudge_sent(찌르기 보냄, all=다 같이) · group_join(초대로 합류)
 */
export type TrackName = 'signup_complete' | 'checkin_complete' | 'invite_create' | 'nudge_sent' | 'group_join' | 'tour_start';

export function track(_name: TrackName, _params: Record<string, string | number | boolean> = {}): void {}
