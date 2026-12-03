import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { mochiSvg, type Avatar, type Exercise } from '../lib/mochi';

/** 모찌 캐릭터 (앱). 웹은 Mochi.web.tsx(<img>로 그려 가볍게) */
export function Mochi({ avatar, exercise, size, style }: { avatar: Avatar; exercise?: Exercise | null; size?: number; style?: StyleProp<ViewStyle> }) {
  const xml = useMemo(() => mochiSvg(avatar, exercise), [avatar.b1, avatar.b2, avatar.grad, avatar.band, exercise]);
  return (
    <View style={[size ? { width: size, height: size } : { width: '100%', aspectRatio: 1 }, style]}>
      <SvgXml xml={xml} width="100%" height="100%" />
    </View>
  );
}
