import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BonusStar } from './BonusStar';
import { LazyImage } from './LazyImage';
import { thumbOf } from '../lib/photos';
import type { MyCheckinRow } from '../lib/types';
import { color, font, radius } from '../theme';
import { T } from '../copy/my';

/**
 * 마이 탭 내 사진 모아보기 (사용자 결정 2026-12-15 A안: 3칸 격자, 최신순).
 * 예전 "내 잔디"(도장 달력)는 홈 잔디와 겹쳐서 뺐다. 칸 = 작은 사진 + 아래 날짜, 그룹에 안 보이는 사진은 "나만".
 * 사진은 화면 가까이 올 때만 받는다(LazyImage) → 많아도 가볍다.
 */
export function MyPhotos({ photos, urls, onPress }: {
  photos: MyCheckinRow[];
  urls: Record<string, string>;
  onPress: (checkinId: string) => void;
}) {
  if (!photos.length) return <Text style={styles.empty}>{T.noPhotos}</Text>;
  return (
    <View style={styles.grid}>
      {photos.map((p) => (
        <Pressable
          key={p.id}
          accessibilityRole="imagebutton"
          accessibilityLabel={T.dayLabel(p.check_date)}
          onPress={() => onPress(p.id)}
          style={styles.cell}
        >
          <View style={styles.box}>
            <LazyImage key={p.photo_path} src={urls[thumbOf(p.photo_path)]} fallback={urls[p.photo_path]} />
            <View pointerEvents="none" style={styles.shade}>
              <Text style={styles.date}>{`${Number(p.check_date.slice(5, 7))}.${Number(p.check_date.slice(8))}`}</Text>
            </View>
            {p.shown === false ? <View pointerEvents="none" style={styles.me}><Text style={styles.meText}>{T.onlyMe}</Text></View> : null}
            {p.bonus ? <View pointerEvents="none" style={styles.star}><BonusStar size={12} /></View> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const GAP = 3;

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -GAP / 2 },
  cell: { width: '33.333%', padding: GAP / 2 },
  box: { width: '100%', aspectRatio: 1, borderRadius: radius.cell, overflow: 'hidden', backgroundColor: color.gray },
  // 날짜가 어떤 사진 위에서도 읽히게 아래만 살짝 어둡게 (사진 위라 고정색)
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, paddingBottom: 4, paddingHorizontal: 6, backgroundColor: color.photoShade },
  date: { ...font.bodyBold, fontSize: 11, lineHeight: 13, color: color.paper },
  me: { position: 'absolute', right: 4, top: 4, backgroundColor: color.ink, opacity: 0.8, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 },
  meText: { ...font.bodyBold, fontSize: 10, color: color.paper },
  star: { position: 'absolute', left: 4, top: 4 },
  empty: { ...font.body, fontSize: 13, color: color.bodyGray, paddingVertical: 8 },
});
