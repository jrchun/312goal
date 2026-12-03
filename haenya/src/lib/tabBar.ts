import type { BottomTabNavigationOptions } from 'expo-router/tabs';
import { color, font, layout } from '../theme';

/**
 * 하단 메뉴(홈 · 그룹 · 마이) 모양. 아이콘 없이 글자만.
 * 밝게: 크림 바(위 선 없음), 지금 탭은 검정 블록  /  어둡게: 검정 바 + 크림 글자
 * 토스판은 src/toss/lib/tabBar.ts (떠 있는 둥근 메뉴, 앱인토스 규칙)로 갈아 끼운다.
 */
export function tabBarColor(dark: boolean): string {
  return dark ? color.black : color.cream;
}

export function tabBarOptions(dark: boolean): BottomTabNavigationOptions {
  return {
    headerShown: false,
    tabBarIconStyle: { display: 'none' },
    tabBarStyle: {
      backgroundColor: tabBarColor(dark),
      borderTopWidth: 0, // 화면과 메뉴 사이 선 없음 (사용자 요청 2026-11-10)
      elevation: 0,
      shadowOpacity: 0,
      // 컴퓨터 화면에서 메뉴만 1280px로 늘어나지 않게 내용과 같은 390px 가운데 (바깥 띠는 html 배경이 같은 색)
      width: '100%',
      maxWidth: layout.maxWidth,
      alignSelf: 'center',
    },
    // 밝게일 때 지금 탭은 검정 블록 + 크림 글자 (회색 글자와 확실히 구분)
    tabBarActiveBackgroundColor: dark ? undefined : color.black,
    tabBarActiveTintColor: color.cream,
    tabBarInactiveTintColor: dark ? color.gray : color.bodyGray,
    tabBarLabelStyle: { ...font.bodyBold, fontSize: 13 },
    tabBarLabelPosition: 'beside-icon',
  };
}
