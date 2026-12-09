/**
 * 토스 미니앱(앱인토스) SDK를 부르는 곳은 여기 하나. src/toss/ 밖에서는 부르지 않는다.
 * SDK는 필요할 때 불러온다(import()).
 */
import { TOSS_APP_NAME } from './config';

const sdk = () => import('@apps-in-toss/web-framework');

/**
 * 토스 사용자 확인용 1회용 코드(5분, 한 번만). 우리 서버(/api/toss-login)가 토스 서버에서 사용자 식별키로 바꾼다.
 * (식별키를 앱이 직접 서버로 보내면 남이 흉내 낼 수 있어서, 코드 교환 방식만 쓴다)
 */
export async function tossAuthCode(): Promise<string> {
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

/** 이미지 등을 휴대폰에 저장 (토스앱 Android 5.218.0, iOS 5.216.0 이상) */
export async function tossSaveBase64(data: string, fileName: string, mimeType: string): Promise<void> {
  const { File } = await sdk();
  await File.saveBase64({ data, fileName, mimeType });
}

/** 행동 기록 (콘솔 핵심 지표용). 지원 안 되는 토스 앱 버전에서는 SDK가 조용히 무시한다 */
export async function tossLog(name: string, params: Record<string, string | number | boolean>): Promise<void> {
  const { Analytics } = await sdk();
  await Analytics.log({ log_name: name, log_type: 'event', params });
}

/**
 * 토스 알림 동의 창(콘솔 템플릿 코드). 토스 앱 5.255.0 미만이면 'unsupported'.
 * 'agreed' = 새로 동의했거나 이미 동의함, 'rejected' = 거절
 */
export async function tossNotificationAgreement(templateCode: string): Promise<'agreed' | 'rejected' | 'unsupported'> {
  const { Notification } = await sdk();
  if (!Notification.requestAgreement.isSupported()) return 'unsupported';
  return new Promise((resolve) => {
    let cleanup: (() => void) | undefined;
    const done = (v: 'agreed' | 'rejected' | 'unsupported') => {
      cleanup?.();
      resolve(v);
    };
    cleanup = Notification.requestAgreement({
      options: { templateCode },
      onEvent: (r) => done(r.type === 'agreementRejected' ? 'rejected' : 'agreed'),
      onError: () => done('unsupported'),
    });
  });
}
