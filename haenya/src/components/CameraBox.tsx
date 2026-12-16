import type { Ref } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

export const SHOT_ASPECT = 4 / 5;
export const SHOT_ASPECT_TALL = 3 / 4;
export type CameraHandle = { capture: () => boolean };

/** 사이트 안 카메라 (앱): 앱 카메라는 2단계(expo-camera). 지금은 찍은 사진 보기 + 기본 카메라 버튼만. capture()는 늘 false → 기본 카메라 */
export function CameraBox({ width, height, shotUrl, onFallback, onRetake, photoHidden, onToggleHidden, locked }: {
  ref?: Ref<CameraHandle>;
  width: number;
  height?: number;
  ghostUrl?: string | null;
  shotUrl?: string | null;
  onShot: (file: File) => void;
  onFallback: () => void;
  onRetake: () => void;
  photoHidden: boolean;
  onToggleHidden: () => void;
  /** 내 사진 나만 보기가 켜져 있으면 숨김 고정 */
  locked?: boolean;
}) {
  return (
    <View style={[styles.box, { width, height: height ?? width / SHOT_ASPECT }]}>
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
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: photoHidden || !!locked, disabled: !!locked }} onPress={locked ? undefined : onToggleHidden} style={styles.hide}>
        <Text style={styles.chipText}>{locked ? T.photoLocked : photoHidden ? T.photoHidden : T.photoShown}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'center', backgroundColor: color.ink, overflow: 'hidden', borderRadius: radius.card },
  failed: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(4) },
  btn: { minHeight: 44, paddingHorizontal: space(5), justifyContent: 'center', backgroundColor: color.paper, borderRadius: radius.button },
  btnText: { ...font.display, fontSize: 18, color: color.ink },
  chip: { position: 'absolute', top: space(3), right: space(3), minHeight: 36, paddingHorizontal: space(3), justifyContent: 'center', backgroundColor: color.ink, borderRadius: radius.button },
  hide: { position: 'absolute', top: space(3), alignSelf: 'center', minHeight: 36, paddingHorizontal: space(3), justifyContent: 'center', backgroundColor: color.ink, borderRadius: radius.button },
  chipText: { ...font.bodyBold, fontSize: 12, color: color.paper },
});
