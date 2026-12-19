import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type HostInstance, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { CameraBox, type CameraHandle, SHOT_ASPECT, SHOT_ASPECT_TALL } from '../components/CameraBox';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IS_TOSS } from '../lib/target';

import { Notice } from '../components/Form';
import { Mochi } from '../components/Mochi';
import { Agree, agreed, Consent, NO_AGREE } from '../components/Consent';
import { agreeTerms } from '../lib/account';
import { Screen } from '../components/Screen';
import { useCache } from '../lib/cache';
import { submitCheckin } from '../lib/checkin';
import { errorMessage } from '../lib/errors';
import { EXERCISES, type Exercise, toAvatar } from '../lib/mochi';
import { pickPhoto, preparePhoto, type PreparedPhoto } from '../lib/photo';
import { thumbOf } from '../lib/photos';
import { getPref, setPref } from '../lib/prefs';
import { isGuest, nextRoute, useSession } from '../lib/session';
import { loadMyTab, myKey, type MyTab } from '../lib/tabData';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, font, layout, line, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

const PUBLIC_PREF = 'checkin-photo-public';
/** 셔터 줄 높이 (셔터 68 + 위아래 여백) */
const SHUTTER = 68;
const SIDE = 48;
/** 위↔제목·제목↔프레임·프레임↔셔터·셔터↔운동 칸 최소 간격. 남는 높이는 이 네 간격에 똑같이 나눈다 */
const GAP = space(2);

