import { Platform } from 'react-native';

/**
 * 스레드(Threads)에 인증 카드 올리기 (웹 전용, 토스판은 버튼을 숨긴다)
 * 스레드 글쓰기 링크(intent)는 글자만 넘길 수 있고 사진은 못 붙인다(2026-12 기준).
 * 그래서 1) 휴대폰은 공유 창으로 카드 + 글을 같이 넘긴다 → 공유 창에서 "Threads"를 고르면 사진 붙은 글쓰기 화면
 *      2) 공유 창이 안 되면(컴퓨터·카톡 안) 스레드 글쓰기 창을 글자만 채워 열고 'manual' → 화면이 카드를 띄워 저장 안내
 * 2번의 창 열기는 누른 순간 안에 해야 막히지 않아서, 앞에 기다리는 일(await)을 두지 않는다.
 */
export async function shareToThreads(blob: Blob, text: string): Promise<'shared' | 'cancelled' | 'manual'> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'manual';
  const file = new File([blob], 'haenya-card.jpg', { type: blob.type || 'image/jpeg' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file], text })) {
    try {
      await nav.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'cancelled';
      return 'manual';
    }
  }
  window.open(`https://www.threads.com/intent/post?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  return 'manual';
}
