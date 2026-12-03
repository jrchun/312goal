import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getPref, setPref } from '../lib/prefs';
import { color, font, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

/** 찍히는 사진 비율 (가로:세로). 직전 사진과 같은 틀로 맞춰 찍게 고정 */
export const SHOT_ASPECT = 4 / 5;
const GHOST_PREF = 'camera-ghost';
const FACING_PREF = 'camera-facing';

export type CameraHandle = {
  /** 지금 화면을 찍는다. 카메라가 안 켜져 있으면 false (→ 기본 카메라로) */
  capture: () => boolean;
};

type CamState = 'starting' | 'live' | 'failed';

/**
 * 사이트 안 카메라 (사용자 요청 2026-12-03): 브라우저 카메라(getUserMedia)를 화면 안 네모에 띄우고,
 * 직전 내 인증샷을 흐릿하게 겹쳐 같은 자세로 찍게 한다(나중에 몸 변화 타임랩스).
 * 겹친 사진은 화면에만 — 찍힌 사진에는 들어가지 않는다. 앞 카메라는 거울처럼 보이고 보이는 그대로 저장.
 * 셔터는 화면 아래 주 버튼("찍기")이 `ref.capture()`로 누른다. 네모 위 아이콘: 왼쪽 겹치기 켜고 끔(꺼지면 사선), 오른쪽 앞뒤 바꾸기.
 * 카메라를 못 열면(권한 거절, 카톡·토스 안 브라우저 등) "기본 카메라로 찍기"(onFallback).
 * shotUrl이 있으면 찍은(고른) 사진을 그 자리에 멈춰 보여주고, 오른쪽 위 "다시 찍기"(onRetake).
 */
export function CameraBox({
  ref, width, ghostUrl, shotUrl, onShot, onFallback, onRetake,
}: {
  ref?: Ref<CameraHandle>;
  /** 네모 폭(px). 높이는 4:5 */
  width: number;
  ghostUrl?: string | null;
  shotUrl?: string | null;
  onShot: (file: File) => void;
  onFallback: () => void;
  onRetake: () => void;
}) {
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<CamState>('starting');
  const [facing, setFacing] = useState<'user' | 'environment'>(() => (getPref(FACING_PREF) === 'user' ? 'user' : 'environment'));
  const [ghost, setGhost] = useState(() => getPref(GHOST_PREF) !== '0');

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  useEffect(() => {
    let alive = true;
    setState('starting');
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('NO_CAMERA');
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1920 } },
        });
        if (!alive) return s.getTracks().forEach((t) => t.stop());
        stop();
        stream.current = s;
        const v = video.current;
        if (v) {
          v.srcObject = s;
          await v.play().catch(() => undefined);
        }
        setState('live');
      } catch {
        if (alive) setState('failed');
      }
    })();
    return () => {
      alive = false;
    };
  }, [facing]);

  // 화면을 떠나면 카메라를 끈다
  useEffect(() => stop, []);

  useImperativeHandle(ref, () => ({
    capture: () => {
      const v = video.current;
      if (state !== 'live' || !v || !v.videoWidth) return false;
      // 가운데를 4:5로 잘라 그린다 (화면 네모에 보이는 것과 같은 부분)
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      let sw = vw;
      let sh = vw / SHOT_ASPECT;
      if (sh > vh) {
        sh = vh;
        sw = vh * SHOT_ASPECT;
      }
      const c = document.createElement('canvas');
      c.width = Math.round(sw);
      c.height = Math.round(sh);
      const ctx = c.getContext('2d');
      if (!ctx) return false;
      if (facing === 'user') {
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      c.toBlob((b) => b && onShot(new File([b], 'shot.jpg', { type: 'image/jpeg', lastModified: Date.now() })), 'image/jpeg', 0.92);
      return true;
    },
  }), [state, facing, onShot]);

  const toggleGhost = () => {
    setPref(GHOST_PREF, ghost ? '0' : '1');
    setGhost(!ghost);
  };
  const flip = () => {
    const f = facing === 'user' ? 'environment' : 'user';
    setPref(FACING_PREF, f);
    setFacing(f);
  };

  const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' } as const;

  return (
    <View style={[styles.box, { width, height: width / SHOT_ASPECT }]}>
      <video
        ref={video}
        playsInline
        muted
        autoPlay
        style={{ ...fill, transform: facing === 'user' ? 'scaleX(-1)' : undefined, opacity: state === 'live' ? 1 : 0 }}
      />
      {ghostUrl && ghost && !shotUrl ? <img src={ghostUrl} alt="" draggable={false} style={{ ...fill, opacity: state === 'live' ? 0.35 : 0.25, pointerEvents: 'none' }} /> : null}
      {shotUrl ? <img src={shotUrl} alt="" draggable={false} style={fill} /> : null}

      {!shotUrl && state === 'starting' ? <Text style={[type.caption, styles.center]}>{T.camStarting}</Text> : null}
      {!shotUrl && state === 'failed' ? (
        <View style={styles.failed}>
          <Text style={[type.sentence, styles.cream]}>{T.camOff}</Text>
          <Pressable accessibilityRole="button" onPress={onFallback} style={styles.fallbackBtn}>
            <Text style={styles.fallbackText}>{T.camFallback}</Text>
          </Pressable>
        </View>
      ) : null}

      {!shotUrl && state === 'live' ? (
        <>
          {ghostUrl ? (
            <Pressable accessibilityRole="switch" accessibilityLabel={T.ghost} accessibilityState={{ checked: ghost }} onPress={toggleGhost} style={[styles.icon, styles.left]}>
              <GhostIcon stroke={color.cream} off={!ghost} />
            </Pressable>
          ) : (
            <Text style={[styles.firstNote, styles.cream]}>{T.noGhost}</Text>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={T.flip} onPress={flip} style={[styles.icon, styles.right]}>
            <FlipIcon stroke={color.cream} />
          </Pressable>
        </>
      ) : null}
      {shotUrl ? (
        <Pressable accessibilityRole="button" onPress={onRetake} style={[styles.chip, styles.right]}>
          <Text style={styles.chipText}>{T.retake}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** 겹치기: 어긋나게 겹친 네모 두 장. 꺼지면 사선 (두 아이콘은 같은 색 — 사용자 요청 2026-12-03) */
function GhostIcon({ stroke, off }: { stroke: string; off?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round">
      <rect x="3" y="3" width="13" height="13" rx="1.5" strokeDasharray="3 2.2" />
      <rect x="8" y="8" width="13" height="13" rx="1.5" />
      {off ? <path d="M3 21L21 3" strokeLinecap="round" /> : null}
    </svg>
  );
}

/** 앞뒤 바꾸기: 카메라 + 돌아가는 화살표 */
function FlipIcon({ stroke }: { stroke: string }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8h3l1.6-2.2h6.8L17 8h3v11H4z" />
      <path d="M9.2 12.2a3 3 0 0 1 5.3-1" />
      <path d="M14.8 14.2a3 3 0 0 1-5.3 1" />
      <path d="M14.7 9.4v1.9h-1.9" />
      <path d="M9.3 17v-1.9h1.9" />
    </svg>
  );
}

const ICON = 44;
const styles = StyleSheet.create({
  box: { alignSelf: 'center', backgroundColor: color.black, overflow: 'hidden', borderRadius: radius.card, position: 'relative' },
  cream: { color: color.cream },
  center: { position: 'absolute', alignSelf: 'center', top: '48%', color: color.cream },
  failed: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: space(4), padding: space(6) },
  fallbackBtn: { minHeight: 44, paddingHorizontal: space(5), justifyContent: 'center', backgroundColor: color.cream, borderRadius: radius.button },
  fallbackText: { ...font.display, fontSize: 18, color: color.black },
  // 아이콘 버튼은 동그라미 (카메라 앱의 약속이라 "모서리 0"의 예외)
  icon: { position: 'absolute', top: space(3), width: ICON, height: ICON, borderRadius: ICON / 2, backgroundColor: color.black, alignItems: 'center', justifyContent: 'center' },
  left: { left: space(3) },
  right: { right: space(3) },
  firstNote: { position: 'absolute', left: space(3), right: ICON + space(6), top: space(3), backgroundColor: color.black, paddingHorizontal: space(2), paddingVertical: space(1), ...font.bodySemi, fontSize: 11, lineHeight: 15 },
  chip: { position: 'absolute', top: space(3), minHeight: 36, paddingHorizontal: space(3), justifyContent: 'center', backgroundColor: color.black, borderWidth: 1.5, borderColor: color.cream, borderRadius: radius.button },
  chipText: { ...font.bodyBold, fontSize: 12, color: color.cream },
});
