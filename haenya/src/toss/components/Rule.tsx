import { View } from 'react-native';
import { color, layout, line, space } from '../../theme';

/**
 * 토스판 구분: section = 화면 폭 전체 연회색 띠(TDS 구획 나눔), row = 가는 선.
 * 원래: src/components/Rule.tsx (검정 선)
 */
export function Rule({ weight = 'section' }: { weight?: keyof typeof line }) {
  if (weight === 'row') return <View style={{ height: line.row, backgroundColor: color.line }} />;
  return <View style={{ height: space(2), backgroundColor: color.surface, marginHorizontal: -layout.gutter, marginVertical: space(2) + 2 }} />;
}
