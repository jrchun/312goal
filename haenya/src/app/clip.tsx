import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { useCache } from '../lib/cache';
import { buildClipInput, ClipHandle, mountClip, saveClip } from '../lib/clip';
import { checkDate, weekName, weekStart } from '../lib/dates';
import { displayName, nextRoute, profileComplete, useSession } from '../lib/session';
import { loadMyTab, MyTab, myKey } from '../lib/tabData';
import { useHydrated } from '../lib/useHydrated';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, layout, space, type } from '../theme';
import { T } from '../copy/clip';

/**
 * 내 영상 — 올해 인증샷을 한 번에 (사용자 요청 2026-11-24). 2026-12-04~ 바로 mp4로 구워서 바로 저장.
 * `/clip?week=YYYY-MM-DD`(그 주 월요일) = 그 주 영상(홈 월요일 결산 "내 지난주 영상").
 * 주소 값은 미리 만든 HTML에 없어서 useHydrated 뒤에만 읽는다(#418).
 */
export default function Clip() {
  const s = useSession();
  const focused = useScreenFocused();
  const group = s.membership?.group;
  const uid = s.session?.user.id;
  const data = useCache<MyTab>(group && uid ? myKey(group.id, uid) : null);
  const box = useRef<unknown>(null);
  const handle = useRef<ClipHandle | null>(null);
  const [state, setState] = useState<'loading' | 'playing' | 'done'>('loading');
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [blob, setBlob] = useState<Blob | null | undefined>(undefined); // undefined = 아직 녹화 중
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [baking, setBaking] = useState<[number, number] | null>(null);
  const hydrated = useHydrated();
  const params = useLocalSearchParams<{ week?: string }>();
  const week = hydrated && typeof params.week === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.week) ? weekStart(params.week) : null;

  useEffect(() => {
    if (group && uid) loadMyTab(group.id, uid).catch(() => undefined);
  }, [group, uid]);

  const input = useMemo(() => {
    if (!data || !group || !hydrated) return null;
    return buildClipInput({
      name: displayName(s.profile),
      groupName: group.name,
      year: data.stats?.season_year ?? Number(checkDate().slice(0, 4)),
      total: data.stats?.season_count ?? 0,
      goal: data.stats?.season_goal ?? s.membership?.season_goal ?? null,
      photos: data.photos,
      urls: data.urls,
      week: week ? { start: week, label: weekName(week), weeklyGoal: group.weekly_goal ?? null } : undefined,
    });
    // 사진 목록이 바뀔 때만 다시 만든다 (뒤에서 새로 받아도 재생이 끊기지 않게)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!data, group?.id, hydrated, week]);

  useEffect(() => {
    if (!input || !input.photos.length || !box.current) return;
    handle.current = mountClip(box.current, input, {
      state: setState,
      progress: (a, b) => setProgress([a, b]),
      recorded: setBlob,
      baking: (a, b) => setBaking([a, b]),
    });
    return () => handle.current?.destroy();
  }, [input]);

  if (focused && !s.loading && (!s.session || !profileComplete(s) || !group)) return <Redirect href={nextRoute(s) as never} />;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const save = async () => {
    if (!blob || !input) return;
    setSaving(true);
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
    const r = await saveClip(blob, `haenya-${week ?? input.year}.${ext}`).catch(() => 'cancelled' as const);
    setSaving(false);
    if (r === 'kakao') setNotice(T.kakao);
    else if (r === 'downloaded') setNotice(T.downloaded);
    else if (r === 'shared') setNotice(T.shared);
  };

  const empty = data && input && !input.photos.length;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.column}>
        <View style={styles.top}>
          <Text style={[type.label, { color: color.black }]}>{input?.kind === 'week' ? T.headWeek(input.weekLabel ?? '') : T.head(input?.year ?? '')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={T.close} hitSlop={12} onPress={close} style={styles.x}>
            <Text style={[type.sentence, { color: color.black }]}>✕</Text>
          </Pressable>
        </View>

        {empty ? (
          <View style={styles.empty}>
            <Text style={[type.progress, { color: color.black }]}>{T.zero}</Text>
            <Text style={[type.sentence, { color: color.black }]}>{input?.kind === 'week' ? T.noWeekPhotos : T.noPhotos}</Text>
            <Button label={T.upload} onPress={() => router.replace('/checkin')} />
          </View>
        ) : (
          <>
            <View style={styles.stage}>
              <View ref={box as never} style={styles.video} />
            </View>
            <View style={styles.bottom}>
              {Platform.OS !== 'web' ? (
                <Text style={[type.sentence, { color: color.black }]}>{T.webOnly}</Text>
              ) : state === 'loading' ? (
                <Text style={[type.sentence, { color: color.black }]}>
                  {baking ? T.baking(baking[0], baking[1]) : T.loading(progress[0], progress[1] || input?.photos.length || 0)}
                </Text>
              ) : blob ? (
                // 바로 구운 영상: 재생 중에도 바로 저장
                <>
                  <Button label={T.save} onPress={save} busy={saving} />
                  <Button label={T.replay} variant="secondary" arrow={false} onPress={() => handle.current?.replay()} />
                </>
              ) : state === 'playing' ? (
                <Text style={[type.sentence, { color: color.black }]}>
                  {input ? T.playing(input.photos.length) : ''}
                </Text>
              ) : (
                <>
                  {blob !== null ? (
                    <Button label={T.save} onPress={save} busy={saving || blob === undefined} />
                  ) : (
                    <Text style={[type.sentence, { color: color.black }]}>{T.cantSave}</Text>
                  )}
                  <Button label={T.replay} variant="secondary" arrow={false} onPress={() => handle.current?.replay()} />
                </>
              )}
              {notice ? <Notice>{notice}</Notice> : null}
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.cream },
  column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: layout.minTouch },
  x: { minWidth: layout.minTouch, minHeight: layout.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 0 },
  video: { height: '100%', maxWidth: '100%', aspectRatio: 9 / 16, backgroundColor: color.black },
  bottom: { gap: space(2), paddingTop: space(3), paddingBottom: space(3), minHeight: 120, justifyContent: 'flex-end' },
  empty: { flex: 1, justifyContent: 'center', gap: space(4) },
});
