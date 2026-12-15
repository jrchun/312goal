import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getPref, setPref } from '../lib/prefs';
import { color, font, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

/** 찍히는 사진 비율 (가로:세로). 직전 사진과 같은 틀로 맞춰 찍게 고정 */
/** 기본 비율 4:5. 세로 공간이 남으면 3:4까지 길게 (토스처럼 화면이 길 때, 사용자 확정 2026-12-07 A안) */
export const SHOT_ASPECT = 4 / 5;
export const SHOT_ASPECT_TALL = 3 / 4;
const GHOST_PREF = 'camera-ghost';
const FACING_PREF = 'camera-facing';

export type CameraHandle = {
  /** 지금 화면을 찍는다. 카메라가 안 켜져 있으면 false (→ 기본 카메라로) */
  capture: () => boolean;
};

type CamState = 'starting' | 'live' | 'failed';

/** 확대: 기기가 렌즈 확대(zoom)를 주면 그걸(hw), 안 주면 화면을 키워 가운데를 잘라 찍는다(digital) */
type ZoomInfo = { hw: boolean; min: number; max: number };
const DIGITAL_MAX = 3;
const clampZ = (z: number, i: ZoomInfo) => Math.min(i.max, Math.max(i.min, z));
const fmtZ = (z: number) => `${Math.round(z * 10) / 10}x`;

/**
 * 사이트 안 카메라 (사용자 요청 2026-12-03): 브라우저 카메라(getUserMedia)를 화면 안 네모에 띄우고,
 * 직전 내 인증샷을 흐릿하게 겹쳐 같은 자세로 찍게 한다(나중에 몸 변화 타임랩스).
 * 겹친 사진은 화면에만 — 찍힌 사진에는 들어가지 않는다. 앞 카메라는 거울처럼 보이고 보이는 그대로 저장.
 * 확대: 두 손가락으로 벌리거나 아래 가운데 "1x" 버튼(누를 때마다 다음 단계). 기기가 렌즈 확대를 주면 그걸, 아이폰처럼 안 주면 화면 확대(가운데를 잘라 찍음).
 * 셔터는 네모 바로 아래 셔터 줄(아이폰 카메라처럼, 사용자 요청 2026-12-07)이 `ref.capture()`로 누른다.
 * 네모 위(2026-12-07 사용자 확정): 왼쪽 겹치기(거울 속 사람, 꺼지면 사선) · 가운데 사진 숨김/공개 버튼 · 오른쪽 앞뒤 바꾸기. 모두 검정 반투명 바탕.
 * 카메라를 못 열면(권한 거절, 카톡·토스 안 브라우저 등) "기본 카메라로 찍기"(onFallback).
 * shotUrl이 있으면 찍은(고른) 사진을 그 자리에 멈춰 보여주고, 오른쪽 위 "다시 찍기"(onRetake).
 */
export function CameraBox({
  ref, width, height: heightProp, ghostUrl, shotUrl, onShot, onFallback, onRetake, photoHidden, onToggleHidden, locked,
}: {
  ref?: Ref<CameraHandle>;
  /** 네모 폭(px) */
  width: number;
  /** 네모 높이(px). 없으면 4:5. 찍히는 사진도 이 비율 */
  height?: number;
  ghostUrl?: string | null;
  shotUrl?: string | null;
  onShot: (file: File) => void;
  onFallback: () => void;
  onRetake: () => void;
  /** 타인에게 사진 숨기기 (true = 숨김) */
  photoHidden: boolean;
  onToggleHidden: () => void;
  /** 내 사진 나만 보기가 켜져 있으면 숨김 고정 (2026-12-15) */
  locked?: boolean;
}) {
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<CamState>('starting');
  const [facing, setFacing] = useState<'user' | 'environment'>(() => (getPref(FACING_PREF) === 'user' ? 'user' : 'environment'));
  const [ghost, setGhost] = useState(() => getPref(GHOST_PREF) !== '0');
  const [zoomInfo, setZoomInfo] = useState<ZoomInfo>({ hw: false, min: 1, max: DIGITAL_MAX });
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef({ info: zoomInfo, z: 1 });
  zoomRef.current.info = zoomInfo;
  const touchLayer = useRef<HTMLDivElement | null>(null);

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
        // 기기가 렌즈 확대를 주는지 (안드로이드 크롬 등). 아이폰처럼 안 주면 화면 확대로
        const track = s.getVideoTracks()[0];
        const caps = (track?.getCapabilities?.() ?? {}) as { zoom?: { min?: number; max?: number } };
        const info: ZoomInfo =
          caps.zoom && caps.zoom.max && caps.zoom.max > 1
            ? { hw: true, min: Math.max(0.5, caps.zoom.min ?? 1), max: Math.min(caps.zoom.max, 10) }
            : { hw: false, min: 1, max: DIGITAL_MAX };
        setZoomInfo(info);
        zoomRef.current = { info, z: 1 };
        setZoom(1);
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

  /** 확대 바꾸기. 렌즈 확대가 안 먹으면 화면 확대로 바꾼다 */
  const applyZoom = (z: number) => {
    const info = zoomRef.current.info;
    const nz = clampZ(z, info);
    zoomRef.current.z = nz;
    setZoom(nz);
    if (info.hw) {
      const track = stream.current?.getVideoTracks()[0];
      track?.applyConstraints({ advanced: [{ zoom: nz } as MediaTrackConstraintSet] }).catch(() => {
        const d = { hw: false, min: 1, max: DIGITAL_MAX };
        zoomRef.current = { info: d, z: clampZ(nz, d) };
        setZoomInfo(d);
        setZoom(clampZ(nz, d));
      });
    }
  };

  // 두 손가락으로 벌려 확대 (페이지 자체가 확대되지 않게 막는다)
  useEffect(() => {
    const el = touchLayer.current;
    if (!el) return;
    let start: { d: number; z: number } | null = null;
    let raf = 0;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        start = { d: dist(e.touches), z: zoomRef.current.z };
      }
    };
    const onMove = (e: TouchEvent) => {
      if (!start || e.touches.length !== 2) return;
      e.preventDefault();
      const z = start.z * (dist(e.touches) / start.d);
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => applyZoom(z));
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) start = null;
    };
    const stopGesture = (e: Event) => e.preventDefault(); // 아이폰 사파리 페이지 확대
    el.addEventListener('touchstart', onStart, { passive: false });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    el.addEventListener('gesturestart', stopGesture, { passive: false } as AddEventListenerOptions);
    el.addEventListener('gesturechange', stopGesture, { passive: false } as AddEventListenerOptions);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
      el.removeEventListener('gesturestart', stopGesture);
      el.removeEventListener('gesturechange', stopGesture);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, shotUrl]);

  /** 누를 때마다 다음 단계 (0.5x가 되는 기기면 0.5 → 1 → 2 → 3) */
  const zoomSteps = [...(zoomInfo.min < 1 ? [zoomInfo.min] : []), 1, 2, 3].filter((z) => z <= zoomInfo.max);
  const nextZoom = () => {
    const i = zoomSteps.findIndex((z) => z > zoom + 0.05);
    applyZoom(i === -1 ? zoomSteps[0] : zoomSteps[i]);
  };

  const height = heightProp ?? width / SHOT_ASPECT;
  const aspect = width / height;

  useImperativeHandle(ref, () => ({
    capture: () => {
      const v = video.current;
      if (state !== 'live' || !v || !v.videoWidth) return false;
      // 가운데를 네모 비율로 잘라 그린다 (화면 네모에 보이는 것과 같은 부분)
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      let sw = vw;
      let sh = vw / aspect;
      if (sh > vh) {
        sh = vh;
        sw = vh * aspect;
      }
      // 화면 확대면 보이는 만큼만 (렌즈 확대는 이미 영상이 확대돼 있다)
      const dz = zoomInfo.hw ? 1 : zoom;
      sw /= dz;
      sh /= dz;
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
  }), [state, facing, onShot, zoom, zoomInfo.hw, aspect]);

  function flip() {
    const f = facing === 'user' ? 'environment' : 'user';
    setZoom(1);
    zoomRef.current.z = 1;
    setPref(FACING_PREF, f);
    setFacing(f);
  }
  const toggleGhost = () => {
    setPref(GHOST_PREF, ghost ? '0' : '1');
    setGhost(!ghost);
  };

  const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' } as const;

  return (
    <View style={[styles.box, { width, height }]}>
      <video
        ref={video}
        playsInline
        muted
        autoPlay
        style={{
          ...fill,
          transform: [facing === 'user' ? 'scaleX(-1)' : '', !zoomInfo.hw && zoom !== 1 ? `scale(${zoom})` : ''].join(' ').trim() || undefined,
          opacity: state === 'live' ? 1 : 0,
        }}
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
          <div ref={touchLayer} style={{ position: 'absolute', inset: 0, touchAction: 'none' }} />
          <Pressable accessibilityRole="button" accessibilityLabel={`${T.zoom} ${fmtZ(zoom)}`} onPress={nextZoom} style={styles.zoom}>
            <Text style={styles.zoomText}>{fmtZ(zoom)}</Text>
          </Pressable>
          {ghostUrl ? (
            <Pressable accessibilityRole="switch" accessibilityLabel={T.ghost} accessibilityState={{ checked: ghost }} onPress={toggleGhost} style={[styles.icon, styles.left]}>
              <GhostIcon stroke={color.paper} off={!ghost} />
            </Pressable>
          ) : (
            <Text style={[styles.firstNote, styles.cream]}>{T.noGhost}</Text>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={T.flip} onPress={flip} style={[styles.icon, styles.right]}>
            <FlipIcon stroke={color.paper} />
          </Pressable>
        </>
      ) : null}
      {shotUrl || state !== 'failed' ? (
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: photoHidden || !!locked, disabled: !!locked }}
          accessibilityLabel={locked ? T.photoLocked : T.photoHidden}
          onPress={locked ? undefined : onToggleHidden}
          style={styles.hide}
        >
          <EyeIcon stroke={color.paper} off={photoHidden || !!locked} />
          <Text style={styles.hideText}>{locked ? T.photoLocked : photoHidden ? T.photoHidden : T.photoShown}</Text>
        </Pressable>
      ) : null}
      {shotUrl ? (
        <Pressable accessibilityRole="button" onPress={onRetake} style={[styles.chip, styles.right]}>
          <Text style={styles.chipText}>{T.retake}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** 겹치기: 거울 속 사람 (사용자 확정 2026-12-07, 1안). 꺼지면 사선 */
function GhostIcon({ stroke, off }: { stroke: string; off?: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="2.5" width="14" height="19" rx="3" />
      <circle cx="12" cy="9" r="2.4" fill={stroke} stroke="none" />
      <path d="M7.8 18.5c.6-2.8 2.2-4.2 4.2-4.2s3.6 1.4 4.2 4.2z" fill={stroke} stroke="none" />
      {off ? <path d="M4 21L20 3" strokeWidth="2" /> : null}
    </svg>
  );
}

/** 사진 숨김: 눈 (숨김이면 사선) */
function EyeIcon({ stroke, off }: { stroke: string; off?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round">
      <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" />
      <circle cx="12" cy="12" r="2.6" />
      {off ? <path d="M4 20L20 4" /> : null}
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
  box: { alignSelf: 'center', backgroundColor: color.ink, overflow: 'hidden', borderRadius: radius.card, position: 'relative' },
  cream: { color: color.paper },
  center: { position: 'absolute', alignSelf: 'center', top: '48%', color: color.paper },
  failed: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: space(4), padding: space(6) },
  fallbackBtn: { minHeight: 44, paddingHorizontal: space(5), justifyContent: 'center', backgroundColor: color.paper, borderRadius: radius.button },
  fallbackText: { ...font.display, fontSize: 18, color: color.ink },
  // 아이콘 버튼은 동그라미 (카메라 앱의 약속이라 "모서리 0"의 예외)
  icon: { position: 'absolute', top: space(3), width: ICON, height: ICON, borderRadius: ICON / 2, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' },
  left: { left: space(3) },
  right: { right: space(3) },
  // 첫 인증(겹칠 사진 없음) 안내는 위쪽 버튼들과 겹치지 않게 1x 위에
  firstNote: { position: 'absolute', left: space(3), right: space(3), bottom: ICON + space(5), textAlign: 'center', backgroundColor: color.ink, paddingHorizontal: space(2), paddingVertical: space(1), ...font.bodySemi, fontSize: 11, lineHeight: 15 },
  zoom: { position: 'absolute', bottom: space(3), alignSelf: 'center', minWidth: ICON, height: ICON, paddingHorizontal: space(2), borderRadius: ICON / 2, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' },
  zoomText: { ...font.bodyBold, fontSize: 13, color: color.paper },
  hide: { position: 'absolute', top: space(3) + 4, alignSelf: 'center', height: 36, flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingHorizontal: space(3.5), borderRadius: 18, backgroundColor: color.ink },
  hideText: { ...font.bodyBold, fontSize: 13, color: color.paper },
  chip: { position: 'absolute', top: space(3), minHeight: 36, paddingHorizontal: space(3), justifyContent: 'center', backgroundColor: color.ink, borderWidth: 1.5, borderColor: color.paper, borderRadius: radius.button },
  chipText: { ...font.bodyBold, fontSize: 12, color: color.paper },
});
