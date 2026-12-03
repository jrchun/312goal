import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Label, Notice } from '../components/Form';
import { Mochi } from '../components/Mochi';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { submitCheckin } from '../lib/checkin';
import { errorMessage } from '../lib/errors';
import { EXERCISES, type Exercise, toAvatar } from '../lib/mochi';
import { pickPhoto, preparePhoto } from '../lib/photo';
import { getPref, setPref } from '../lib/prefs';
import { nextRoute, useSession } from '../lib/session';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, font, layout, line, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

const PUBLIC_PREF = 'checkin-photo-public';

/**
 * 인증샷 올리기: 오늘 한 운동 고르기(모찌 4가지) + 사진 공개 여부 → 지금 찍기(기본) / 앨범 → 날짜 판정 → 인증 완료 화면.
 * 운동은 인증마다 새로 고른다(사용자 결정 2026-12-03). 사진 공개는 처음엔 "모찌만", 그 뒤로는 마지막 선택을 기억.
 */
export default function Checkin() {
  const s = useSession();
  const { membership, session, profile } = s;
  const focused = useScreenFocused();
  const avatar = useMemo(() => toAvatar(profile?.mochi), [profile?.mochi]);
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [photoPublic, setPhotoPublic] = useState(() => getPref(PUBLIC_PREF) === '1');
  const [busy, setBusy] = useState<'camera' | 'album' | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState('');

  // 로그인·그룹 없이 주소로 바로 들어오면 갈 곳으로 보낸다 (버튼이 아무 반응 없던 문제)
  if (focused && !s.loading && (!session || !membership)) return <Redirect href={nextRoute(s) as never} />;

  const choosePublic = (v: boolean) => {
    setPhotoPublic(v);
    setPref(PUBLIC_PREF, v ? '1' : '0');
  };

  const go = async (mode: 'camera' | 'album') => {
    if (!membership || !session) return;
    if (!exercise) {
      setError(T.pickExercise);
      return;
    }
    setError('');
    let file: File | null = null;
    try {
      file = await pickPhoto(mode);
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(null));
      return;
    }
    if (!file) return; // 고르기 취소
    setBusy(mode);
    try {
      const photo = await preparePhoto(file, mode).catch(() => {
        throw new Error('PHOTO_UNREADABLE');
      });
      setPreview(photo.previewUrl);
      await submitCheckin(membership.group.id, session.user.id, photo, { exercise, photoPublic });
      router.replace('/checkin-done');
    } catch (e) {
      setError(errorMessage(e));
      setPreview(null); // 거절된 사진은 내린다
      setBusy(null);
    }
  };

  return (
    <Screen>
      <Text style={styles.title}>{T.title}</Text>
      <Rule />
      {preview ? (
        <View style={styles.previewBox}>
          <Image source={{ uri: preview }} style={styles.preview} resizeMode="cover" />
        </View>
      ) : (
        <>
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
                  <Mochi avatar={avatar} exercise={e} />
                  <Text style={[styles.tileText, on && styles.tileTextOn]}>{T.exercise[e]}</Text>
                </Pressable>
              );
            })}
          </View>

          <Label>{T.photoLabel}</Label>
          <View style={styles.seg}>
            {[false, true].map((v) => {
              const on = photoPublic === v;
              return (
                <Pressable
                  key={String(v)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => choosePublic(v)}
                  style={[styles.segItem, on ? styles.segOn : styles.segOff]}
                >
                  <Text style={[type.label, { color: on ? color.cream : color.black }]}>{v ? T.photoPublic : T.photoPrivate}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[type.caption, styles.note]}>{photoPublic ? T.photoPublicNote : T.photoPrivateNote}</Text>
          <Text style={[type.sentence, styles.sentence]}>{T.rule}</Text>
        </>
      )}
      <View style={styles.actions}>
        <Notice tone="error">{error}</Notice>
        {busy ? <Notice>{T.uploading}</Notice> : null}
        <Button label={T.camera} onPress={() => go('camera')} busy={busy === 'camera'} disabled={!!busy} />
        <Button variant="secondary" label={T.album} onPress={() => go('album')} busy={busy === 'album'} disabled={!!busy} />
        <Button variant="text" label={T.close} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 56, lineHeight: 60, color: color.black, paddingTop: space(4), paddingBottom: space(2) },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(4) },
  tiles: { flexDirection: 'row', gap: space(2), paddingTop: space(2), paddingBottom: space(4) },
  tile: { flex: 1, alignItems: 'center', paddingBottom: space(1), borderWidth: line.box, borderRadius: radius.button, overflow: 'hidden' },
  tileOff: { borderColor: 'transparent', backgroundColor: color.mochiBg },
  tileOn: { borderColor: color.red, backgroundColor: color.mochiBg },
  tileText: { ...font.bodySemi, fontSize: 13, color: color.black },
  tileTextOn: { ...font.bodyBold, color: color.textRed },
  seg: { flexDirection: 'row', gap: space(2), paddingTop: space(2) },
  segItem: { flex: 1, minHeight: layout.minTouch, alignItems: 'center', justifyContent: 'center', borderWidth: line.box, borderColor: color.black, borderRadius: radius.button },
  segOn: { backgroundColor: color.black },
  segOff: { backgroundColor: color.surface },
  note: { paddingTop: space(2) },
  sentence: { color: color.black, paddingTop: space(3) },
  previewBox: { marginTop: space(5), borderWidth: 2, borderColor: color.black },
  preview: { width: '100%', aspectRatio: 3 / 4 },
  actions: { marginTop: 'auto', gap: space(3), paddingVertical: space(5) },
});
