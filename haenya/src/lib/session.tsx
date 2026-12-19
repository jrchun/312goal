import type { Session } from '@supabase/supabase-js';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { clearCache } from './cache';
import { seasonGoalNow } from './dates';
import { clearSignedUrls } from './photos';
import { isServer, supabase } from './supabase';
import { isTossEmail } from './accounts';
import { IS_TOSS } from './target';
import { autoLogin } from './autoLogin';
import type { Membership, PinStatus, Profile } from './types';

type SessionState = {
  /** 처음 세션·프로필을 읽는 중 */
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  /** 내가 속한 그룹 (MVP: 한 사람 한 그룹). 없으면 null */
  membership: Membership | null;
  /** 되찾기용 4자리를 정했는지 / 임시 숫자인지 */
  pin: PinStatus | null;
  /** 프로필·그룹 정보를 다시 읽는다 (약관 동의, 그룹 합류 뒤 호출) */
  refresh: () => Promise<UserState>;
  signOut: () => Promise<void>;
};

export type UserState = { session: Session | null; profile: Profile | null; membership: Membership | null; pin: PinStatus | null };

const Ctx = createContext<SessionState | null>(null);

/**
 * 내 프로필·그룹·숫자 상태 읽기. 하나라도 못 읽으면 오류를 던진다.
 * (못 읽은 걸 "없음"으로 치면, 잠깐 인터넷이 끊겼을 때 멀쩡한 계정이 "프로필 미완성"으로 보여
 *  이름·숫자를 다시 정하는 화면으로 가 버린다)
 */
/** 저장된 목표는 들어온 해의 것 → 지금 해의 목표로 바꿔 둔다(DB season_goal_for와 같은 규칙) */
function withSeasonGoal(m: Membership): Membership {
  return { ...m, season_goal: seasonGoalNow(m.season_goal, m.joined_at) };
}

