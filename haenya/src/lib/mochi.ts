/**
 * 했나요정 (사용자 확정 2026-12-08: 도트 사람 캐릭터로 바뀜. 예전 말랑한 모찌 그림은 지움).
 * 인증할 때 그룹에 사진 대신(또는 사진과 함께) 올라가는 그림. 그림 재료·조합은 `src/lib/people.ts`(설명 `docs/people.md`).
 *
 * 꾸미기는 네 가지: 피부색 / 머리 모양 / 머리 색 / 내 벽(바탕색). (나중에 옷 등 부위가 늘면 Avatar에 칸을 더한다)
 * 운동은 4가지: 근력 · 러닝 · 요가 · 홈트 (인증할 때마다 고른다) → 도트 캐릭터의 운동 포즈로.
 * 코드 이름(mochi, profiles.mochi)은 그대로 둔다.
 */
import { HAIR_COLORS, HAIR_STYLES, SKIN_TONES, type PersonSpec } from './people';
import { walls } from '../theme';

export type Exercise = 'strength' | 'run' | 'yoga' | 'home';
export const EXERCISES: Exercise[] = ['strength', 'run', 'yoga', 'home'];
export const isExercise = (v: unknown): v is Exercise => EXERCISES.includes(v as Exercise);

/** 인증 운동 → 도트 캐릭터 포즈 이름 */
const POSE_OF: Record<Exercise, string> = { strength: 'strength', run: 'running', yoga: 'yoga', home: 'hometraining' };

/** DB profiles.mochi에 저장하는 모양: { v: 2, skin, hair, hairColor, wall } (200자 제한 안). wall = 내 벽(요정 뒤 바탕색, 없으면 기본) */
export type Avatar = { skin: string; hair: string; hairColor: string; wall: string };
export const DEFAULT_AVATAR: Avatar = { skin: 'light', hair: 'm_short_crop', hairColor: 'black', wall: 'gray' };

const SKIN_IDS = SKIN_TONES.map((v) => v.id);
const HAIR_IDS = HAIR_STYLES.map((v) => v.id);
const COLOR_IDS = HAIR_COLORS.map((v) => v.id);
const WALL_IDS = walls.map((v) => v.id);

/** 새 캐릭터(v2)로 꾸민 적이 있는지. 예전 모찌 설정({b1, b2, …})이나 빈 값이면 false */
export const isNewAvatar = (v: unknown): boolean => !!v && typeof v === 'object' && (v as { v?: unknown }).v === 2;

/** DB에서 읽은 값(아무 모양일 수 있음)을 안전한 캐릭터 설정으로. 예전 모찌 설정은 기본 캐릭터로 */
export function toAvatar(v: unknown): Avatar {
  const o = (isNewAvatar(v) ? v : {}) as Record<string, unknown>;
  const pick = (k: keyof Avatar, ids: string[]) => (typeof o[k] === 'string' && ids.includes(o[k] as string) ? (o[k] as string) : DEFAULT_AVATAR[k]);
  return { skin: pick('skin', SKIN_IDS), hair: pick('hair', HAIR_IDS), hairColor: pick('hairColor', COLOR_IDS), wall: pick('wall', WALL_IDS) };
}

/** 저장할 값 */
export const avatarToDb = (a: Avatar) => ({ v: 2, skin: a.skin, hair: a.hair, hairColor: a.hairColor, wall: a.wall });

/** 내 벽 색 (요정이 칸을 채우는 곳의 바탕: 내 정보 카드·숨긴 사진 칸) */
export const wallColor = (a: Avatar) => (walls.find((w) => w.id === a.wall) ?? walls[0]).color;

/** 아무거나: 몸 세 가지를 무작위로, 벽은 그대로 (민머리는 빼고 — 고르면 되지만 무작위로 나오면 어색하다) */
export function randomAvatar(wall: string = DEFAULT_AVATAR.wall): Avatar {
  const r = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  return { skin: r(SKIN_IDS), hair: r(HAIR_IDS.filter((h) => h !== 'bald')), hairColor: r(COLOR_IDS), wall };
}

/** 오래 쉰 사람: 마지막 인증(없으면 가입일)부터 이만큼 지나면 엎드려 턱 괸 모습 (사용자 요청 2026-12-13). DB days_silent 기준 */
export const AWAY_DAYS = 7;
export const isAway = (daysSilent?: number | null) => (daysSilent ?? 0) >= AWAY_DAYS;

/** away면 운동과 상관없이 엎드려 쉬는 모습('lying'). 그릴 때 쓰는 설정. exercise가 없으면 서 있는 모습 */
export function personSpec(a: Avatar, exercise?: Exercise | null, away = false): PersonSpec {
  return { pose: away ? 'lying' : isExercise(exercise) ? POSE_OF[exercise] : 'stand', skin: a.skin, hair: a.hair, hairColor: a.hairColor };
}

/** 꾸미기 화면의 세 줄: 고를 수 있는 값 목록 */
export const AVATAR_OPTIONS = {
  skin: SKIN_TONES.map((v) => ({ id: v.id, label: v.label, swatch: v.swatch as string | undefined })),
  hair: HAIR_STYLES.map((v) => ({ id: v.id, label: v.label, swatch: undefined as string | undefined })),
  hairColor: HAIR_COLORS.map((v) => ({ id: v.id, label: v.label, swatch: v.swatch as string | undefined })),
  wall: walls.map((v) => ({ id: v.id, label: v.label, swatch: v.color as string | undefined })),
} satisfies Record<keyof Avatar, { id: string; label: string; swatch?: string }[]>;
