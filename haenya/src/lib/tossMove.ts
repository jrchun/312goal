/**
 * 웹 계정 → 토스로 옮기기 (2026-12-06). DB: docs/schema.sql 12번(toss_links, toss_move_codes).
 * 2026-12-13 사용자 결정(웹이 기준)으로 웹에서 옮기라는 안내·코드 만들기는 없앴다. 남은 것은 토스판이 옛 코드
 * (intoss://haenya?move=코드)를 받는 쪽뿐이다(src/toss/components/MoveAccount.tsx). 이미 옮긴 계정은 웹·토스 둘 다 계속 된다.
 */
import { supabase } from './supabase';

/** 코드 모양 맞추기: 대문자, 글자·숫자만 (ab12-cd34 → AB12CD34) */
export function normalizeMoveCode(v: string): string {
  return v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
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