async function loadUserData(userId: string) {
  const [{ data: profile, error: e1 }, { data: member, error: e2 }, { data: pin, error: e3 }] = await Promise.all([
    supabase.from('profiles').select('id, nickname, family_name, given_name, avatar_url, terms_agreed_at, mochi, league_off, photos_private').eq('id', userId).maybeSingle(),
    supabase
      .from('group_members')
      .select('season_goal, role, joined_at, group:groups(id, name, invite_code, weekly_goal, season_goal, owner_id)')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase.rpc('my_pin_status').maybeSingle(),
  ]);
  if (e1 || e2 || e3) throw new Error('LOAD_FAILED');
  return {
    profile: (profile as Profile | null) ?? null,
    membership: member && member.group ? withSeasonGoal(member as unknown as Membership) : null,
    pin: (pin as PinStatus | null) ?? null,
  };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  // 서버(정적 HTML)와 브라우저 첫 화면이 같아야 하므로 둘 다 '불러오는 중'으로 시작
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [pin, setPin] = useState<PinStatus | null>(null);

  // 여러 번 겹쳐 읽을 때 마지막 요청만 반영한다.
  // (가입 직후 시작된 느린 읽기가, 이름·숫자 저장 뒤의 새 읽기보다 늦게 도착해 "미완성"으로 덮어쓰던 문제)
  // 밀려난 읽기는 마지막 읽기가 끝날 때까지 기다렸다가 그 결과를 돌려준다(2026-12-17): 가입 직후 refresh()가
  // 로그인 알림(SIGNED_IN)의 읽기에 밀려 화면 상태가 아직 비었는데 먼저 돌아와, 다음 화면이 "로그인 전"으로 보던 문제
  const latest = useRef(0);
  const latestRun = useRef<Promise<UserState> | null>(null);
  const run = useCallback(async (s: Session | null, id: number): Promise<UserState | null> => {
    let d: Omit<UserState, 'session'> = { profile: null, membership: null, pin: null };
    if (s) {
      // 못 읽으면 조금씩 쉬었다가 다시 (0.5초 → 1.5초 → 3초 … 최대 5초 간격). 읽을 때까지 "불러오는 중"으로 둔다
      for (let attempt = 0; ; attempt++) {
        try {
          d = await loadUserData(s.user.id);
          break;
        } catch {
          await new Promise((r) => setTimeout(r, Math.min(5000, 500 + attempt * 1000)));
          if (id !== latest.current) return null;
        }
      }
    }
    if (id !== latest.current) return null;
    if (!s) {
      clearCache();
      clearSignedUrls();
    }
    setSession(s);
    setProfile(d.profile);
    setMembership(d.membership);
    setPin(d.pin);
    setLoading(false);
    return { session: s, ...d };
  }, []);
  const apply = useCallback((s: Session | null): Promise<UserState> => {
    const id = ++latest.current;
    const p: Promise<UserState> = run(s, id).then((r) => r ?? (latestRun.current && latestRun.current !== p ? latestRun.current : { session: s, profile: null, membership: null, pin: null }));
    latestRun.current = p;
    return p;
  }, [run]);

  useEffect(() => {
    if (isServer) return;
    supabase.auth.getSession().then(async ({ data }) => {
      // 로그인 안 돼 있으면 자동 로그인(웹판: 없음, 토스판: 토스 식별키 — src/toss/lib/autoLogin.ts).
      // 성공하면 아래 SIGNED_IN에서 읽는다. 실패하면 로그인 없는 상태로 두고 첫 화면에서 다시 시도한다.
      if (!data.session && (await autoLogin())) return;
      const st = await apply(data.session);
      // 서버에서 계정이 지워졌는데 이 기기에 옛 로그인이 남은 경우(예: 토스 계정을 웹 계정에 이어 붙인 뒤, 2026-12-11):
      // 프로필이 없어 이름 입력에서 막힌다 → 옛 로그인을 비우고 다시 자동 로그인
      if (st.session && !st.profile) {
        const { error } = await supabase.auth.getUser();
        if (error?.status && error.status < 500) {
          await supabase.auth.signOut({ scope: 'local' });
          if (await autoLogin()) return;
          apply(null);
        }
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // 토큰 갱신은 사용자 정보가 바뀌지 않으므로 세션만 교체
      if (event === 'TOKEN_REFRESHED') setSession(s);
      else if (event !== 'INITIAL_SESSION') setTimeout(() => apply(s), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [apply]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    return apply(data.session);
  }, [apply]);

  // 이 브라우저에서만 로그아웃한다. (기본값은 "모든 기기에서 로그아웃"이라 Safari에서 나가면 카톡 브라우저·다른 폰도 같이 풀려 버린다)
  const signOut = useCallback(async () => {
    await supabase.auth.signOut({ scope: 'local' });
    await apply(null);
  }, [apply]);

  return (
    <Ctx.Provider value={{ loading, session, profile, membership, pin, refresh, signOut }}>{children}</Ctx.Provider>
  );
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('SessionProvider 밖에서 useSession 사용');
  return v;
}

/**
 * 토스판 계정처럼 다루나 (되찾기 숫자·로그아웃 없음). 토스판 앱 안이면 늘 그렇다:
 * 웹 계정을 토스로 옮긴 사람(src/lib/tossMove.ts)은 이메일이 웹 계정이어도 토스가 알아보고 들어온다.
 */
export function isTossAccount(s: Pick<SessionState, 'session'>): boolean {
  return IS_TOSS || isTossEmail(s.session?.user.email);
}

/** 되찾기 숫자 4자리를 정해야 하나 (토스 계정은 토스가 사람을 알아보므로 필요 없다) */
export function needsPin(s: Pick<SessionState, 'session' | 'pin'>): boolean {
  if (isTossAccount(s)) return false;
  return !s.pin?.has_pin || !!s.pin?.is_temp;
}

type Who = Pick<SessionState, 'session' | 'profile' | 'pin'>;

/**
 * 이름·약관 전의 웹 손님 (사용자 결정 2026-12-17: 처음 온 사람을 바로 가입시키지 않는다).
 * 첫 화면 [혼자 시작하기]가 이 기기에 계정만 만들고 캐릭터 → 목표 → 홈 → 카메라까지 그냥 쓴다.
 * 이름·약관은 첫 사진을 올릴 때(NameSheet), 비밀번호는 나중에(홈 안내 줄·설정). 토스 계정은 해당 없음.
 */
export function isGuest(s: Who): boolean {
  // 2026-12-19: 사진 길은 올리기 직전에 동의만 먼저 받는다 → 동의는 했고 이름은 아직인 사람도 손님
  return !isTossAccount(s) && !!s.session && !!s.profile && !s.profile.given_name && !s.pin?.has_pin;
}

/** 이름·약관을 마쳤나 (임시 비밀번호면 새로 정해야 해서 아님) */
export function isNamed(s: Who): boolean {
  return !!s.profile?.terms_agreed_at && !!s.profile?.given_name && !s.pin?.is_temp;
}

/**
 * 앱 화면에 들어가도 되나: 이름·약관을 마쳤거나, 막 시작한 웹 손님.
 * 비밀번호(숫자 4자리)는 들어오는 조건이 아니다(2026-12-17부터 나중에 정한다). 임시 비밀번호는 먼저 새로.
 */
export function profileComplete(s: Who): boolean {
  return isNamed(s) || isGuest(s);
}

/** 가입을 다 마쳤나: 이름·약관 + 비밀번호 (토스 계정은 비밀번호 없음) */
export function fullyRegistered(s: Who): boolean {
  return !!s.profile?.terms_agreed_at && !!s.profile?.given_name && !needsPin(s);
}

/** 화면에 부를 이름 (이름만. 없으면 전체 닉네임) */
export function displayName(p: Profile | null | undefined): string {
  return p?.given_name || p?.nickname || '';
}

/**
 * 로그인 상태에 따라 가야 할 곳.
 *  로그인 전 → 초대 링크면 그 링크, 아니면 첫 화면
 *  프로필 미완성(약관·이름·4자리) → /login (시작하기 화면)
 *  초대 링크로 왔고 그룹이 없으면 → 그 초대 링크 (자동 합류)
 *  그룹 있음 → /home, 없음 → /create-group
 */
export function nextRoute(
  s: Pick<SessionState, 'session' | 'profile' | 'membership' | 'pin'>,
  next?: string | null,
): string {
  if (!s.session) return next?.startsWith('/join/') ? next : '/';
  if (!profileComplete(s)) return next ? `/login?next=${encodeURIComponent(next)}` : '/login';
  if (next?.startsWith('/join/') && !s.membership) return next;
  return s.membership ? '/home' : '/create-group';
}
