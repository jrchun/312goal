import type { Exercise } from './mochi';
/** docs/schema.sql 테이블과 맞춘 타입 (필요한 칸만) */
export type Profile = {
  id: string;
  nickname: string;
  family_name: string | null;
  given_name: string | null;
  avatar_url: string | null;
  terms_agreed_at: string | null;
  /** 모찌 캐릭터 꾸미기 (null이면 기본). 읽을 때 toAvatar()로 */
  mochi?: unknown;
  /** 리그·전체 순위에서 빠지기 (토스판, 2026-12-04) */
  league_off?: boolean;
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
  group_id: string;
  /** invite = 유효한 초대장(3일) / expired = 기한 지남 / group = 그룹 고정 코드(새 합류 불가) */
  invite_state: 'invite' | 'expired' | 'group';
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
  /** 순위 기준: week = 그룹이 생긴 지 4주 전이라 이번 주 횟수, recent4 = 지난 4주 중 채운 주, season = 올해 목표 대비 % */
  rank_by?: 'week' | 'recent4' | 'season';
};

/** 사진 한 장 (checkins 한 줄) */
export type CheckinRow = {
  id: string;
  user_id: string;
  check_date: string;
  /** 남이 사진을 숨긴 인증이면 null (그룹 탭). 화면은 모찌만 */
  photo_path: string | null;
  date_verified: boolean;
  counted: boolean;
  created_at: string;
  /** 오늘 한 운동 (모찌 그림). 예전 인증은 null */
  exercise?: Exercise | null;
  /** false = 그룹엔 모찌만, 사진은 나만 */
  photo_public?: boolean;
  /** 연말 2+1 이벤트 보너스(+1)를 받은 인증 → 황금별 */
  bonus?: boolean;
};

/** 내 인증 (마이 탭): 내 사진은 언제나 경로가 있다 */
export type MyCheckinRow = CheckinRow & { photo_path: string };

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
