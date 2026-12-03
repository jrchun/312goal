import type { BottomTabNavigationOptions } from 'expo-router/tabs';
import { color, font, layout } from '../../theme';

/**
 * 토스판 하단 메뉴: 화면 아래에 떠 있는 둥근 메뉴 (앱인토스 규칙: 탭을 쓰면 떠 있는 탭 2~5개).
 * 항상 밝게. 원래: src/lib/tabBar.ts
 */
export function tabBarColor(_dark: boolean): string {
  return color.cream;
}

export function tabBarOptions(_dark: boolean): BottomTabNavigationOptions {
  return {
    headerShown: false,
    tabBarIconStyle: { display: 'none' },
    tabBarStyle: {
      backgroundColor: color.cream,
      marginHorizontal: 16,
      width: layout.maxWidth - 32,
      maxWidth: '92%',
      alignSelf: 'center',
      marginBottom: 8,
      height: 56,
      borderRadius: 28,
      borderTopWidth: 0,
      elevation: 8,
      shadowColor: '#000',
      shadowOpacity: 0.1,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 4 },
      paddingBottom: 0,
    },
    tabBarItemStyle: { borderRadius: 28 },
    tabBarActiveTintColor: color.black,
    tabBarInactiveTintColor: color.bodyGray, // 연한 회색은 잘 안 보였다
    tabBarLabelStyle: { ...font.bodyBold, fontSize: 14 },
    tabBarLabelPosition: 'beside-icon',
  };
}
