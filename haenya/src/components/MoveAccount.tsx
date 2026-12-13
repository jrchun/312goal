/**
 * 웹 /move: 예전엔 웹 계정을 토스로 옮기는 코드를 만들었다(2026-12-06~12-13).
 * 2026-12-13 사용자 결정(웹이 기준, 웹 → 토스 옮기기 안내 없앰)으로 웹에서는 첫 화면으로 보낸다.
 * 토스판은 src/toss/components/MoveAccount.tsx(옛 코드 받기)로 갈아 끼운다.
 */
import { Redirect } from 'expo-router';

export function MoveAccount() {
  return <Redirect href="/" />;
}
