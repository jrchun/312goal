import { StyleSheet, Text, View } from 'react-native';
import { color, font } from '../theme';

/** 연말 2+1 보너스 표시: 검정 블록 위 황금별. label을 주면 별 옆에 크림 글자 */
export function BonusStar({ size = 12, label }: { size?: number; label?: string }) {
  return (
    <View style={[styles.box, { paddingHorizontal: Math.round(size * 0.35) }]}>
      <Text style={[styles.star, { fontSize: size, lineHeight: size * 1.25 }]}>★</Text>
      {label ? <Text style={[styles.label, { fontSize: size * 0.9, lineHeight: size * 1.25 }]}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: color.black, alignSelf: 'flex-start' },
  star: { color: color.gold },
  label: { ...font.bodyBold, color: color.cream },
});
