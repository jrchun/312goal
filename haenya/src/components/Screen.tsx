import { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { color, layout, space } from '../theme';

/**
 * 모든 화면의 바탕: 크림 배경, 390px 폭 가운데 정렬, 좌우 여백 20px.
 * footer: 화면 맨 아래에 붙어 있는 칸(주 버튼). 내용이 길어 스크롤해도 늘 보인다 (2026-12-03, 초대·인증 완료 화면)
 */
export function Screen({ children, scroll = true, footer, wide }: { children: ReactNode; scroll?: boolean; footer?: ReactNode; /** 390 대신 layout.wideMaxWidth까지 넓게 */ wide?: boolean }) {
  const body = <View style={[styles.column, wide && styles.wide]}>{children}</View>;
  return (
    <SafeAreaView style={styles.root} edges={footer ? ['top', 'bottom'] : ['top']}>
      {scroll ? <ScrollView style={styles.fill} contentContainerStyle={styles.scroll}>{body}</ScrollView> : body}
      {footer ? <View style={[styles.column, styles.footer]}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.cream },
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.gutter,
  },
  wide: { maxWidth: layout.wideMaxWidth },
  footer: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', gap: space(2), paddingTop: space(3), paddingBottom: space(4), backgroundColor: color.cream },
});
