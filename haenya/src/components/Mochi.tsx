import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { personSpec, type Avatar, type Exercise } from '../lib/mochi';
import { personSvg, type PersonCrop } from '../lib/people';

/** 했나요정 (앱): 도트 캐릭터를 SVG로. 웹은 Mochi.web.tsx(canvas PNG) */
export function Mochi({ avatar, exercise, size, style, crop = 'square' }: { avatar: Avatar; exercise?: Exercise | null; size?: number; style?: StyleProp<ViewStyle>; crop?: PersonCrop; /** 웹 전용(앱은 아직 멈춘 그림) */ motion?: boolean }) {
  const svg = useMemo(() => personSvg(personSpec(avatar, exercise), crop), [avatar.skin, avatar.hair, avatar.hairColor, exercise, crop]);
  const box: ViewStyle = size ? { width: Math.round((size * svg.w) / svg.h), height: size } : { width: '100%', aspectRatio: 1 };
  return (
    <View style={[box, style]}>
      <SvgXml xml={svg.xml} width="100%" height="100%" />
    </View>
  );
}
