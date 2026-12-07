import { supabase } from './supabase';
import { track } from './track';

/**
 * 3일짜리 초대장 만들기 (사용자 결정 2026-12-04). 새 멤버는 초대장 링크로만 들어온다(그룹 고정 코드로는 못 들어옴).
 * 10분 안에 또 부르면 DB가 방금 만든 초대장을 다시 준다. 웹·토스 공용(토스판 invite.ts도 이걸 쓴다).
 */
export async function createInvite(groupId: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_invite', { p_group_id: groupId });
  if (error || typeof data !== 'string') throw new Error(error?.message ?? 'INVITE_FAILED');
  track('invite_create');
  return data;
}
