/**
 * 지금 빌드가 어느 판인지. 웹(haenya.woongstudio.com)과 토스 미니앱(앱인토스)은 같은 코드에서
 * 빌드만 따로 한다: `npm run build:web`(웹) / `npm run build:ait`(토스, EXPO_PUBLIC_TARGET=toss).
 * 값은 빌드 때 코드에 박힌다(EXPO_PUBLIC_*). 토스판에서만 필요한 코드는 이 값으로 가른다.
 */
export const IS_TOSS = process.env.EXPO_PUBLIC_TARGET === 'toss';

/** 토스판에서 우리 서버(/api/*)·그림 주소를 부를 때 쓰는 주소. 토스판은 화면이 토스 쪽 주소에서 열려서 상대 주소가 안 된다 */
export const WEB_ORIGIN = (process.env.EXPO_PUBLIC_SITE_URL || 'https://haenya.woongstudio.com').replace(/\/+$/, '');
