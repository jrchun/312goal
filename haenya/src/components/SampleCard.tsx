import { Image, StyleSheet, Text, View } from 'react-native';
import { color, font, radius, space } from '../theme';
import { T } from '../copy/cards';

/**
 * 첫 화면의 샘플 인증 카드: 예시 사진 위에 "했다." · "2/3" 스티커. 무슨 서비스인지 한눈에 보이게 (예전엔 가운데가 비어 있었다).
 * 실제 카드(src/lib/cards.web.ts)와 같은 단색 블록·기울기. 사진은 public/sample-checkin.jpg (0번째 인증과 같은 사진).
 */
export function SampleCard() {
  return (
    <View style={styles.box} accessibilityLabel={T.did} accessible>
      <Image source={{ uri: '/sample-checkin.jpg' }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View style={[styles.sticker, styles.logo]}>
        <Text style={[styles.logoText]}>{T.logo}</Text>
      </View>
      <View style={styles.bottom}>
        <View style={[styles.sticker, styles.did]}>
          <Text style={styles.didText}>{T.did}</Text>
        </View>
        <View style={[styles.sticker, styles.count]}>
          <Text style={styles.countLabel}>{T.countWeek}</Text>
          <Text style={styles.countText}>
            2<Text style={styles.countRest}>/3</Text>
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, minHeight: 180, maxHeight: 360, overflow: 'hidden', borderRadius: radius.card, backgroundColor: color.gray, marginTop: space(5) },
  sticker: { alignSelf: 'flex-start', paddingHorizontal: space(3), paddingVertical: space(1) },
  logo: { position: 'absolute', left: space(3), top: space(3), backgroundColor: color.cream, transform: [{ rotate: '-3deg' }] },
  logoText: { ...font.display, fontSize: 20, color: color.black },
  bottom: { position: 'absolute', left: space(4), bottom: space(4), gap: space(1) },
  did: { backgroundColor: color.red, transform: [{ rotate: '-5deg' }] },
  didText: { ...font.display, fontSize: 64, lineHeight: 70, color: color.black },
  count: { backgroundColor: color.black, marginLeft: space(2), flexDirection: 'row', alignItems: 'center', gap: space(2) },
  countLabel: { ...font.bodyBold, fontSize: 14, color: color.cream },
  countRest: { color: color.gray },
  countText: { ...font.display, fontSize: 32, lineHeight: 38, color: color.cream },
});
