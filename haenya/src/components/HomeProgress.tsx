import { StyleSheet, Text, View } from 'react-native';
import { color, home, space, type } from '../theme';

/**
 * 홈의 진행 숫자 묶음: 큰 숫자 n/목표 + 옆 문장 + 아래 작은 줄.
 * 토스판은 src/toss/components/HomeProgress.tsx (둥근 카드 + 진행 막대)로 갈아 끼운다.
 */
export function HomeProgress({
  loaded, annual, count, goal, sentence, caption,
}: {
  /** 순위를 아직 못 받았으면 숫자 자리를 비운다 */
  loaded: boolean;
  /** 연간 목표만인 그룹: 숫자가 세 자리라 문장을 아래로 (한 줄에 다 안 들어감) */
  annual: boolean;
  count: number;
  goal: number | string;
  sentence: string;
  caption: string;
}) {
  return (
    <>
      <View style={[styles.progressRow, annual && styles.progressCol]}>
        <Text style={[type.progress, styles.progress, { color: color.black }]}>
          {loaded ? count : ' '}
          <Text style={{ color: color.gray, ...(annual ? { fontSize: 46 } : null) }}>/{goal}</Text>
        </Text>
        <Text style={[type.sentence, styles.sentence]}>{sentence}</Text>
      </View>
      <Text style={type.caption}>{caption || ' '}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  progress: { fontSize: home.progress, lineHeight: home.progress },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: space(4), paddingTop: space(2) },
  progressCol: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  sentence: { color: color.black, flexShrink: 1 },
});
