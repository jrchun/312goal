/**
 * 토스판 설정값 한곳. appName은 앱인토스 콘솔 이름과 같아야 한다
 * (apps-in-toss.config.ts, functions/api/toss-login.ts 의 APP_NAME 도 같이).
 */
export const TOSS_APP_NAME = 'haenya';

/** 우리 서버(/api/*)·그림 주소. 토스판 화면은 토스 쪽 주소(<appName>.apps.tossmini.com)에서 열려 상대 주소가 안 된다 */
export const API_ORIGIN = (process.env.EXPO_PUBLIC_SITE_URL || 'https://haenya.woongstudio.com').replace(/\/+$/, '');

/**
 * 앱인토스 콘솔 "찌르기 알림" 템플릿 코드(검수 통과 뒤 넣는다). functions/api/nudge-push.ts 의 같은 이름 값과 같게.
 * 비어 있으면 알림 동의 창·설정 칸이 안 보이고 서버도 안 보낸다.
 */
export const TOSS_NUDGE_TEMPLATE = 'haenya-nudge';
