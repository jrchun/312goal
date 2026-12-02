/**
 * 지금 빌드가 어느 판인지. 웹(haenya.woongstudio.com)과 토스 미니앱(앱인토스)은 같은 코드에서
 * 빌드만 따로 한다: `npm run build:web`(웹) / `npm run build:ait`(토스, EXPO_PUBLIC_TARGET=toss).
 * 값은 빌드 때 코드에 박힌다(EXPO_PUBLIC_*). 토스판에서만 다른 것은 되도록 src/toss/ 에 같은 경로의 파일로 만든다(metro.config.js가 갈아 끼움).
 * 이 값은 갈아 끼울 수 없는 곳(src/app/ 화면 주소 파일, +html)에서만 쓴다.
 */
export const IS_TOSS = process.env.EXPO_PUBLIC_TARGET === 'toss';

