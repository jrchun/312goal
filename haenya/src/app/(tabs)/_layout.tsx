import { Redirect, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { nextRoute, profileComplete, useSession } from '../../lib/session';
import { useScheme } from '../../lib/useScheme';
import { color } from '../../theme';
import { tabBarColor, tabBarOptions } from '../../lib/tabBar';
import { T } from '../../copy/components';

/**
 * 하단 메뉴: 홈 · 순위 · 그룹 · 마이 (모양은 src/lib/tabBar.ts, 순위 탭은 2026-12-15 — 전체 유저가 기본, 그룹은 선택).
 * 로그인 안 했으면 들어올 수 없다. (내 그룹은 가입 때 저절로 생긴다. 나 혼자면 화면에선 "그룹 없음")
 * 색은 휴대폰의 밝게/어둡게 설정을 따른다 (사용자 요청 2026-11-10: 아래 주소창·시스템 바와 어울리게)
 * 웹은 메뉴 아래 빈 띠(사파리 주소창 뒤)도 같은 색으로 칠해 바가 화면 끝까지 이어져 보이게 한다.
 */
export default function TabsLayout() {
  const s = useSession();
  const dark = useScheme() === 'dark'; // 토스판은 항상 밝게
  const barColor = tabBarColor(dark);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const el = document.documentElement;
    el.style.backgroundColor = barColor;
    document.body.style.backgroundColor = barColor;
    return () => {
      el.style.backgroundColor = '';
      document.body.style.backgroundColor = '';
    };
  }, [barColor]);

  if (s.loading) return <View style={{ flex: 1, backgroundColor: color.cream }} />;
  if (!s.loading && (!s.session || !profileComplete(s) || !s.membership)) {
    return <Redirect href={nextRoute(s) as never} />;
  }
  return (
    <Tabs
      screenOptions={tabBarOptions(dark)}
      // 뒤로 = 방금 있던 탭 (브라우저·토스 뒤로 버튼과 맞춘다. 기본값은 홈으로 가서, 홈에서 한 번 헛도는 뒤로가 생겼다)
      backBehavior="history"
    >
      <Tabs.Screen name="home" options={{ title: T.tabHome }} />
      <Tabs.Screen name="rank" options={{ title: T.tabRank }} />
      <Tabs.Screen name="group" options={{ title: T.tabGroup }} />
      <Tabs.Screen name="my" options={{ title: T.tabMy }} />
    </Tabs>
  );
}
