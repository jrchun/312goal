import type { Ref } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

export const SHOT_ASPECT = 4 / 5;
export type CameraHandle = { capture: () => boolean };

/** 사이트 안 카메라 (앱): 앱 카메라는 2단계(expo-camera). 지금은 찍은 사진 보기 + 기본 카메라 버튼만. capture()는 늘 false → 기본 카메라 */
export function CameraBox({ width, shotUrl, onFallback, onRetake }: {
  ref?: Ref<CameraHandle>;
  width: number;
  ghostUrl?: string | null;
  shotUrl?: string | null;
  onShot: (file: File) => void;
  onFallback: () => void;
  onRetake: () => void;
}) {
  return (
    <View style={[styles.box, { width, height: width / SHOT_ASPECT }]}>
      {shotUrl ? (
        <>
          <Image source={{ uri: shotUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <Pressable accessibilityRole="button" onPress={onRetake} style={styles.chip}>
            <Text style={styles.chipText}>{T.retake}</Text>
          </Pressable>
        </>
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
  box: { alignSelf: 'center', backgroundColor: color.black, overflow: 'hidden', borderRadius: radius.card },
  failed: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(4) },
  btn: { minHeight: 44, paddingHorizontal: space(5), justifyContent: 'center', backgroundColor: color.cream, borderRadius: radius.button },
  btnText: { ...font.display, fontSize: 18, color: color.black },
  chip: { position: 'absolute', top: space(3), right: space(3), minHeight: 36, paddingHorizontal: space(3), justifyContent: 'center', backgroundColor: color.black, borderRadius: radius.button },
  chipText: { ...font.bodyBold, fontSize: 12, color: color.cream },
});
