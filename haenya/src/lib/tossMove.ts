/**
 * 웹 계정 → 토스로 옮기기 (사용자 결정 2026-12-06). DB: docs/schema.sql 12번(toss_links, toss_move_codes).
 * 웹: 코드(8자리, 10분)를 만들어 토스 링크 intoss://haenya?move=코드 로 연다 → 토스판 /move 가 받아서 옮긴다.
 * 옮겨도 웹 계정은 그대로라 웹에서도 계속 들어온다(사용자 결정: 토스 검토 중 새 기능을 웹에서 먼저 써 보게).
 */
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { supabase } from './supabase';

/**
 * 웹 홈 안내·설정의 [토스로 옮기기]를 보여 줄지. 토스판 쪽(코드 받기)이 들어간 번들이 토스 검수를 통과해 나간 뒤에 true로.
 * 그 전에도 /move 주소로 직접 들어가면 코드는 만들 수 있다(시험용).
 */
export const TOSS_MOVE_OPEN = true;

const PREVIEW_KEY = 'haenya:toss-move-preview';

/**
 * 웹의 /moving·/move 를 보여 줄지. TOSS_MOVE_OPEN 전에는 숨긴다(사용자 요청 2026-12-06: 검수 전엔 웹에서 잠깐 숨김).
 * 시험용 문: 주소 끝에 ?preview=1 을 붙여 한 번 열면 이 기기에서는 계속 보인다(?preview=0 으로 끔).
 * 'wait' 동안은 아무것도 그리지 않는다(주소 값은 화면이 뜬 뒤에 읽어야 해서 — 웹 공통 함정).
 */
export function useMovePageVisible(): 'wait' | 'show' | 'hide' {
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const [state, setState] = useState<'wait' | 'show' | 'hide'>(TOSS_MOVE_OPEN ? 'show' : 'wait');
  useEffect(() => {
    if (TOSS_MOVE_OPEN) return;
    let on = false;
    try {
      if (preview === '1') localStorage.setItem(PREVIEW_KEY, '1');
      if (preview === '0') localStorage.removeItem(PREVIEW_KEY);
      on = localStorage.getItem(PREVIEW_KEY) === '1';
    } catch {
      on = preview === '1';
    }
    setState(on ? 'show' : 'hide');
  }, [preview]);
  return state;
}

const TOSS_APP = 'haenya';
/** 토스 안드로이드 앱 패키지 (intent 주소에서 토스가 없으면 플레이스토어로) */
const TOSS_ANDROID_PACKAGE = 'viva.republica.toss';

/** 웹 → 토스 앱 링크. 안드로이드는 intent:// (토스가 없으면 스토어로), 그 밖은 intoss:// */
export function tossLink(query: string): string {
  const android = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
  return android
    ? `intent://${TOSS_APP}?${query}#Intent;scheme=intoss;package=${TOSS_ANDROID_PACKAGE};end`
    : `intoss://${TOSS_APP}?${query}`;
}

export function tossMoveLink(code: string): string {
  return tossLink(`move=${encodeURIComponent(code)}`);
}

/** 웹: 휴대폰 브라우저인가 (컴퓨터에서는 토스가 안 열린다). 화면이 뜬 뒤에만 부를 것(useHydrated) */
export function isMobileWeb(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * 웹 → 토스 열기 (사용자 결정 2026-12-07: 웹으로 온 사람을 토스로 유도). 누르는 순간 불러야 한다.
 * 2.5초 안에 화면이 가려지면(토스가 열림) true, 그대로면 false(토스가 없거나 막힘 → 웹으로 계속 안내).
 */
export function openToss(query = ''): Promise<boolean> {
  return new Promise((resolve) => {
    let left = false;
    const away = () => {
      left = true;
    };
    document.addEventListener('visibilitychange', away);
    window.addEventListener('pagehide', away);
    window.addEventListener('blur', away);
    window.location.href = tossLink(query);
    setTimeout(() => {
      document.removeEventListener('visibilitychange', away);
      window.removeEventListener('pagehide', away);
      window.removeEventListener('blur', away);
      resolve(left);
    }, 2500);
  });
}

/** 코드 모양 맞추기: 대문자, 글자·숫자만 (ab12-cd34 → AB12CD34) */
export function normalizeMoveCode(v: string): string {
  return v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

/** 보여 줄 때는 4자리씩 끊는다 (AB12 CD34) */
export function prettyMoveCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}

/** 웹: 옮기기 코드 만들기 */
export async function createMoveCode(): Promise<{ code: string; until: string }> {
  const { data, error } = await supabase.rpc('create_toss_move_code').single();
  if (error || !data) throw new Error(error?.message ?? 'MOVE_FAILED');
  const row = data as { move_code: string; valid_until: string };
  return { code: row.move_code, until: row.valid_until };
}

const MOVED_KEY = 'haenya:toss-moved';

/** 내 계정이 이미 토스로 옮겨졌나. 한 번 옮긴 걸 확인하면 이 기기에 기억해 다시 묻지 않는다 */
export async function isMovedToToss(): Promise<boolean> {
  try {
    if (localStorage.getItem(MOVED_KEY) === '1') return true;
  } catch {
    // 저장소를 못 쓰는 브라우저: DB에 묻는다
  }
  const { data, error } = await supabase.rpc('my_toss_link');
  if (error) throw new Error(error.message);
  if (data === true) {
    try {
      localStorage.setItem(MOVED_KEY, '1');
    } catch {
      // 기억 못 해도 괜찮다
    }
  }
  return data === true;
}

export type MovePreview = { display_name: string; group_name: string | null; my_checkins: number };

/** 토스: 이 코드가 누구 기록인지 (코드를 쓰지는 않는다) */
export async function previewMove(code: string): Promise<MovePreview> {
  const { data, error } = await supabase.rpc('toss_move_preview', { p_code: code }).single();
  if (error || !data) throw new Error(error?.message ?? 'MOVE_CODE_INVALID');
  return data as MovePreview;
}

/** 토스: 옮기기. 지금 토스 계정의 사진 파일을 먼저 지우고(Storage는 SQL로 못 지움) DB가 연결 + 지금 계정 삭제 */
export async function linkTossAccount(code: string, removePhotos: () => Promise<void>): Promise<void> {
  await removePhotos();
  const { error } = await supabase.rpc('link_toss_account', { p_code: code });
  if (error) throw new Error(error.message);
  // 지금 토스 계정은 지워졌다 → 서버 로그아웃은 실패하니 이 기기 로그인 정보만 지운다
  await supabase.auth.signOut({ scope: 'local' });
}
