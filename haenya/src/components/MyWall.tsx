import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BonusStar } from './BonusStar';
import { LazyImage } from './LazyImage';
import { checkDate, weekStart } from '../lib/dates';
import { thumbOf } from '../lib/photos';
import type { CheckinRow, MyWeek } from '../lib/types';
import { color, font, line, space } from '../theme';
import { T } from '../copy/my';

/**
 * 내 잔디 (사진 벽 + 도장, 사용자 확정 2026-12-03).
 * 한 줄 = 한 주(월~일), 이번 주가 맨 위. 칸 = 그날 인증샷, 사진을 지운 날은 빨간 도장 "했".
 * 오른쪽 끝 = 그 주 횟수(목표를 채운 주는 검정 블록). 들어온 주부터 보여준다.
 */
export function MyWall({
  weeks,
  days,
  photos,
  urls,
  joinedAt,
  weeklyGoal,
  onPress,
}: {
  weeks: MyWeek[];
  days: string[];
  photos: CheckinRow[];
  urls: Record<string, string>;
  joinedAt?: string;
  weeklyGoal: number | null;
  onPress: (checkinId: string) => void;
}) {
  const today = checkDate();
  const joinedDay = joinedAt ? checkDate(new Date(joinedAt)) : '';

  // 날짜마다 대표 사진(인정된 것 먼저, 없으면 가장 최근)과 그날 사진 수
  const byDay = useMemo(() => {
    const m = new Map<string, { photo: CheckinRow; n: number }>();
    for (const p of photos) {
      const cur = m.get(p.check_date);
      if (!cur) m.set(p.check_date, { photo: p, n: 1 });
      else m.set(p.check_date, { photo: !cur.photo.counted && p.counted ? p : cur.photo, n: cur.n + 1 });
    }
    return m;
  }, [photos]);
  const counted = useMemo(() => new Set(days), [days]);

  const rows = useMemo(() => {
    const joinedWeek = joinedDay ? weekStart(joinedDay) : '';
    return weeks.filter((w) => w.week >= joinedWeek).reverse();
  }, [weeks, joinedDay]);

  if (!rows.length) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {T.weekdays.map((d) => (
          <Text key={d} style={styles.head}>{d}</Text>
        ))}
        <View style={styles.side} />
      </View>
      {rows.map((w) => (
        <View key={w.week} style={styles.row}>
          {Array.from({ length: 7 }, (_, i) => {
            const d = addDays(w.week, i);
            return <View key={d} style={styles.slot}>{cell(d)}</View>;
          })}
          <View style={styles.side}>
            <Text
              style={[
                styles.count,
                w.achieved && styles.countDone,
                !w.achieved && !w.is_current && { color: color.bodyGray },
              ]}
            >
              {T.weekCount(w.cnt, weeklyGoal)}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );

  // 컴포넌트가 아니라 그냥 함수: 다시 그릴 때 칸(사진)이 새로 만들어지지 않게
  function cell(day: string) {
    if (day > today || (joinedDay && day < joinedDay)) return <View style={styles.cellBox} />;
    const hit = byDay.get(day);
    if (hit) {
      const p = hit.photo;
      return (
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={T.dayLabel(day)}
          onPress={() => onPress(p.id)}
          style={[styles.cellBox, styles.photo]}
        >
          <LazyImage key={p.photo_path} src={urls[thumbOf(p.photo_path)]} fallback={urls[p.photo_path]} />
          {p.bonus ? <View style={styles.star}><BonusStar size={9} /></View> : null}
          {hit.n > 1 ? <View style={styles.more}><Text style={styles.moreText}>{hit.n}</Text></View> : null}
        </Pressable>
      );
    }
    if (counted.has(day)) {
      return (
        <View style={[styles.cellBox, styles.center]} accessibilityLabel={T.dayLabel(day)}>
          <View style={styles.stamp}><Text style={[styles.stampText, T.stamp.length > 1 && { fontSize: 11 }]}>{T.stamp}</Text></View>
        </View>
      );
    }
    if (day === today) {
      return (
        <View style={[styles.cellBox, styles.center, styles.today]}>
          <Text style={styles.todayText}>{T.today}</Text>
        </View>
      );
    }
    return (
      <View style={[styles.cellBox, styles.empty]}>
        <Text style={styles.date}>{Number(day.slice(8))}</Text>
      </View>
    );
  }
}

/** 'YYYY-MM-DD' + n일 (시간대 영향 없이) */
function addDays(d: string, n: number): string {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, dd + n)).toISOString().slice(0, 10);
}

const styles = StyleSheet.create({
  wrap: { gap: 3 },
  row: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  slot: { flex: 1 },
  cellBox: { width: '100%', aspectRatio: 1, overflow: 'hidden' },
  head: { flex: 1, textAlign: 'center', ...font.bodyBold, fontSize: 11, color: color.bodyGray },
  side: { width: 40, alignItems: 'flex-end' },
  photo: { backgroundColor: color.gray },
  center: { alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: color.surface, borderWidth: line.cell, borderColor: color.gray, padding: 3 },
  date: { ...font.bodySemi, fontSize: 10, color: color.bodyGray },
  today: { borderWidth: 2, borderColor: color.red },
  todayText: { ...font.bodyBold, fontSize: 10, color: color.textRed },
  // 도장: 빨간 동그라미 + "했" (이름 동그라미처럼 "모서리 0"의 예외)
  stamp: {
    width: '84%',
    height: '84%',
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: color.red,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  stampText: { ...font.display, fontSize: 15, lineHeight: 18, color: color.textRed },
  star: { position: 'absolute', left: 2, top: 2 },
  more: { position: 'absolute', right: 0, bottom: 0, backgroundColor: color.black, paddingHorizontal: 3 },
  moreText: { ...font.bodyBold, fontSize: 9, color: color.cream },
  count: { ...font.display, fontSize: 13, lineHeight: 18, color: color.black, paddingHorizontal: 4 },
  countDone: { backgroundColor: color.black, color: color.cream },
});