/**
 * 인증샷 남기기 (사용자 요청 2026-12-03 다시 짬):
 *  위 = 사이트 안 카메라(`CameraBox`, 직전 내 사진을 흐릿하게 겹침, 위에 겹치기·사진 숨김·앞뒤 바꾸기)
 *  → 바로 아래 셔터 줄(아이폰 카메라처럼: 왼쪽 앨범, 가운데 회색 셔터 — 사용자 확정 2026-12-07) → 그 자리에 멈춘 사진
 *  → 셔터 줄 자리(같은 높이)에 [이걸로 올린다]. 맨 아래 = 오늘 한 운동(요정 4칸, 제목 없이) → 인증 완료 화면.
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
  // 사진 숨김은 기본 꺼짐(사용자 결정 2026-12-17: 첫 초대 카드에 사진이 나가게). 이 기기에서 숨김을 골랐으면('0') 그대로.
  // 내 사진 나만 보기를 켰으면 처음부터 숨김 (2026-12-15)
  const [photoPublic, setPhotoPublic] = useState(() => getPref(PUBLIC_PREF) !== '0' && !profile?.photos_private);
  const [shot, setShot] = useState<PreparedPhoto | null>(null);
  const [busy, setBusy] = useState<'prepare' | 'upload' | null>(null);
  const [error, setError] = useState('');
  // 동의 전 손님은 올리기 직전에 동의 한 줄만 (2026-12-19: 이름 창이 사진 저장을 막지 않게. 이름은 완료 화면에서)
  const needAgree = isGuest(s) && !profile?.terms_agreed_at;
  const [agree, setAgree] = useState<Agree>(NO_AGREE);
  const [agreeOpen, setAgreeOpen] = useState(false);
  const [agreeAlert, setAgreeAlert] = useState(false);
  const bottom = useRef<HostInstance>(null);
  const cam = useRef<CameraHandle>(null);
  // 카메라 네모 (사용자 확정 2026-12-07 A안): 화면 전체 높이에서 제목·셔터 줄·운동 칸·최소 간격 4개를 뺀 높이를 쓴다.
  // 폭이 먼저 차면 세로를 3:4까지 늘리고, 그래도 남는 높이는 네 간격(위↔제목 포함)에 똑같이 → 제목이 위와 프레임 사이 가운데.
  // 높이는 창 크기가 아니라 직접 잰다(아이폰 Safari 주소창 때문에 창 높이가 틀림)
  const [page, setPage] = useState<{ w: number; h: number } | null>(null);
  const [titleH, setTitleH] = useState(0);
  const [bottomH, setBottomH] = useState(0);
  const avail = page && titleH && bottomH ? page.h - titleH - SHUTTER - bottomH - GAP * 4 : 0;
  const boxW = avail > 0 && page ? Math.floor(Math.min(page.w, avail * SHOT_ASPECT)) : 0;
  const boxH = boxW ? Math.floor(Math.min(boxW / SHOT_ASPECT_TALL, avail)) : 0;
  const insets = useSafeAreaInsets();

  // 찍고(고르고) 나면 아래(운동·올리기 버튼)가 보이게 내려 준다. 카메라 네모가 커서 버튼이 화면 밖에 있다
  useEffect(() => {
    if (!shot || Platform.OS !== 'web') return;
    const el = bottom.current as unknown as HTMLElement | null;
    setTimeout(() => el?.scrollIntoView?.({ behavior: 'smooth', block: 'end' }), 50);
  }, [shot]);

  // 직전 내 사진 (마이 탭 데이터 재사용, 작은 사진으로 충분 — 어차피 흐릿하게)
  const my = useCache<MyTab>(gid && uid ? myKey(gid, uid) : null);
  useEffect(() => {
    if (gid && uid) loadMyTab(gid, uid).catch(() => undefined);
  }, [gid, uid]);
  // 첫 인증 전 안내 2장은 뺐다(사용자 결정 2026-12-17: 예시 사진이 없어 이해가 안 되고, 처음 화면이 너무 많다)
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
    if (needAgree && !agreed(agree)) {
      // 비운 채 누르면 펼치고 빨강 테두리 (오류 문장으로 버튼을 밀지 않는다)
      setAgreeOpen(true);
      setAgreeAlert(true);
      return;
    }
    setError('');
    setBusy('upload');
    try {
      if (needAgree) {
        await agreeTerms(session.user.id);
        await s.refresh();
      }
      await submitCheckin(membership.group.id, session.user.id, shot, { exercise, photoPublic: photoPublic && !profile?.photos_private });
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
    <Screen scroll={false} wide>
      <View
        style={styles.page}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setPage((a) => (a && Math.abs(a.w - width) < 1 && Math.abs(a.h - height) < 1 ? a : { w: width, h: height }));
        }}
      >
      <View style={styles.gap} />
      <View style={styles.titleRow} onLayout={(e) => setTitleH(e.nativeEvent.layout.height)}>
        <Text style={styles.title}>{T.title}</Text>
        {/* 토스판은 토스 위쪽 바에 뒤로·닫기가 있어서 자체 닫기를 두지 않는다(겹쳐 보이고 검수 반려 항목) */}
        {IS_TOSS ? null : (
          <Pressable accessibilityRole="button" accessibilityLabel={T.close} hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} style={styles.x}>
            <Text style={styles.xText}>✕</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.gap} />
      <View style={[styles.frameSlot, { height: boxH }]}>
        {!boxW ? null : (
        <CameraBox
          ref={cam}
          width={boxW}
          height={boxH}
          ghostUrl={ghostUrl}
          shotUrl={shot?.previewUrl}
          onShot={onShot}
          onFallback={() => pick('camera')}
          onRetake={() => setShot(null)}
          photoHidden={!photoPublic}
          locked={!!profile?.photos_private}
          onToggleHidden={() => choosePublic(!photoPublic)}
        />
        )}
      </View>
      <View style={styles.gap} />

      <View style={styles.shutterRow}>
        {shot ? (
          // 운동을 안 골랐으면 버튼을 꺼 둔다 (예전엔 눌러서 오류 문장이 끼면서 버튼이 화면 밖으로 밀렸다)
          <View style={styles.uploadWrap}>
            <Button label={exercise ? T.upload : T.pickFirst} onPress={() => upload()} busy={busy === 'upload'} disabled={!!busy || !exercise} />
          </View>
        ) : (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={T.album} onPress={() => pick('album')} disabled={!!busy} style={styles.side}>
              <AlbumIcon stroke={color.black} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={T.shutter} onPress={shoot} disabled={!!busy} style={({ pressed }) => [styles.shutter, (pressed || !!busy) && styles.shutterPressed]}>
              <View style={styles.shutterIn} />
            </Pressable>
            <View style={styles.sideEmpty} />
          </>
        )}
      </View>
      <View style={styles.gap} />

      <View ref={bottom} style={{ paddingBottom: space(6) + insets.bottom }} onLayout={(e) => setBottomH(e.nativeEvent.layout.height)}>
        {error || busy === 'upload' ? <Notice tone={error ? 'error' : undefined}>{error || T.uploading}</Notice> : null}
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
                <Mochi avatar={avatar} exercise={e} size={36} />
                <Text style={[styles.tileText, on && styles.tileTextOn]}>{T.exercise[e]}</Text>
              </Pressable>
            );
          })}
        </View>
        {needAgree && shot ? (
          <View style={styles.agree}>
            <Consent value={agree} onChange={(v) => { setAgree(v); if (agreed(v)) setAgreeAlert(false); }} open={agreeOpen} onOpen={setAgreeOpen} alert={agreeAlert} />
          </View>
        ) : null}
      </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: layout.minTouch },
  title: { ...type.rankName, fontSize: 28, lineHeight: 32, color: color.black },
  x: { width: layout.minTouch, height: layout.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  xText: { ...font.bodyBold, fontSize: 20, color: color.black },
  // 이 화면만 양옆 여백 16px: 제목·프레임·셔터·운동 칸 가장자리를 한 줄로 맞춘다 (사용자 요청 2026-12-07)
  page: { flex: 1, overflow: 'hidden', marginHorizontal: -(layout.gutter - space(4)) },
  // 남는 높이를 똑같이 나눠 갖는 간격 4개 (맨 아래는 운동 칸 아래 고정 여백 24 + 홈 막대)
  gap: { flexGrow: 1, flexShrink: 1, minHeight: GAP },
  frameSlot: { alignItems: 'center', flexShrink: 0 },
  tiles: { flexDirection: 'row', gap: space(2) },
  tile: { flex: 1, alignItems: 'center', paddingVertical: space(1), borderWidth: line.selected, borderRadius: radius.button, overflow: 'hidden', backgroundColor: color.mochiBg },
  tileOff: { borderColor: 'transparent' },
  tileOn: { borderColor: color.red },
  tileText: { ...font.bodySemi, fontSize: 12, color: color.black },
  tileTextOn: { ...font.bodyBold, color: color.textRed },
  // 셔터 줄: 카메라 앱의 약속이라 둥근 셔터·버튼 ("모서리 0"의 예외)
  shutterRow: { alignSelf: 'stretch', height: SHUTTER, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  side: { width: SIDE, height: SIDE, borderRadius: radius.button, overflow: 'hidden', backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  sideEmpty: { width: SIDE, height: SIDE },
  uploadWrap: { flex: 1 },
  agree: { paddingTop: space(3) },
  shutter: { width: SHUTTER, height: SHUTTER, borderRadius: SHUTTER / 2, borderWidth: 4, borderColor: color.black, alignItems: 'center', justifyContent: 'center' },
  shutterPressed: { opacity: 0.6 },
  shutterIn: { width: SHUTTER - 16, height: SHUTTER - 16, borderRadius: (SHUTTER - 16) / 2, backgroundColor: color.shutter },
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
