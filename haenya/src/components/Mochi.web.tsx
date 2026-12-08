import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { personSpec, type Avatar, type Exercise } from '../lib/mochi';
import { cropSize, personImage, type PersonCrop } from '../lib/people';
import { useHydrated } from '../lib/useHydrated';

/**
 * 했나요정 (웹): 도트 캐릭터를 canvas로 그린 PNG를 <img>로. 같은 설정은 한 번만 그린다(lib/people 캐시).
 * - size = 높이. 잘라 쓰는 칸 높이(square·row 120, stand 106)의 정수배면 그 배율 그대로(도트 또렷), 아니면 2배 이상으로 그려서 줄여 보인다.
 * - 폭은 칸 비율대로(square는 정사각형). crop: lib/people의 PersonCrop.
 * - 정적 HTML에는 canvas가 없어서 화면이 뜬 뒤에 그린다.
 */
export function Mochi({ avatar, exercise, size, style, crop = 'square' }: { avatar: Avatar; exercise?: Exercise | null; size?: number; style?: StyleProp<ViewStyle>; crop?: PersonCrop }) {
  const ready = useHydrated();
  const cs = cropSize(crop);
  const exact = !!size && size % cs.h === 0;
  const scale = exact ? size! / cs.h : Math.min(4, Math.max(2, Math.ceil(((size ?? 180) * 2) / cs.h)));
  const img = useMemo(
    () => (ready ? personImage(personSpec(avatar, exercise), scale, crop) : null),
    [ready, avatar.skin, avatar.hair, avatar.hairColor, exercise, scale, crop],
  );
  const box: ViewStyle = size
    ? { width: Math.round((size * cs.w) / cs.h), height: size }
    : { width: '100%', aspectRatio: 1 };
  return (
    <View style={[box, style]}>
      {img ? (
        <img
          src={img.uri}
          alt=""
          draggable={false}
          style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none', imageRendering: exact ? 'pixelated' : 'auto' }}
        />
      ) : null}
    </View>
  );
}
