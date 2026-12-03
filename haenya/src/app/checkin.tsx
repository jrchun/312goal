import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type HostInstance, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { CameraBox } from '../components/CameraBox';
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
import { color, font, line, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

const PUBLIC_PREF = 'checkin-photo-public';

/**
 * 인증샷 남기기 (사용자 요청 2026-12-03 다시 짬):
 *  위 = 사이트 안 카메라(`CameraBox`, 직전 내 사진을 흐릿하게 겹침) → 셔터 → 그 자리에 멈춘 사진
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

  return (
    <Screen>
      <Text style={styles.title}>{T.title}</Text>
      <Rule />
      <View style={styles.cam}>
        <CameraBox ghostUrl={ghostUrl} shotUrl={shot?.previewUrl} onShot={(f) => take(f, 'camera')} onFallback={() => pick('camera')} />
      </View>
      {!ghostUrl && !shot ? <Text style={[type.caption, styles.camNote]}>{T.noGhost}</Text> : null}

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
              <Mochi avatar={avatar} exercise={e} size={60} />
              <Text style={[styles.tileText, on && styles.tileTextOn]}>{T.exercise[e]}</Text>
            </Pressable>
          );
        })}
      </View>

      <Check checked={!photoPublic} onToggle={() => choosePublic(!photoPublic)}>{T.hidePhoto}</Check>
      <Text style={[type.caption, styles.note]}>{photoPublic ? T.hideOff : T.hideOn}</Text>

      <View style={styles.actions} ref={bottom}>
        <Notice tone="error">{error}</Notice>
        {busy === 'upload' ? <Notice>{T.uploading}</Notice> : null}
        {shot ? (
          <>
            <Button label={T.upload} onPress={upload} busy={busy === 'upload'} disabled={!!busy} />
            <Button variant="secondary" label={T.retake} onPress={() => setShot(null)} disabled={!!busy} />
          </>
        ) : (
          <Button variant="secondary" label={T.album} onPress={() => pick('album')} busy={busy === 'prepare'} disabled={!!busy} />
        )}
        <Text style={[type.caption, styles.rule]}>{T.rule}</Text>
        <Button variant="text" label={T.close} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 44, lineHeight: 48, color: color.black, paddingTop: space(4), paddingBottom: space(2) },
  cam: { paddingTop: space(3) },
  camNote: { paddingTop: space(2) },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(4) },
  tiles: { flexDirection: 'row', gap: space(2), paddingTop: space(2), paddingBottom: space(2) },
  tile: { flex: 1, alignItems: 'center', paddingTop: space(1), paddingBottom: space(1), borderWidth: line.box, borderRadius: radius.button, overflow: 'hidden', backgroundColor: color.mochiBg },
  tileOff: { borderColor: 'transparent' },
  tileOn: { borderColor: color.red },
  tileText: { ...font.bodySemi, fontSize: 13, color: color.black },
  tileTextOn: { ...font.bodyBold, color: color.textRed },
  note: { paddingLeft: space(9) },
  rule: { textAlign: 'center' },
  actions: { marginTop: 'auto', gap: space(3), paddingTop: space(5), paddingBottom: space(5) },
});
