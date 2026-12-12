import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { addDays, checkDate, weekStart } from '../lib/dates';
import { Mochi } from './Mochi';
import { wallColor, type Avatar, type Exercise } from '../lib/mochi';
import { color, font, home, line, mochi as mochiSize, radius, space, type } from '../theme';

/**
 * 홈 진행 카드 (사용자 결정 2026-12-11 2안, 홈 순위를 빼고 키움): 연회색 둥근 카드.
 *  왼쪽 = 내 벽 색 위 요정 120px(최근 운동으로 움직임), 오른쪽 = 큰 숫자 n/목표 · 작은 줄 · 최근 12주 잔디.
 * (사용자 확정 2026-12-10 A안: 빨강 진행 막대 → 깃허브 잔디처럼. 한 줄 = 요일, 한 칸 = 하루, 오른쪽 끝이 이번 주)
 * 요정은 가장 최근 인증의 운동으로 움직인다(사용자 요청 2026-12-11, 오늘이 아니어도).
 * 잔디 = 올해 횟수가 인정된 날(`my_tab`의 days, 마이 탭 잔디와 같은 목록). 들어오기 전·앞으로 올 날은 빈 흰 칸, 오늘은 테두리.
 */
export function HomeProgress({
  loaded, annual, count, goal, sentence, caption, days, joinedAt, avatar, exercise, away, bubble,
}: {
  loaded: boolean;
  annual: boolean;
  count: number;
  goal: number | string;
  sentence: string;
  caption: string;
  days?: string[];
  joinedAt?: string;
  avatar?: Avatar;
  exercise?: Exercise | null;
  /** 7일 이상 인증이 없으면 엎드려 쉬는 모습 (사용자 요청 2026-12-13) */
  away?: boolean;
  /** 요정 위 말풍선 한 문장 (사용자 결정 2026-12-11 1-A안: 위쪽 빈칸을 채움, 윗선은 큰 숫자와 맞춤) */
  bubble?: string;
}) {
  const today = checkDate();
  const cells = useMemo(() => {
    const done = new Set(days ?? []);
    const year = today.slice(0, 4) + '-01-01';
    const joined = joinedAt ? checkDate(new Date(joinedAt)) : '';
    const first = addDays(weekStart(today), -7 * (home.grassWeeks - 1));
    return Array.from({ length: home.grassWeeks * 7 }, (_, i) => {
      const d = addDays(first, i);
      const state = done.has(d) ? 'done' : d > today || d < year || (joined && d < joined) ? 'blank' : d === today ? 'today' : 'empty';
      return { d, state };
    });
  }, [days, joinedAt, today]);

  return (
    <View style={styles.wrap}>
      {/* 웹판 문장은 큰 숫자 옆 좁은 칸용 줄바꿈이 들어 있다 → 한 줄로 */}
      {sentence ? <Text style={[type.sentence, styles.sentence]}>{sentence.replace(/\s*\n\s*/g, ' ')}</Text> : null}
      <View style={styles.card}>
        {/* 왼쪽 = 내 벽 색 칸에 요정(카드 높이만큼, 발은 바닥에). 오른쪽 = 숫자·작은 줄·잔디를 붙여서 (위아래 빈칸 없게, 2026-12-11) */}
        {avatar ? (
          <View style={styles.left}>
            {bubble ? (
              <View style={styles.bubble}>
                <Text style={styles.bubbleText}>{bubble}</Text>
                <View style={styles.tail} />
              </View>
            ) : null}
            <View style={[styles.wall, { backgroundColor: wallColor(avatar) }]}>
              <Mochi avatar={avatar} exercise={exercise} away={away} size={mochiSize.home} />
            </View>
          </View>
        ) : null}
        <View style={styles.right}>
          <Text style={[type.progress, styles.num]} numberOfLines={1}>
            {loaded ? count : ' '}
            <Text style={{ color: color.gray, ...(annual ? { fontSize: home.progress * 0.55 } : null) }}>/{goal}</Text>
          </Text>
          <Text style={type.caption}>{caption || ' '}</Text>
          <View style={styles.grass} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {cells.map((c) => (
              <View key={c.d} style={[styles.cell, c.state === 'done' ? styles.done : c.state === 'blank' ? styles.blank : c.state === 'today' ? styles.today : styles.empty]} />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const G = home.grassCell + home.grassGap;
const styles = StyleSheet.create({
  wrap: { gap: space(2) },
  sentence: { color: color.black, fontSize: 17 },
  card: { flexDirection: 'row', gap: space(3), backgroundColor: color.surface, borderRadius: radius.card, padding: space(3) },
  // 왼쪽 칸: 위 = 말풍선(큰 숫자 윗선에 맞춤), 아래 = 요정
  left: { width: mochiSize.home, justifyContent: 'space-between', gap: space(2) },
  bubble: { backgroundColor: color.cream, borderRadius: home.bubbleRadius, paddingVertical: space(2), paddingHorizontal: space(1) },
  bubbleText: { ...font.bodyBold, fontSize: home.bubbleText, lineHeight: home.bubbleText * 1.35, color: color.black, textAlign: 'center' },
  // 꼬리: 아래를 가리키는 작은 삼각형 (테두리 삼각형)
  tail: {
    position: 'absolute', bottom: -home.bubbleTail, left: mochiSize.home / 2 - home.bubbleTail, width: 0, height: 0,
    borderLeftWidth: home.bubbleTail, borderRightWidth: home.bubbleTail, borderTopWidth: home.bubbleTail,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: color.cream,
  },
  wall: { borderRadius: radius.card - 6, overflow: 'hidden', justifyContent: 'flex-end' },
  right: { flex: 1, gap: 2, justifyContent: 'flex-end' },
  num: { color: color.black, fontSize: home.progress, lineHeight: home.progress * 1.1 },
  // 위에서 아래로 월~일, 왼쪽에서 오른쪽으로 주 → 세로로 채우는 줄 묶음
  grass: { marginTop: space(2), flexDirection: 'column', flexWrap: 'wrap', height: 7 * G - home.grassGap, width: home.grassWeeks * G - home.grassGap, columnGap: home.grassGap, rowGap: home.grassGap },
  cell: { width: home.grassCell, height: home.grassCell, borderRadius: 3 },
  done: { backgroundColor: color.red },
  empty: { backgroundColor: color.line },
  blank: { backgroundColor: color.cream },
  today: { backgroundColor: color.cream, borderWidth: line.check, borderColor: color.black },
});
