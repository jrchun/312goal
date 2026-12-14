import { StyleSheet, Text, View } from 'react-native';
import { breakAnywhere } from '../lib/fit';
import { color, space, type } from '../theme';

/** 화면 공통 상단 한 줄: 왼쪽 그룹명, 오른쪽 주차 */
export function TopBar({ left, right }: { left: string; right?: string }) {
  return (
    <View style={styles.row}>
      <Text style={[type.caption, styles.text, styles.left]}>{left}</Text>
      {right ? <Text style={[type.caption, styles.text, styles.right]}>{right}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space(3), paddingTop: space(4), paddingBottom: space(2) },
  text: { color: color.black },
  // 긴 그룹 이름(최대 20자)은 왼쪽만 줄을 바꾸고 오른쪽 주차는 그대로 (2026-12-15)
  left: { flexShrink: 1, ...breakAnywhere },
  right: { flexShrink: 0 },
});
