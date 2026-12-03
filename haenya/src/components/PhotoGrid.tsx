import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BonusStar } from './BonusStar';
import { LazyImage } from './LazyImage';
import { Mochi } from './Mochi';
import type { Avatar, Exercise } from '../lib/mochi';
import { color, font, radius, space } from '../theme';
import { T } from '../copy/components';

export type GridItem = {
  id: string; url?: string; thumb?: string; label?: string; isMe?: boolean; unverified?: boolean; bonus?: boolean;
  /** 모찌 캐릭터. 사진이 없으면(남이 숨긴 사진) 칸 전체에, 사진이 있으면 오른쪽 아래 작게 */
  mochi?: Avatar; exercise?: Exercise | null;
  /** 내 인증인데 사진을 숨겼다 → 남이 보는 대로 모찌를 보여 주고 "사진 나만" 표시 */
  photoHidden?: boolean;
};

/** 정사각 사진 격자. 이름표는 왼쪽 아래 검정 스티커(나는 빨강), 날짜 미확인은 오른쪽 위, 연말 2+1 보너스는 왼쪽 위 황금별 */
export function PhotoGrid({ items, cols, onPress }: { items: GridItem[]; cols: number; onPress?: (id: string) => void }) {
  const gap = 4;
  return (
    <View style={[styles.wrap, { gap }]}>
      {items.map((it) => (
        <Pressable
          key={it.id}
          onPress={() => onPress?.(it.id)}
          style={{ overflow: 'hidden', borderRadius: radius.photo, width: `${(100 - ((cols - 1) * gap * 100) / 350) / cols}%`, aspectRatio: 1, backgroundColor: color.gray }}
        >
          {it.mochi && (it.photoHidden || (!it.url && !it.thumb)) ? (
            <View style={styles.mochiCell}><Mochi avatar={it.mochi} exercise={it.exercise} /></View>
          ) : (
            <>
              <LazyImage key={it.thumb ?? it.url} src={it.thumb} fallback={it.url} />
              {it.mochi ? <View style={styles.mochiBadge}><Mochi avatar={it.mochi} exercise={it.exercise} /></View> : null}
            </>
          )}
          {it.label ? (
            <View style={[styles.tag, { backgroundColor: it.isMe ? color.meTag : color.black }]}>
              <Text style={[styles.tagText, { color: it.isMe && color.meTag === color.red ? color.black : color.cream }]} numberOfLines={1}>{it.label}</Text>
            </View>
          ) : null}
          {it.bonus ? <View style={styles.bonus}><BonusStar size={13} /></View> : null}
          {it.photoHidden ? (
            <View style={styles.unverified}><Text style={styles.hiddenText}>{T.photoOnlyMe}</Text></View>
          ) : it.unverified ? (
            <View style={styles.unverified}><Text style={styles.unverifiedText}>{T.unverifiedShort}</Text></View>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  tag: { position: 'absolute', left: space(1), bottom: space(1), borderRadius: radius.check, paddingHorizontal: space(1) + 2, paddingVertical: 1, maxWidth: '90%' },
  tagText: { ...font.bodyBold, fontSize: 11 },
  bonus: { position: 'absolute', left: space(1), top: space(1) },
  unverified: { position: 'absolute', right: space(1), top: space(1), backgroundColor: color.cream, paddingHorizontal: 4 },
  unverifiedText: { ...font.bodyBold, fontSize: 10, color: color.textRed },
  hiddenText: { ...font.bodyBold, fontSize: 10, color: color.black },
  mochiCell: { flex: 1, backgroundColor: color.mochiBg, alignItems: 'center', justifyContent: 'center', padding: '6%' },
  mochiBadge: { position: 'absolute', right: 2, bottom: 2, width: '36%', aspectRatio: 1 },
});
