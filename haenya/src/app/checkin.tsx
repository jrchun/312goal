import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type HostInstance, Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Button } from '../components/Button';
import { CameraBox, type CameraHandle, FlipIcon } from '../components/CameraBox';
import { CheckinIntro } from '../components/CheckinIntro';
import { useHydrated } from '../lib/useHydrated';

/** 카메라 네모·찍히는 사진 비율 (CameraBox와 같게) */
const SHOT_ASPECT = 4 / 5;
import { Check, Label, Notice } from '../components/Form';
import { Mochi } from '../components/Mochi';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { useCache } from '../lib/cache';
import { submitCheckin } from '../lib/checkin';
import { errorMessage } from '../lib/errors';
import { EXERCISES, type Exercise, toAvatar } from '../lib/mochi';
import { pickPhoto, preparePhoto, type PreparedPhoto } from '../lib/photo';
import { thumbOf } from '../lib/photos';
import { getPref, setPref } from '../lib/prefs';
import { nextRoute, useSession } from '../lib/session';
import { loadMyTab, myKey, type MyTab } from '../lib/tabData';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, font, layout, line, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

const PUBLIC_PREF = 'checkin-photo-public';
/** 셔터 줄 높이 (셔터 68 + 위아래 여백) */
const SHUTTER = 68;
const SIDE = 48;
const SHUTTER_ROW = SHUTTER + space(3) * 2;
/** 첫 인증 전 안내 2장을 이 기기에서 봤는지 */
const INTRO_PREF = 'checkin-intro';

/**
 * 인증샷 남기기 (사용자 요청 2026-12-03 다시 짬):
 *  위 = 사이트 안 카메라(`CameraBox`, 직전 내 사진을 흐릿하게 겹침) → 바로 아래 셔터 줄(아이폰 카메라처럼: 왼쪽 앨범(직전 사진),
 *  가운데 둥근 셔터, 오른쪽 앞뒤 바꾸기 — 사용자 요청 2026-12-07) → 그 자리에 멈춘 사진
 *  아래 = 오늘 한 운동(요정 4가지) + "타인에게 사진 숨기기" → [이걸로 올린다] → 인증 완료 화면.
 * 카메라를 못 열면 기본 카메라 / 앨범. 고른 사진도 같은 자리에 먼저 보여 주고 올린다.
 * 운동은 인증마다 새로 고른다. 사진 숨기기는 처음엔 켜짐, 그 뒤로는 마지막 선택을 기억.
 */
