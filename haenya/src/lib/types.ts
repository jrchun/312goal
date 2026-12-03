/** docs/schema.sql 테이블과 맞춘 타입 (필요한 칸만) */
export type Profile = {
  id: string;
  nickname: string;
  family_name: string | null;
  given_name: string | null;
  avatar_url: string | null;
  terms_agreed_at: string | null;
};

export type Group = {
  id: string;
  name: string;
  invite_code: string;
  weekly_goal: number | null;
  season_goal: number;
  owner_id: string;
};

export type Membership = {
  season_goal: number;
  joined_at: string;
  role: 'owner' | 'member';
  group: Group;
};

export type InvitePreview = {
  group_name: string;
  owner_nickname: string | null;
  member_count: number;
  weekly_goal: number | null;
  week_total: number;
  week_target: number | null;
  season_year: number;
  is_full: boolean;
};

/** group_week_board() 한 줄 */
export type BoardRow = {
  user_id: string;
  nickname: string;
  avatar_url: string | null;
  is_me: boolean;
  week_count: number;
  weekly_goal: number | null;
  season_count: number;
  season_goal: number;
  last_check_date: string | null;
  days_silent: number;
  streak_weeks: number;
  rank_weeks: number;
  rank: number;
  /** 올해 내 시작일 (이전 기록이 있으면 1월 1일, 아니면 들어온 날) */
  start_date?: string;
};

/** 사진 한 장 (checkins 한 줄) */
export type CheckinRow = {
  id: string;
  user_id: string;
  check_date: string;
  photo_path: string;
  date_verified: boolean;
  counted: boolean;
  created_at: string;
  /** 연말 2+1 이벤트 보너스(+1)를 받은 인증 → 황금별 */
  bonus?: boolean;
};

export type ReactionKey = 'fire' | 'muscle' | 'clap' | 'laugh';
export type ReactionRow = { checkin_id: string; user_id: string; emoji: ReactionKey };

/** my_stats() */
export type MyStats = {
  season_year: number;
  season_count: number;
  season_goal: number;
  projected: number;
  streak_weeks: number;
  nudges_sent: number;
  nudges_received: number;
};

/** my_weeks() 한 줄 */
export type MyWeek = { week: string; cnt: number; achieved: boolean; is_current: boolean };

export type PinStatus = { has_pin: boolean; is_temp: boolean };

/** restore_candidates() 한 줄 */
export type RestoreCandidate = { user_id: string; family_name: string | null; given_name: string | null; display_name: string; can_pin: boolean; claimable?: boolean; /** 토스 미니앱 계정 (웹에서 되찾기 없음) */ toss?: boolean };

/** group_week_summary() */
export type WeekSummary = { week: string; group_total: number; group_target: number | null; achieved_members: number; member_count: number; nudge_count: number };
