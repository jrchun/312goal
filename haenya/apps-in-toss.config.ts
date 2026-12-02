/**
 * 토스 미니앱(앱인토스) 빌드 설정. `npm run build:ait` → dist-toss/ 를 묶어 haenya.ait 를 만든다.
 * appName은 앱인토스 콘솔에 등록한 앱 이름과 같아야 올릴 수 있다(다르면 여기와 src/lib/toss.ts의 TOSS_APP_NAME,
 * functions/api/toss-login.ts의 APP_NAME을 같이 고친다).
 */
import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'haenya',
  // 인증샷: 카메라·앨범
  permissions: [
    { name: 'camera', access: 'access' },
    { name: 'photos', access: 'read' },
  ],
  // 토스 내비게이션 바(필수). 처음 화면에서 뒤로 = 미니앱 닫기. 라이트 모드만.
  navigationBar: { withBackButton: true, withHomeButton: true, theme: 'light' },
  webView: {
    allowsInlineMediaPlayback: true, // 내 영상(/clip) 화면 안에서 재생
    bounces: false,
    overScrollMode: 'never',
    allowsBackForwardNavigationGestures: false,
  },
  webBundleDir: 'dist-toss',
});
