import { StyleSheet, Text, View } from 'react-native';
import { FULL_SEASON_GOAL } from '../lib/dates';
import { color, font, goalGrid, radius, space, type } from '../theme';
import { GOAL as T } from '../copy/start';

/** 주 3번 × 50주 = 150번 (1년 52주, 두 주는 쉬어도 된다) */
export const WEEKLY = 3;
const WEEKS = FULL_SEASON_GOAL / WEEKLY;

/**
 * "3번 × 50주 = 150번" + 한 칸이 한 주인 50칸 (사용자 결정 2026-12-17 3-B안).
 * 웹 첫 화면(Landing, 2026-12-17 "랜딩이 2개면 이탈만 높인다"로 합침)과 초대받은 사람의 목표 설명(/goal)이 같이 쓴다.
 */
export function GoalGrid({ style }: { style?: object }) {
  return (
    <View style={[styles.box, style]}>
      <View style={styles.eq}>
        <Text style={styles.eqBig}>{T.times(WEEKLY)}</Text>
        <Text style={type.caption}>×</Text>
        <Text style={styles.eqBig}>{T.weeks(WEEKS)}</Text>
        <Text style={type.caption}>=</Text>
        <Text style={styles.eqBig}>{T.times(FULL_SEASON_GOAL)}</Text>
      </View>
      <View style={styles.grid} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: WEEKS / goalGrid.cols }, (_, r) => (
          <View key={r} style={styles.row}>
            {Array.from({ length: goalGrid.cols }, (__, c) => (
              <View key={c} style={styles.week}>
                {Array.from({ length: WEEKLY }, (___, j) => <View key={j} style={styles.dot} />)}
              </View>
            ))}
          </View>
        ))}
      </View>
      <Text style={[type.caption, styles.center]}>{T.note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: color.surface, borderRadius: radius.card, padding: space(4), gap: space(3) },
  eq: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: space(2) },
  eqBig: { ...font.display, fontSize: 28, lineHeight: 34, color: color.black },
  grid: { gap: goalGrid.gap },
  row: { flexDirection: 'row', gap: goalGrid.gap },
  week: {
    flex: 1, height: goalGrid.cellH, flexDirection: 'row', gap: 1,
    padding: goalGrid.pad, borderRadius: radius.check / 2, backgroundColor: color.cream,
  },
  dot: { flex: 1, borderRadius: 1, backgroundColor: color.checkLine },
  center: { textAlign: 'center' },
});
