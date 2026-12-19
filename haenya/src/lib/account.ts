/**
 * 인증 삭제 · 그룹 나가기 · 회원 탈퇴.
 * 사진 파일은 SQL로 못 지우므로(Storage 보호) 먼저 Storage API로 내 폴더를 비우고 DB 함수를 부른다.
 */
import { avatarToDb, type Avatar } from './mochi';
import { thumbOf } from './photos';
import { CHECKIN_BUCKET, SHARE_CARD_BUCKET, supabase } from './supabase';

/**
 * 내 사진 파일을 모두 지운다: {지금 그룹}/{나}/ 폴더 + 그룹을 옮겨 오면서 가져온 인증의 예전 그룹 폴더(move_group은 파일을 안 옮긴다)
 */
async function removeMyPhotos(groupId: string, userId: string) {
  const { data } = await supabase.from('checkins').select('photo_path').eq('group_id', groupId).eq('user_id', userId);
  const groups = new Set([groupId, ...((data ?? []) as { photo_path: string }[]).map((c) => c.photo_path.split('/')[0]).filter(Boolean)]);
  for (const g of groups) await removeFolder(`${g}/${userId}`);
}

async function removeFolder(prefix: string, bucket = CHECKIN_BUCKET) {
  for (let round = 0; round < 20; round++) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, { limit: 100 });
    if (error) throw new Error('PHOTO_DELETE_FAILED');
    if (!data || data.length === 0) return;
    const { error: e } = await supabase.storage.from(bucket).remove(data.map((f) => `${prefix}/${f.name}`));
    if (e) throw new Error('PHOTO_DELETE_FAILED');
    if (data.length < 100) return;
  }
}

/** 인증 하나 지우기 (사진 파일 + 기록). 인정된 것이면 같은 날 다음 사진이 인정으로 올라간다(DB 트리거) */
/**
 * 인증 지우기. keepCount = 사진만 지우고 횟수는 남긴다(사용자 결정 2026-11-11: 지울 때 "횟수도 뺄까?"를 묻는다).
 * 사진 파일 먼저(Storage) → DB. keepCount면 인증 기록은 남기고 사진 목록에서만 빠진다(remove_checkin_photo)
 */
export async function deleteCheckin(c: { id: string; photo_path: string }, keepCount = false) {
  const { error: e1 } = await supabase.storage.from(CHECKIN_BUCKET).remove([c.photo_path, thumbOf(c.photo_path)]);
  if (e1) throw new Error('PHOTO_DELETE_FAILED');
  const { error } = keepCount
    ? await supabase.rpc('remove_checkin_photo', { p_checkin_id: c.id })
    : await supabase.from('checkins').delete().eq('id', c.id);
  if (error) throw new Error(error.message);
}

/** 내 사진 파일만 모두 지우기 (토스로 옮길 때, 지금 토스 계정에 쌓인 사진) */
export async function removeAllMyPhotos(groupId: string | null, userId: string) {
  if (groupId) await removeMyPhotos(groupId, userId);
  await removeFolder(userId, SHARE_CARD_BUCKET);
}

export async function leaveGroup(groupId: string, userId: string) {
  await removeMyPhotos(groupId, userId);
  const { error } = await supabase.rpc('leave_group', { p_group_id: groupId });
  if (error) throw new Error(error.message);
}

export async function deleteMyAccount(groupId: string | null, userId: string) {
  if (groupId) await removeMyPhotos(groupId, userId);
  await removeFolder(userId, SHARE_CARD_BUCKET); // 토스판 공유 카드 그림
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw new Error(error.message);
  // 계정이 이미 지워졌으니 서버 로그아웃은 403이 난다 → 이 브라우저의 로그인 정보만 지운다
  await supabase.auth.signOut({ scope: 'local' });
}

/** 내 인증 사진을 그룹에 보여 주기/숨기기 (숨겨도 나는 계속 본다) */
export async function setCheckinPhotoPublic(checkinId: string, isPublic: boolean) {
  const { error } = await supabase.rpc('set_checkin_photo_public', { p_checkin_id: checkinId, p_public: isPublic });
  if (error) throw new Error(error.message);
}

/** 내 요정 꾸미기 저장 ({ v: 2, skin, hair, hairColor }) */
export async function saveMochi(userId: string, avatar: Avatar) {
  const { error } = await supabase.from('profiles').update({ mochi: avatarToDb(avatar) }).eq('id', userId);
  if (error) throw new Error(error.message);
}

/**
 * 이름·약관 저장 (시작하기 화면 /login, 첫 인증 때 이름 창 NameSheet 같이 씀).
 * 이름 전에 만든 손님 그룹("내 그룹", 2026-12-17)은 내가 그룹장이고 이름이 그대로면 "성우네 그룹"으로 바꿔 둔다.
 * 오류: NAME_BANNED(금지어) / SAVE_FAILED
 */
/** 약관·개인정보·만 14세 동의만 먼저 (사진 길, 2026-12-19): 사진을 저장하기 전에. 이름은 완료 화면에서 */
export async function agreeTerms(userId: string) {
  const { error } = await supabase.from('profiles').update({ terms_agreed_at: new Date().toISOString() }).eq('id', userId);
  if (error) throw new Error('SAVE_FAILED');
}

export async function saveMyName(
  userId: string,
  name: { family: string; given: string },
  opts: { agree: boolean; group?: { id: string; name: string; owner_id?: string | null } | null; guestGroup: string; autoName: string },
) {
  const fields = {
    family_name: name.family,
    given_name: name.given,
    nickname: `${name.family}${name.given}`,
    ...(opts.agree ? { terms_agreed_at: new Date().toISOString() } : {}),
  };
  const { error } = await supabase.from('profiles').update(fields).eq('id', userId);
  if (error) throw new Error(error.message === 'NAME_BANNED' ? 'NAME_BANNED' : 'SAVE_FAILED');
  const g = opts.group;
  if (g && g.owner_id === userId && g.name === opts.guestGroup) {
    // 실패해도 그만(이름은 설정에서 바꿀 수 있다)
    await supabase.from('groups').update({ name: opts.autoName.slice(0, 20) }).eq('id', g.id);
  }
}
