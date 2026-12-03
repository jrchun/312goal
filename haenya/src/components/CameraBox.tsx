import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

export const SHOT_ASPECT = 4 / 5;

/** 사이트 안 카메라 (앱): 앱 카메라는 2단계(expo-camera). 지금은 찍은 사진 보기 + 기본 카메라 버튼만 */
export function CameraBox({ shotUrl, onFallback }: { ghostUrl?: string | null; shotUrl?: string | null; onShot: (file: File) => void; onFallback: () => void }) {
  return (
    <View style={styles.box}>
      {shotUrl ? (
        <Image source={{ uri: shotUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <View style={styles.failed}>
          <Text style={[type.sentence, { color: color.cream }]}>{T.camOff}</Text>
          <Pressable accessibilityRole="button" onPress={onFallback} style={styles.btn}>
            <Text style={styles.btnText}>{T.camFallback}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: SHOT_ASPECT, backgroundColor: color.black, overflow: 'hidden', borderRadius: radius.card },
  failed: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(4) },
  btn: { minHeight: 44, paddingHorizontal: space(5), justifyContent: 'center', backgroundColor: color.cream, borderRadius: radius.button },
  btnText: { ...font.display, fontSize: 18, color: color.black },
});
