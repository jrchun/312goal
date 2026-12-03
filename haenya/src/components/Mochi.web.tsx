import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { mochiSvg, type Avatar, type Exercise } from '../lib/mochi';

/** 모찌 캐릭터 (웹): SVG를 그림 주소(data:)로 바꿔 <img>로. 격자에 여러 개 있어도 가볍고 색이 섞이지 않는다 */
export function Mochi({ avatar, exercise, size, style }: { avatar: Avatar; exercise?: Exercise | null; size?: number; style?: StyleProp<ViewStyle> }) {
  const src = useMemo(
    () => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mochiSvg(avatar, exercise)),
    [avatar.b1, avatar.b2, avatar.grad, avatar.band, exercise],
  );
  return (
    <View style={[size ? { width: size, height: size } : { width: '100%', aspectRatio: 1 }, style]}>
      <img src={src} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none' }} />
    </View>
  );
}