export default function Checkin() {
  const s = useSession();
  const { membership, session, profile } = s;
  const focused = useScreenFocused();
  const gid = membership?.group.id;
  const uid = session?.user.id;
  const avatar = useMemo(() => toAvatar(profile?.mochi), [profile?.mochi]);
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [photoPublic, setPhotoPublic] = useState(() => getPref(PUBLIC_PREF) === '1');
  const [shot, setShot] = useState<PreparedPhoto | null>(null);
  const [busy, setBusy] = useState<'prepare' | 'upload' | null>(null);
  const [error, setError] = useState('');
  const bottom = useRef<HostInstance>(null);
  const cam = useRef<CameraHandle>(null);
  // 카메라 네모: 한 화면에 다 들어오게 화면 높이에 맞춘다 (4:5 유지, 남는 폭은 양옆 여백)
  // (웹은 미리 그려 둔 페이지(크기 0 기준)와 첫 화면이 달라지면 크기가 안 바뀐 채 남는다 →
  //  브라우저 창 크기를 읽은 뒤에 카메라 네모를 그린다)
  const native = useWindowDimensions();
  const [web, setWeb] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const f = () => setWeb({ w: window.innerWidth, h: window.innerHeight });
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  const win = web ? { width: web.w, height: web.h } : native;
  const colW = Math.min(win.width || layout.maxWidth, layout.maxWidth) - layout.gutter * 2;
  // 네모 말고 나머지(제목·운동·버튼 등) 높이를 실제로 재서 뺀다. 토스판은 제목·칸이 더 커서
  // 고정값(318)으로는 [찍기]가 아래로 잘렸다. 재기 전에는 318.
  const [topH, setTopH] = useState(0);
  const [botH, setBotH] = useState(0);
  const chrome = topH && botH ? topH + botH + space(3) + SHUTTER_ROW + space(2) : 318;
  const boxH = Math.max(240, Math.min(colW / SHOT_ASPECT, (win.height || 844) - chrome));
  const boxW = Math.round(boxH * SHOT_ASPECT);

  // 찍고(고르고) 나면 아래(운동·올리기 버튼)가 보이게 내려 준다. 카메라 네모가 커서 버튼이 화면 밖에 있다
  useEffect(() => {
    if (!shot || Platform.OS !== 'web') return;
    const el = bottom.current as unknown as HTMLElement | null;
    setTimeout(() => el?.scrollIntoView?.({ behavior: 'smooth', block: 'end' }), 50);
  }, [shot]);

  // 직전 내 사진 (마이 탭 데이터 재사용, 작은 사진으로 충분 — 어차피 흐릿하게)
  const my = useCache<MyTab>(gid && uid ? myKey(gid, uid) : null);
  const [myFailed, setMyFailed] = useState(false);
  useEffect(() => {
    if (gid && uid) loadMyTab(gid, uid).catch(() => setMyFailed(true));
  }, [gid, uid]);
  // 첫 인증 전 안내 (사용자 결정 2026-12-04): 아직 한 장도 없고 이 기기에서 안 봤으면.
  // 미리 그려 둔 페이지와 첫 화면이 달라지지 않게 브라우저가 붙은 뒤에만 판단한다
  const hydrated = useHydrated();
  const [introSeen, setIntroSeen] = useState<boolean | null>(null); // null = 아직 안 읽음
  useEffect(() => {
    if (hydrated) setIntroSeen(getPref(INTRO_PREF) === '1');
  }, [hydrated]);
  // 처음인지 아직 모름 → 카메라를 켜지 않고 잠깐 기다림 (마이 데이터를 못 읽으면 그냥 카메라)
  const introWait = hydrated && (introSeen === null || (introSeen === false && !my && !myFailed));
  const showIntro = introSeen === false && !!my && !my.photos?.length && !my.days?.length;
  const last = my?.photos?.[0]?.photo_path;
  const ghostUrl = last ? (my?.urls[thumbOf(last)] ?? my?.urls[last] ?? null) : null;

  const take = useCallback(async (file: File, mode: 'camera' | 'album') => {
    setError('');
    setBusy('prepare');
    try {
      const p = await preparePhoto(file, mode);
      setShot(p);
    } catch {
      setError(errorMessage(new Error('PHOTO_UNREADABLE')));
    } finally {
      setBusy(null);
    }
  }, []);

  const onShot = useCallback((f: File) => take(f, 'camera'), [take]);

  // 로그인·그룹 없이 주소로 바로 들어오면 갈 곳으로 보낸다 (버튼이 아무 반응 없던 문제)
  if (focused && !s.loading && (!session || !membership)) return <Redirect href={nextRoute(s) as never} />;

  if (showIntro) {
    return <CheckinIntro onDone={() => { setPref(INTRO_PREF, '1'); setIntroSeen(true); }} />;
  }
  if (introWait) return <Screen>{null}</Screen>;

  const choosePublic = (v: boolean) => {
    setPhotoPublic(v);
    setPref(PUBLIC_PREF, v ? '1' : '0');
  };

  const pick = async (mode: 'camera' | 'album') => {
    let file: File | null = null;
    try {
      file = await pickPhoto(mode);
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(null));
      return;
    }
    if (file) take(file, mode);
  };

  const upload = async () => {
    if (!membership || !session || !shot) return;
    if (!exercise) {
      setError(T.pickExercise);
      return;
    }
    setError('');
    setBusy('upload');
    try {
      await submitCheckin(membership.group.id, session.user.id, shot, { exercise, photoPublic });
      router.replace('/checkin-done');
    } catch (e) {
      setError(errorMessage(e));
      setShot(null); // 거절된 사진은 내린다
      setBusy(null);
    }
  };

  const shoot = () => {
    if (!cam.current?.capture()) pick('camera'); // 카메라가 안 켜져 있으면 기본 카메라
  };

  return (
    <Screen>
      <View onLayout={(e) => setTopH(Math.ceil(e.nativeEvent.layout.height))}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{T.title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={T.close} hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} style={styles.x}>
          <Text style={styles.xText}>✕</Text>
        </Pressable>
      </View>
      <Rule />
      </View>
      <View style={styles.cam}>
        {Platform.OS === 'web' && !web ? (
          <View style={{ height: boxH }} />
        ) : (
        <CameraBox
          ref={cam}
          width={boxW}
          ghostUrl={ghostUrl}
          shotUrl={shot?.previewUrl}
          onShot={onShot}
          onFallback={() => pick('camera')}
          onRetake={() => setShot(null)}
        />
        )}
      </View>

      {!shot ? (
        <View style={styles.shutterRow}>
          <Pressable accessibilityRole="button" accessibilityLabel={T.album} onPress={() => pick('album')} disabled={!!busy} style={styles.side}>
            {ghostUrl ? <Image source={{ uri: ghostUrl }} style={styles.sideImg} resizeMode="cover" /> : <AlbumIcon stroke={color.black} />}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={T.shutter} onPress={shoot} disabled={!!busy} style={({ pressed }) => [styles.shutter, (pressed || !!busy) && styles.shutterPressed]}>
            <View style={styles.shutterIn} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={T.flip} onPress={() => cam.current?.flip()} style={styles.side}>
            <FlipIcon stroke={color.black} />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.bottom} onLayout={(e) => { if (!shot) setBotH(Math.ceil(e.nativeEvent.layout.height)); }}>
      <View style={styles.head}>
        <Label>{T.whatDid}</Label>
        <Pressable accessibilityRole="link" hitSlop={10} onPress={() => router.push('/mochi')}>
          <Text style={[type.caption, { color: color.black }]}>{T.editMochi}</Text>
        </Pressable>
      </View>
      <View style={styles.tiles}>
        {EXERCISES.map((e) => {
          const on = exercise === e;
          return (
            <Pressable
              key={e}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={T.exercise[e]}
              onPress={() => {
                setExercise(e);
                setError('');
              }}
              style={[styles.tile, on ? styles.tileOn : styles.tileOff]}
            >
              <Mochi avatar={avatar} exercise={e} size={40} />
              <Text style={[styles.tileText, on && styles.tileTextOn]}>{T.exercise[e]}</Text>
            </Pressable>
          );
        })}
      </View>

      <Check
        checked={!photoPublic}
        onToggle={() => choosePublic(!photoPublic)}
      >
        {T.hidePhoto}
      </Check>

      <View style={styles.actions} ref={bottom}>
        <Notice tone="error">{error}</Notice>
        {busy === 'upload' ? <Notice>{T.uploading}</Notice> : null}
        {shot ? (
          // 운동을 안 골랐으면 버튼을 꺼 둔다 (예전엔 눌러서 오류 문장이 끼면서 버튼이 화면 밖으로 밀렸다)
          <Button label={exercise ? T.upload : T.pickFirst} onPress={upload} busy={busy === 'upload'} disabled={!!busy || !exercise} />
        ) : null}
      </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...type.rankName, fontSize: 44, lineHeight: 48, color: color.black, paddingTop: space(3), paddingBottom: space(2) },
  x: { width: layout.minTouch, height: layout.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  xText: { ...font.bodyBold, fontSize: 20, color: color.black },
  cam: { paddingTop: space(3) },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(3) },
  tiles: { flexDirection: 'row', gap: space(2), paddingTop: space(2), paddingBottom: space(1) },
  tile: { flex: 1, alignItems: 'center', paddingVertical: space(1), borderWidth: line.selected, borderRadius: radius.button, overflow: 'hidden', backgroundColor: color.mochiBg },
  tileOff: { borderColor: 'transparent' },
  tileOn: { borderColor: color.red },
  tileText: { ...font.bodySemi, fontSize: 12, color: color.black },
  tileTextOn: { ...font.bodyBold, color: color.textRed },
  bottom: { marginTop: 'auto' },
  // 셔터 줄: 카메라 앱의 약속이라 둥근 셔터·버튼 ("모서리 0"의 예외)
  shutterRow: { height: SHUTTER_ROW, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space(4) },
  side: { width: SIDE, height: SIDE, borderRadius: radius.button, overflow: 'hidden', backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  sideImg: { width: '100%', height: '100%' },
  shutter: { width: SHUTTER, height: SHUTTER, borderRadius: SHUTTER / 2, borderWidth: 4, borderColor: color.black, alignItems: 'center', justifyContent: 'center' },
  shutterPressed: { opacity: 0.6 },
  shutterIn: { width: SHUTTER - 16, height: SHUTTER - 16, borderRadius: (SHUTTER - 16) / 2, backgroundColor: color.red },
  actions: { gap: space(2), paddingTop: space(3), paddingBottom: space(4) },
});

/** 앨범: 사진 틀 + 산 (직전 사진이 없을 때) */
function AlbumIcon({ stroke }: { stroke: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M21 16l-5-5-9 9" />
    </svg>
  );
}
