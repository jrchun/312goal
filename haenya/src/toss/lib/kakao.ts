/**
 * 토스판 "카톡으로 보내기". 원래: src/lib/kakao.web.ts (카카오 JS SDK)
 * 토스 미니앱 안에서는 카카오 SDK 대신 휴대폰 공유 창을 쓴다. 링크는 웹 주소가 아니라 토스 앱에서 열리는 링크로 바꾼다
 * (앱인토스 규칙: 공유 링크가 우리 웹사이트로 가면 안 된다).
 *  1) 공유 창이 그림 파일을 받으면(navigator.share files): 카드 그림 + 문장 + 토스 링크
 *  2) 안 되면 토스 SDK 공유(Share.sendMessage): 문장 + 토스 링크 (미리보기 그림은 og-toss.png)
 * 사람이 공유 창을 닫으면 Error('CANCELLED'). 그 밖의 실패도 CANCELLED로 돌려준다 →
 * 부른 화면이 웹 주소로 다시 공유하는 길(대체 공유)로 빠지지 않게.
 * 주의: 2)는 사람이 실제로 보냈는지 알 수 없어 보낸 것으로 친다(찌르기 기록).
 */
import { API_ORIGIN } from '../config';
import { tossShareLink, tossShareText } from '../sdk';

export type KakaoPending = { preview: string; send: () => void; cancel: () => void };
/** 토스판은 "카드 준비됐다" 창이 필요 없다(카카오 SDK의 아이폰 문제용이었다) */
export const kakaoPendingStore = { get: (): KakaoPending | null => null, subscribe: (_l: () => void) => () => undefined };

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

export async function shareCardToKakao(o: {
  image: Blob;
  title: string;
  description: string;
  link: string;
  buttonTitle: string;
}): Promise<void> {
  let link: string;
  try {
    link = await tossShareLink(tossQueryFor(o.link), `${API_ORIGIN}/og-toss.png`);
  } catch (e) {
    console.warn('toss link failed', e);
    throw new Error('CANCELLED');
  }
  const text = `${o.title}\n${o.description}\n${link}`;

  const file = new File([o.image], 'haenya.jpg', { type: 'image/jpeg' });
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { canShare?: (d: ShareData) => boolean }) : null;
  if (nav?.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text });
      return;
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') throw new Error('CANCELLED');
      // 그림 공유가 막히면 문장 공유로
    }
  }
  try {
    await tossShareText(text);
  } catch (e) {
    console.warn('toss share failed', e);
    throw new Error('CANCELLED');
  }
}
