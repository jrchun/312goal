import { StyleSheet, Text, View } from 'react-native';
import { color, font, mochi as mochiSize, radius, space, type } from '../theme';
import { Button } from './Button';
import { Mochi } from './Mochi';
import type { Avatar, Exercise } from '../lib/mochi';
import { T } from '../copy/components';

/** 무소식으로 보는 기준 (일) */
export const SILENT_DAYS = 3;

/**
 * 토스판 순위 줄 (TDS ListRow 모양): 이름 동그라미 + 이름 + 오른쪽 숫자.
 * mochi가 있으면 이름 동그라미 대신 그 사람 요정(이번 주 마지막 운동 모습, 사용자 결정 2026-12-11).
 * 나 = 연한 빨강 바탕, 무소식 3일 이상 = 빨간 취소선 + "N일째" + 찌르기. 원래: src/components/RankRow.tsx
 */
export function RankRow({
  name, value, isMe, daysSilent, onPoke, poked, compact, rank, sub, mochi,
}: {
  name: string;
  value: string;
  rank?: number;
  sub?: string;
  isMe?: boolean;
  daysSilent?: number;
  onPoke?: () => void;
  poked?: boolean;
  compact?: boolean;
  mochi?: { avatar: Avatar; exercise?: Exercise | null; away?: boolean };
}) {
  const silent = !isMe && (daysSilent ?? 0) >= SILENT_DAYS;
  const av = compact ? 26 : 40;
  return (
    <View style={[styles.row, compact && styles.rowCompact, isMe && styles.me]}>
      {rank !== undefined ? (
        <Text numberOfLines={1} style={[styles.rank, rank === 1 && { color: color.red }]}>{rank}</Text>
      ) : null}
      {mochi ? (
        <Mochi avatar={mochi.avatar} exercise={mochi.exercise} away={mochi.away} size={mochiSize.rank} />
      ) : (
        <View style={[styles.avatar, { width: av, height: av, borderRadius: av / 2 }, isMe && styles.avatarMe]}>
          <Text style={[styles.avatarText, isMe && { color: color.textRed }, compact && { fontSize: 12 }]} numberOfLines={1}>
            {[...name].slice(0, 2).join('')}
          </Text>
        </View>
      )}
      <View style={styles.mid}>
        <Text numberOfLines={1} style={[styles.name, silent && styles.strike]}>{name}</Text>
        {silent ? <Text style={styles.silent}>{T.silent(daysSilent ?? 0)}</Text> : null}
      </View>
      {silent && onPoke ? (
        <Button variant="poke" label={poked ? T.poked : T.poke} onPress={onPoke} disabled={poked} />
      ) : (
        <View style={styles.right}>
          <Text style={styles.value}>{value}</Text>
          {sub ? <Text style={[type.caption, styles.sub]}>{sub}</Text> : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // 모든 줄에 같은 안쪽 여백 → "나" 줄 바탕이 다른 줄과 같은 끝선 안에 들어온다
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 60, paddingVertical: space(2), paddingHorizontal: space(3) },
  rowCompact: { minHeight: 36, paddingVertical: 2 }, // 홈 소식 2줄까지 한 화면에 (2026-12-04)
  // 바탕이 좌우 여백 밖으로 나가지 않게 (다른 줄과 끝선 맞춤). 안쪽 여백만 준다
  me: { backgroundColor: color.highlight, borderRadius: radius.button - 2 },
  rank: { ...font.bodyBold, fontSize: 17, width: 22, color: color.black },
  avatar: { backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  avatarMe: { backgroundColor: color.avatarMe },
  avatarText: { ...font.bodyBold, fontSize: 14, color: color.bodyGray },
  mid: { flex: 1, gap: 2 },
  name: { ...font.bodySemi, fontSize: 17, color: color.black },
  strike: { textDecorationLine: 'line-through', textDecorationColor: color.red, color: color.bodyGray },
  silent: { ...font.bodySemi, fontSize: 13, color: color.textRed },
  right: { flexDirection: 'row', alignItems: 'baseline', gap: space(3) },
  value: { ...font.bodyBold, fontSize: 17, color: color.black },
  sub: { minWidth: 56, textAlign: 'right' },
});
