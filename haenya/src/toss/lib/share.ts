/**
 * 토스판 이미지 공유·저장 (인스타 스토리 카드 등). 원래: src/lib/share.web.ts
 * 1) 공유 창이 그림 파일을 받으면 공유 창  2) 안 되면 토스 SDK로 휴대폰에 저장  3) 그것도 안 되면 'manual'(길게 눌러 저장 안내)
 */
import { tossSaveBase64 } from '../sdk';

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

export async function shareImage(blob: Blob, filename: string): Promise<'shared' | 'cancelled' | 'manual'> {
  const type = blob.type || 'image/jpeg';
  const file = new File([blob], filename, { type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
      return 'shared';
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await tossSaveBase64(await toBase64(blob), filename, type);
    return 'shared';
  } catch {
    return 'manual';
  }
}
