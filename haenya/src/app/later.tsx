import { Redirect } from 'expo-router';

/**
 * 예전 [아직. 이따 할 거다] 주소 (2026-12-19 낮에만 있었다). 사용자 결정 2026-12-19 저녁: 처음엔 이름을 받지 않는다 → 첫 화면으로.
 */
export default function Later() {
  return <Redirect href="/" />;
}
