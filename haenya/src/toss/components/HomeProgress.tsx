import { StyleSheet, Text, View } from 'react-native';
import { color, home, radius, space, type } from '../../theme';

/**
 * 토스판 홈 진행 카드: 연회색 둥근 카드 + 큰 숫자 n/목표 + 빨강 진행 막대 + 작은 줄.
 * 원래: src/components/HomeProgress.tsx
 */
export function HomeProgress({
  loaded, annual, count, goal, sentence, caption,
}: {
  loaded: boolean;
  annual: boolean;
  count: number;
  goal: number | string;
  sentence: string;
  caption: string;
}) {
  const g = typeof goal === 'number' ? goal : Number(goal) || 0;
  const pct = loaded && g > 0 ? Math.min(1, count / g) : 0;
  return (
    <View style={styles.wrap}>
      {/* 웹판 문장은 큰 숫자 옆 좁은 칸용 줄바꿈이 들어 있다 → 한 줄로 */}
      {sentence ? <Text style={[type.sentence, styles.sentence]}>{sentence.replace(/\s*\n\s*/g, ' ')}</Text> : null}
      <View style={styles.card}>
        <Text style={[type.progress, styles.num]}>
          {loaded ? count : ' '}
          <Text style={{ color: color.gray, ...(annual ? { fontSize: home.progress * 0.6 } : null) }}>/{goal}</Text>
        </Text>
        <View style={styles.bar}>
          <View style={[styles.fill, { width: `${pct * 100}%` }]} />
        </View>
        <Text style={type.caption}>{caption || ' '}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space(3) },
  sentence: { color: color.black, fontSize: 17 },
  card: { backgroundColor: color.surface, borderRadius: radius.card, paddingHorizontal: space(4), paddingVertical: space(3), gap: space(2) },
  num: { color: color.black, fontSize: home.progress, lineHeight: home.progress * 1.1 },
  bar: { height: 8, borderRadius: 4, backgroundColor: color.line, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: color.red },
});
