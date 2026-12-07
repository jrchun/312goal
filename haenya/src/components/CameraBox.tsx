import type { Ref } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

export const SHOT_ASPECT = 4 / 5;
export type CameraHandle = { capture: () => boolean; flip: () => void };

/** 앞뒤 바꾸기 아이콘 (앱은 2단계, 지금은 빈 자리) */
export function FlipIcon(_p: { stroke: string }) {
  return null;
}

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
          <Text style={[type.sentence, { color: color.paper }]}>{T.camOff}</Text>
          <Pressable accessibilityRole="button" onPress={onFallback} style={styles.btn}>
            <Text style={styles.btnText}>{T.camFallback}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'center', backgroundColor: color.ink, overflow: 'hidden', borderRadius: radius.card },
  failed: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(4) },
  btn: { minHeight: 44, paddingHorizontal: space(5), justifyContent: 'center', backgroundColor: color.paper, borderRadius: radius.button },
  btnText: { ...font.display, fontSize: 18, color: color.ink },
  chip: { position: 'absolute', top: space(3), right: space(3), minHeight: 36, paddingHorizontal: space(3), justifyContent: 'center', backgroundColor: color.ink, borderRadius: radius.button },
  chipText: { ...font.bodyBold, fontSize: 12, color: color.paper },
});
