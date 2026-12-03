import { StyleSheet, Text, View } from 'react-native';
import { color, font } from '../../theme';

/**
 * 토스판 연말 2+1 표시: 검정 딱지 대신 연한 빨강 둥근 알약 + 황금별 + 빨간 글자 (B안 톤, 사용자 요청 2026-12-03).
 * 원래: src/components/BonusStar.tsx
 */
export function BonusStar({ size = 12, label }: { size?: number; label?: string }) {
  return (
    <View style={[styles.box, { paddingHorizontal: Math.round(size * 0.6), paddingVertical: Math.round(size * 0.2), borderRadius: size * 2 }]}>
      <Text style={[styles.star, { fontSize: size, lineHeight: size * 1.25 }]}>★</Text>
      {label ? <Text style={[styles.label, { fontSize: size * 0.95, lineHeight: size * 1.25 }]}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: color.highlight, alignSelf: 'flex-start' },
  star: { color: color.gold },
  label: { ...font.bodyBold, color: color.textRed },
});
