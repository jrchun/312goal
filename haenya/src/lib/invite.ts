import { Platform, Share } from 'react-native';
import { createInvite } from './inviteToken';

// 토스판은 src/toss/lib/invite.ts 로 갈아 끼운다 (서버 주소·토스 초대 링크)

/** 배포 주소. 웹에서는 지금 열린 주소를 쓰고, 앱에서는 EXPO_PUBLIC_SITE_URL */
export function siteUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return process.env.EXPO_PUBLIC_SITE_URL ?? 'http://localhost:8081';
}

export function inviteUrl(code: string): string {
  return `${siteUrl()}/join/${code}`;
}

/** 화면에 보여 줄 초대 정보 한 줄 (웹: 초대 주소) */
export function inviteLabel(code: string): string {
  return inviteUrl(code);
}

/**
 * 초대장 링크 복사(웹) 또는 공유 시트(앱). 누를 때마다 3일짜리 초대장을 받아 온다(createInvite).
 * 웹 복사는 "누른 순간" 안에 해야 해서(사파리), 초대장을 기다리는 동안도 복사가 이어지게 ClipboardItem에 약속(Promise)을 넘긴다.
 */
export async function copyOrShareInvite(groupId: string): Promise<'copied' | 'shared' | 'failed'> {
  try {
    if (Platform.OS === 'web') {
      const url = createInvite(groupId).then(inviteUrl);
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': url.then((u) => new Blob([u], { type: 'text/plain' })) })]);
      } catch {
        await navigator.clipboard.writeText(await url); // 약속을 못 받는 브라우저
      }
      return 'copied';
    }
    await Share.share({ message: `너도 했냐? ${inviteUrl(await createInvite(groupId))}` });
    return 'shared';
  } catch {
    return 'failed';
  }
}
