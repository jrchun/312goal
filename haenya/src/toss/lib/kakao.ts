/**
 * 토스판 "카톡으로 보내기". 원래: src/lib/kakao.web.ts (카카오 JS SDK)
 * 토스 미니앱 안에서는 카카오 SDK 대신 휴대폰 공유 창을 쓴다. 링크는 웹 주소가 아니라 토스 앱에서 열리는 링크로 바꾼다
 * (앱인토스 규칙: 공유 링크가 우리 웹사이트로 가면 안 된다).
 * 카드 그림을 공개 버킷(share-cards)에 올리고 그 주소를 토스 링크의 미리보기 그림(ogImageUrl)으로 쓴다 →
 * 카톡에 "문장 + 링크 미리보기(= 카드)" 한 덩어리로 간다(사용자 요청 2026-12-07: 예전엔 그림·문장·미리보기가 따로 가서 두 번 보낸 것처럼 보였다).
 * 그림 올리기가 실패하면 기본 미리보기(og-toss.png)로 보낸다.
 * 사람이 공유 창을 닫아도 알 수 없어 보낸 것으로 친다(찌르기 기록). 실패는 CANCELLED로 돌려준다 →
 * 부른 화면이 웹 주소로 다시 공유하는 길(대체 공유)로 빠지지 않게.
 */
import { SHARE_CARD_BUCKET, supabase } from '../../lib/supabase';
import { API_ORIGIN } from '../config';
import { tossShareLink, tossShareText } from '../sdk';

export type KakaoPending = { preview: string; send: () => void; cancel: () => void };
/** 토스판은 "카드 준비됐다" 창이 필요 없다(카카오 SDK의 아이폰 문제용이었다) */
export const kakaoPendingStore = { get: (): KakaoPending | null => null, subscribe: (_l: () => void) => () => undefined };

/** 기본 미리보기 그림. 그림을 바꾸면 v를 올린다(카톡·토스가 같은 주소의 예전 그림을 기억한다) */
export const TOSS_OG_IMAGE = `${API_ORIGIN}/og-toss.png?v=2`;

/** 웹 주소 → 토스 링크에 넣을 쿼리. /join/코드 → join, /event → go=event, 나머지 → 첫 화면 */
export function tossQueryFor(webLink: string): Record<string, string> {
  let path = '/';
  try {
    path = new URL(webLink, API_ORIGIN).pathname;
  } catch {
    /* 첫 화면 */
  }
  const join = path.match(/^\/join\/([A-Za-z0-9]{4,16})/);
  if (join) return { join: join[1].toUpperCase() };
  if (path.startsWith('/event')) return { go: 'event' };
  return {};
}

/** 카드 그림을 공개 주소로 올린다. 실패하면 null */
async function uploadCard(image: Blob): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) return null;
    const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
    const path = `${uid}/${id}.jpg`;
    const { error } = await supabase.storage.from(SHARE_CARD_BUCKET).upload(path, image, { contentType: 'image/jpeg' });
    if (error) throw error;
    return supabase.storage.from(SHARE_CARD_BUCKET).getPublicUrl(path).data.publicUrl;
  } catch (e) {
    console.warn('share card upload failed', e);
    return null;
  }
}

export async function shareCardToKakao(o: {
  image: Blob;
  title: string;
  description: string;
  link: string;
  buttonTitle: string;
}): Promise<void> {
  let link: string;
  try {
    const og = (await uploadCard(o.image)) ?? TOSS_OG_IMAGE;
    link = await tossShareLink(tossQueryFor(o.link), og);
  } catch (e) {
    console.warn('toss link failed', e);
    throw new Error('CANCELLED');
  }
  try {
    await tossShareText(`${o.title}\n${o.description}\n${link}`);
  } catch (e) {
    console.warn('toss share failed', e);
    throw new Error('CANCELLED');
  }
}
