import { useLayoutEffect, useMemo, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { personSpec, type Avatar, type Exercise } from '../lib/mochi';
import { cropSize, drawMotionFrame, personImage, personMotion, type PersonCrop, type PersonMotion } from '../lib/people';
import { useHydrated } from '../lib/useHydrated';

/**
 * 했나요정 (웹): 도트 캐릭터를 canvas로 그린 PNG를 <img>로. 같은 설정은 한 번만 그린다(lib/people 캐시).
 * - size = 높이. 잘라 쓰는 칸 높이(square·row 120, stand 106)의 정수배면 그 배율 그대로(도트 또렷), 아니면 2배 이상으로 그려서 줄여 보인다.
 * - 폭은 칸 비율대로(square는 정사각형). crop: lib/people의 PersonCrop.
 * - 운동 모습은 움직인다: 프레임을 canvas 한 칸에 차례로 칠한다(MotionCanvas). 화면 밖이면 쉰다.
 *   작은 그림(100px 미만, motion으로 바꿀 수 있음)과 기기의 "동작 줄이기"에선 멈춘 그림.
 * - 정적 HTML에는 canvas가 없어서 화면이 뜬 뒤에 그린다.
 */
export function Mochi({ avatar, exercise, away = false, size, style, crop = 'square', motion: wantMotion }: { avatar: Avatar; exercise?: Exercise | null; /** 7일 이상 쉰 사람: 엎드려 발 까딱 */ away?: boolean; size?: number; style?: StyleProp<ViewStyle>; crop?: PersonCrop; /** 작아도 움직이게(true) / 커도 멈추게(false). 없으면 100px 이상만 움직인다 */ motion?: boolean }) {
  const ready = useHydrated();
  const cs = cropSize(crop);
  const exact = !!size && size % cs.h === 0;
  const scale = exact ? size! / cs.h : Math.min(4, Math.max(2, Math.ceil(((size ?? 180) * 2) / cs.h)));
  const img = useMemo(
    () => (ready ? personImage(personSpec(avatar, exercise, away), scale, crop) : null),
    [ready, avatar.skin, avatar.hair, avatar.hairColor, exercise, away, scale, crop],
  );
  const moving = (!!exercise || away) && (wantMotion ?? (!size || size >= 100));
  const motion = useMemo(
    () => (ready && moving && !reducedMotion() ? personMotion(personSpec(avatar, exercise, away), crop) : null),
    [ready, moving, avatar.skin, avatar.hair, avatar.hairColor, exercise, away, crop],
  );
  const box: ViewStyle = size
    ? { width: Math.round((size * cs.w) / cs.h), height: size }
    : { width: '100%', aspectRatio: 1 };
  return (
    <View style={[box, style]}>
      {motion ? (
        <MotionCanvas motion={motion} scale={scale} exact={exact} />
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

/** 프레임을 하나씩 칠하는 canvas. PNG·CSS 애니메이션을 거치지 않는다(이유는 lib/people의 personMotion). */
function MotionCanvas({ motion, scale, exact }: { motion: PersonMotion; scale: number; exact: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = motion.w * scale;
  const h = motion.h * scale;
  useLayoutEffect(() => {
    const el = ref.current;
    // willReadFrequently: GPU에 올리지 않고 CPU 쪽 canvas로 둔다
    const ctx = el?.getContext('2d', { willReadFrequently: true });
    if (!el || !ctx) return;
    const buf = ctx.createImageData(w, h);
    let i = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const paint = () => {
      drawMotionFrame(buf, motion, i, scale);
      ctx.putImageData(buf, 0, 0);
    };
    const wait = () => {
      timer = setTimeout(() => {
        i = (i + 1) % motion.frames.length;
        paint();
        wait();
      }, motion.frames[i].ms);
    };
    paint();
    const seen = new IntersectionObserver((es) => {
      clearTimeout(timer);
      if (es[es.length - 1].isIntersecting) wait();
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
      clearTimeout(timer);
    };
  }, [motion, scale, w, h]);
  return (
    <canvas
      ref={ref}
      width={w}
      height={h}
      aria-hidden
      style={{ width: '100%', height: '100%', display: 'block', imageRendering: exact ? 'pixelated' : 'auto' }}
    />
  );
}
