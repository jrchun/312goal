/** 공유 카드 (앱) — 2단계에서 react-native-view-shot 으로 구현 */
import type { Avatar, Exercise } from './mochi';
export type DidCardInput = {
  photoUrl: string; groupName: string; weekLabel: string; nickname: string;
  weekCount: number; weeklyGoal: number; tag?: string; timeLabel: string; annual?: boolean;
  fairy?: { avatar: Avatar; exercise?: Exercise | null }; hidePhoto?: boolean;
};
export type NudgeCardInput = {
  groupName: string; weekLabel: string; callName: string; weekCount: number; weeklyGoal: number; daysSilent: number;
  /** 다 같이 찌르기: 큰 숫자 자리에 "N명", 옆 두 줄에 "오늘 아직." + 이름들 */
  group?: { names: string[] };
};
const notYet = async (): Promise<Blob> => {
  throw new Error('앱 공유 카드는 2단계에서 지원');
};
export const makeStoryCard = (_i: DidCardInput) => notYet();
export const makeDidSquareCard = (_i: DidCardInput) => notYet();
export const makeNudgeCard = (_i: NudgeCardInput) => notYet();
export type WeeklyCardInput = {
  groupName: string; weekLabel: string; groupTotal: number; groupTarget: number; achievedMembers: number; nudgeCount: number;
};
export const makeWeeklyCard = (_i: WeeklyCardInput) => notYet();
export const makeEventCard = () => notYet();
export const makeBragCard = (_i: BragCardInput) => notYet();
export type BragCardInput = { name: string; weekLabel: string; weekCount: number; place: string };
export const makeInviteCard = (_i: { groupName: string }) => notYet();
export type YearCardInput = {
  name: string; year: number; past: boolean; goal: number; days: string[]; photos: Record<string, string>;
  legacy: number; bonus: number; today: string;
};
export const makeYearCard = (_i: YearCardInput) => notYet();
