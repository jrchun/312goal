import { Platform, Share } from 'react-native';
import { IS_TOSS, WEB_ORIGIN } from './target';

/** 배포 주소. 웹에서는 지금 열린 주소를 쓰고, 앱에서는 EXPO_PUBLIC_SITE_URL.
 * 토스판은 화면이 토스 쪽 주소(<appName>.apps.tossmini.com)에서 열리므로 우리 서버 주소를 쓴다 */
export function siteUrl(): string {
  if (IS_TOSS) return WEB_ORIGIN;
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return process.env.EXPO_PUBLIC_SITE_URL ?? 'http://localhost:8081';
}

export function inviteUrl(code: string): string {
  return `${siteUrl()}/join/${code}`;
}

/** 초대 링크 복사(웹) 또는 공유 시트(앱). 카톡 공유 카드는 STAGE 5 */
export async function copyOrShareInvite(code: string): Promise<'copied' | 'shared' | 'failed'> {
  try {
    if (IS_TOSS) {
      // 토스판: 공유 링크가 우리 웹사이트로 가면 안 된다(앱인토스 규칙) → 토스 앱에서 열리는 링크로
      const { tossShareLink, tossShareText } = await import('./toss');
      const link = await tossShareLink({ join: code }, `${WEB_ORIGIN}/og.png`);
      await tossShareText(`너도 했냐? ${link}`);
      return 'shared';
    }
    const url = inviteUrl(code);
    if (Platform.OS === 'web') {
      await navigator.clipboard.writeText(url);
      return 'copied';
    }
    await Share.share({ message: `너도 했냐? ${url}` });
    return 'shared';
  } catch {
    return 'failed';
  }
}
