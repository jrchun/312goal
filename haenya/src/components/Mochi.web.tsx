import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { personSpec, type Avatar, type Exercise } from '../lib/mochi';
import { cropSize, personImage, personMotion, type PersonCrop } from '../lib/people';
import { useHydrated } from '../lib/useHydrated';

/**
 * 했나요정 (웹): 도트 캐릭터를 canvas로 그린 PNG를 <img>로. 같은 설정은 한 번만 그린다(lib/people 캐시).
 * - size = 높이. 잘라 쓰는 칸 높이(square·row 120, stand 106)의 정수배면 그 배율 그대로(도트 또렷), 아니면 2배 이상으로 그려서 줄여 보인다.
 * - 폭은 칸 비율대로(square는 정사각형). crop: lib/people의 PersonCrop.
 * - 운동 모습은 움직인다: 프레임을 이어 붙인 한 장을 CSS `haenya-motion`(+html.tsx)으로 한 칸씩 민다.
 *   작은 그림(100px 미만, motion으로 바꿀 수 있음)과 기기의 "동작 줄이기"에선 멈춘 그림.
 * - 정적 HTML에는 canvas가 없어서 화면이 뜬 뒤에 그린다.
 */
export function Mochi({ avatar, exercise, size, style, crop = 'square', motion: wantMotion }: { avatar: Avatar; exercise?: Exercise | null; size?: number; style?: StyleProp<ViewStyle>; crop?: PersonCrop; /** 작아도 움직이게(true) / 커도 멈추게(false). 없으면 100px 이상만 움직인다 */ motion?: boolean }) {
  const ready = useHydrated();
  const cs = cropSize(crop);
  const exact = !!size && size % cs.h === 0;
  const scale = exact ? size! / cs.h : Math.min(4, Math.max(2, Math.ceil(((size ?? 180) * 2) / cs.h)));
  const img = useMemo(
    () => (ready ? personImage(personSpec(avatar, exercise), scale, crop) : null),
    [ready, avatar.skin, avatar.hair, avatar.hairColor, exercise, scale, crop],
  );
  const moving = !!exercise && (wantMotion ?? (!size || size >= 100));
  const motion = useMemo(
    () => (ready && moving && !reducedMotion() ? personMotion(personSpec(avatar, exercise), scale, crop) : null),
    [ready, moving, avatar.skin, avatar.hair, avatar.hairColor, exercise, scale, crop],
  );
  const box: ViewStyle = size
    ? { width: Math.round((size * cs.w) / cs.h), height: size }
    : { width: '100%', aspectRatio: 1 };
  return (
    <View style={[box, style, motion ? { overflow: 'hidden' } : null]}>
      {motion ? (
        <img
          src={motion.uri}
          alt=""
          draggable={false}
          style={{
            width: `${motion.count * 100}%`, maxWidth: 'none', height: '100%', display: 'block', userSelect: 'none',
            imageRendering: exact ? 'pixelated' : 'auto',
            animation: `haenya-motion ${motion.ms}ms steps(${motion.count}) infinite`,
          }}
        />
      ) : img ? (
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

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
