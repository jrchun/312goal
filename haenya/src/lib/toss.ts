/**
 * 토스 미니앱(앱인토스) SDK 묶음. 토스판(IS_TOSS)에서만 부른다.
 * SDK는 필요할 때 불러온다(import()) → 웹판 첫 화면에는 SDK 코드가 들어가지 않는다.
 *
 * 앱 이름(appName)은 앱인토스 콘솔에 등록한 이름과 같아야 한다: apps-in-toss.config.ts 와 같이 고친다.
 */
import { IS_TOSS } from './target';

export const TOSS_APP_NAME = 'haenya';

const sdk = () => import('@apps-in-toss/web-framework');

/**
 * 토스 사용자 확인용 1회용 코드(5분, 한 번만). 우리 서버(/api/toss-login)가 토스 서버에서 사용자 식별키로 바꾼다.
 * (식별키를 앱이 직접 서버로 보내면 남이 흉내 낼 수 있어서, 코드 교환 방식만 쓴다)
 */
export async function tossAuthCode(): Promise<string> {
  if (!IS_TOSS) throw new Error('NOT_TOSS');
  const { User } = await sdk();
  const r = await User.createAnonymousKeyAuthCode();
  if (!r || typeof r !== 'object' || !('code' in r) || !r.code) throw new Error('TOSS_CODE_FAILED');
  return r.code;
}

/**
 * 토스 앱에서 열리는 공유 링크(https). 초대 코드는 경로 대신 쿼리로 넘긴다(?join=코드):
 * 웹뷰가 딥링크 경로를 어떤 주소로 여는지 문서에 없어서, 첫 화면(/)에서 쿼리를 읽는 쪽이 안전하다.
 */
export async function tossShareLink(query: Record<string, string> = {}, ogImageUrl?: string): Promise<string> {
  const { Share } = await sdk();
  const qs = new URLSearchParams(query).toString();
  return Share.createLink({ path: `intoss://${TOSS_APP_NAME}${qs ? `?${qs}` : ''}`, ...(ogImageUrl ? { ogImageUrl } : {}) });
}

/** 휴대폰 공유 창으로 글(링크 포함) 보내기 */
export async function tossShareText(message: string): Promise<void> {
  const { Share } = await sdk();
  await Share.sendMessage({ message });
}
