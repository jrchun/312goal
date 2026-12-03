import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getPref, setPref } from '../lib/prefs';
import { color, font, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

/** 찍히는 사진 비율 (가로:세로). 직전 사진과 같은 틀로 맞춰 찍게 고정 */
export const SHOT_ASPECT = 4 / 5;
const GHOST_PREF = 'camera-ghost';
const FACING_PREF = 'camera-facing';

type CamState = 'starting' | 'live' | 'failed';

/**
 * 사이트 안 카메라 (사용자 요청 2026-12-03): 브라우저 카메라(getUserMedia)를 화면 안 네모에 띄우고,
 * 직전 내 인증샷을 흐릿하게 겹쳐 같은 자세로 찍게 한다(나중에 몸 변화 타임랩스).
 * 겹친 사진은 화면에만 — 찍힌 사진에는 들어가지 않는다. 앞 카메라는 거울처럼 보이고 보이는 그대로 저장.
 * 카메라를 못 열면(권한 거절, 카톡·토스 안 브라우저 등) "기본 카메라로 찍기"(onFallback).
 * shotUrl이 있으면 찍은(고른) 사진을 그 자리에 멈춰 보여준다.
 */
export function CameraBox({ ghostUrl, shotUrl, onShot, onFallback }: { ghostUrl?: string | null; shotUrl?: string | null; onShot: (file: File) => void; onFallback: () => void }) {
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

  const shoot = useCallback(() => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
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
    if (!ctx) return;
    if (facing === 'user') {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    c.toBlob(
      (b) => b && onShot(new File([b], 'shot.jpg', { type: 'image/jpeg', lastModified: Date.now() })),
      'image/jpeg',
      0.92,
    );
  }, [facing, onShot]);

  const toggleGhost = () => {
    setGhost((g) => {
      setPref(GHOST_PREF, g ? '0' : '1');
      return !g;
    });
  };
  const flip = () => {
    const f = facing === 'user' ? 'environment' : 'user';
    setPref(FACING_PREF, f);
    setFacing(f);
  };

  const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' } as const;

  return (
    <View style={styles.box}>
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
          <Text style={[type.sentence, styles.failedText]}>{T.camOff}</Text>
          <Pressable accessibilityRole="button" onPress={onFallback} style={styles.fallbackBtn}>
            <Text style={styles.fallbackText}>{T.camFallback}</Text>
          </Pressable>
        </View>
      ) : null}

      {!shotUrl && state === 'live' ? (
        <>
          <View style={styles.topRow}>
            {ghostUrl ? (
              <Pressable accessibilityRole="switch" accessibilityState={{ checked: ghost }} onPress={toggleGhost} style={[styles.chip, ghost && styles.chipOn]}>
                <Text style={[styles.chipText, ghost && styles.chipTextOn]}>{T.ghost}</Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable accessibilityRole="button" onPress={flip} style={styles.chip}>
              <Text style={styles.chipText}>{T.flip}</Text>
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={T.shutter} onPress={shoot} style={styles.shutter}>
            <View style={styles.shutterIn} />
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const SHUTTER = 68;
const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: SHOT_ASPECT, backgroundColor: color.black, overflow: 'hidden', borderRadius: radius.card, position: 'relative' },
  center: { position: 'absolute', alignSelf: 'center', top: '48%', color: color.cream },
  failed: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: space(4), padding: space(6) },
  failedText: { color: color.cream, textAlign: 'center' },
  fallbackBtn: { minHeight: 44, paddingHorizontal: space(5), justifyContent: 'center', backgroundColor: color.cream, borderRadius: radius.button },
  fallbackText: { ...font.display, fontSize: 18, color: color.black },
  topRow: { position: 'absolute', top: space(3), left: space(3), right: space(3), flexDirection: 'row', justifyContent: 'space-between' },
  chip: { minHeight: 36, paddingHorizontal: space(3), justifyContent: 'center', backgroundColor: color.black, borderWidth: 1.5, borderColor: color.cream, borderRadius: radius.button },
  chipOn: { backgroundColor: color.cream },
  chipText: { ...font.bodyBold, fontSize: 12, color: color.cream },
  chipTextOn: { color: color.black },
  // 셔터는 동그라미 (카메라의 약속이라 "모서리 0"의 예외)
  shutter: { position: 'absolute', bottom: space(4), alignSelf: 'center', width: SHUTTER, height: SHUTTER, borderRadius: SHUTTER / 2, borderWidth: 4, borderColor: color.cream, alignItems: 'center', justifyContent: 'center' },
  shutterIn: { width: SHUTTER - 16, height: SHUTTER - 16, borderRadius: (SHUTTER - 16) / 2, backgroundColor: color.cream },
});
