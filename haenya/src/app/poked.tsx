import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { Screen } from '../components/Screen';
import { nextRoute, profileComplete, useSession } from '../lib/session';
import { signedUrls, thumbOf } from '../lib/photos';
import { supabase } from '../lib/supabase';
import { useScreenFocused } from '../lib/useScreenFocused';
import { fitHeadline, useHeadlineWidth } from '../lib/fit';
import { color, layout, radius, space, type } from '../theme';
import { T } from '../copy/poked';

type Poker = { user_id: string; name: string; date: string };
type Side = {
  user_id: string; name: string; is_me: boolean;
  week_count: number; weekly_goal: number | null; season_count: number; season_goal: number; last_check_date: string | null;
};
type View_ = { today: string; pokers: Poker[]; from: string | null; photos: { path: string; date: string }[]; board: Side[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dayLabel = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

/**
 * 찌르기 알림을 누르면 열리는 화면 (사용자 요청 2026-12-09). 토스 링크 intoss://haenya?poked=<찌른 사람 id> → 첫 화면이 여기로.
 * 찌른 사람의 최근 인증샷(찌르려면 그날 인증해야 해서 보통 오늘 사진이 맨 앞) + 그 사람과 나의 이번 주·올해 비교.
 * 데이터는 DB poke_view 하나. 최근 7일 안에 여러 명이 찔렀으면 위에서 사람을 바꿔 볼 수 있다.
 */
export default function Poked() {
  const s = useSession();
  const focused = useScreenFocused();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [pick, setPick] = useState<string | null>(typeof from === 'string' && UUID.test(from) ? from : null);
  const [data, setData] = useState<View_ | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [big, setBig] = useState(0);
  const [error, setError] = useState('');
  const headW = useHeadlineWidth();
  const ready = !s.loading && !!s.session && profileComplete(s) && !!s.membership;

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    (async () => {
      const { data: v, error: e } = await supabase.rpc('poke_view', { p_from: pick });
      if (!alive) return;
      if (e || !v) {
        setError(T.failed);
        return;
      }
      const view = v as View_;
      setError('');
      setData(view);
      setBig(0);
      // 맨 앞(보통 오늘) 사진은 원본, 나머지는 작은 사진
      const paths = view.photos.map((p, i) => (i === 0 ? p.path : thumbOf(p.path)));
      const got = await signedUrls(paths);
      if (alive) setUrls(got);
    })();
    return () => {
      alive = false;
    };
  }, [ready, pick]);

  if (focused && !s.loading && (!s.session || !profileComplete(s) || !s.membership)) return <Redirect href={nextRoute(s) as never} />;

  const poker = data?.pokers.find((p) => p.user_id === data.from) ?? null;
  const me = data?.board.find((b) => b.is_me) ?? null;
  const them = data?.board.find((b) => !b.is_me) ?? null;
  const doneToday = !!me && me.last_check_date === data?.today;
  const shown = data?.photos[big];
  const bigUrl = shown ? urls[big === 0 ? shown.path : thumbOf(shown.path)] : undefined;
  const headText = !data ? ' ' : poker ? T.head(poker.name) : T.headNone;

  const footer = data ? (
    doneToday
      ? <Button variant="secondary" label={T.home} onPress={() => router.replace('/home')} />
      : <Button label={T.checkin} onPress={() => router.push('/checkin')} />
  ) : undefined;

  return (
    <Screen footer={footer}>
      <View style={styles.top}>
        <Text style={[type.headline, styles.headline, fitHeadline(headText, type.headline.fontSize, headW)]} numberOfLines={1}>
          {headText}
        </Text>
        <Text style={[type.sentence, styles.sentence]}>
          {!data ? ' ' : !poker ? T.noneLine : poker.date === data.today ? T.askedToday : T.askedOn(dayLabel(poker.date))}
        </Text>
      </View>
      <Notice tone="error">{error}</Notice>

      {data && data.pokers.length > 1 ? (
        <View style={styles.chips}>
          {data.pokers.map((p) => {
            const on = p.user_id === data.from;
            return (
              <Pressable key={p.user_id} onPress={() => setPick(p.user_id)} style={[styles.chip, on && styles.chipOn]} hitSlop={4}>
                <Text style={[type.label, { color: color.black }]}>{p.name}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {data && poker ? (
        data.photos.length ? (
          // 사진을 누르면 다음 장 (최근 4장)
          <Pressable style={styles.bigBox} onPress={() => setBig((i) => (i + 1) % data.photos.length)} disabled={data.photos.length < 2}>
            {bigUrl ? <Image source={{ uri: bigUrl }} style={styles.bigImg} resizeMode="cover" /> : null}
            <Text style={[type.caption, styles.stamp]}>
              {shown!.date === data.today ? T.today : dayLabel(shown!.date)}
              {data.photos.length > 1 ? ` · ${big + 1}/${data.photos.length}` : ''}
            </Text>
          </Pressable>
        ) : (
          <Text style={[type.caption, styles.sentence]}>{T.noPhoto}</Text>
        )
      ) : null}

      {me && them ? (
        <View style={styles.card}>
          {me.weekly_goal != null ? (
            <Compare title={T.week} rows={[[them.name, them.week_count, them.weekly_goal ?? 0], [T.me, me.week_count, me.weekly_goal]]} />
          ) : null}
          {me.weekly_goal != null ? <View style={styles.divider} /> : null}
          <Compare title={T.year} rows={[[them.name, them.season_count, them.season_goal], [T.me, me.season_count, me.season_goal]]} />
        </View>
      ) : null}
    </Screen>
  );
}

/** 두 사람 막대 비교: 이름 · 막대 · n/목표 */
function Compare({ title, rows }: { title: string; rows: [string, number, number][] }) {
  return (
    <View style={styles.compare}>
      <Text style={[type.label, { color: color.black }]}>{title}</Text>
      {rows.map(([name, n, goal], i) => (
        <View key={i} style={styles.row}>
          <Text style={[type.caption, styles.name]} numberOfLines={1}>{name}</Text>
          <View style={styles.bar}>
            <View style={[styles.fill, i === 1 ? styles.fillMe : null, { width: `${goal > 0 ? Math.min(1, n / goal) * 100 : 0}%` }]} />
          </View>
          <Text style={[type.caption, styles.num]}>{n}/{goal}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: space(6), gap: space(2) },
  headline: { color: color.black },
  sentence: { color: color.black },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2), paddingTop: space(4) },
  chip: {
    minHeight: layout.minTouch, paddingHorizontal: space(4), justifyContent: 'center',
    borderRadius: radius.button, backgroundColor: color.surface, borderWidth: 2, borderColor: color.surface,
  },
  chipOn: { borderColor: color.black },
  bigBox: { marginTop: space(4), width: '100%', aspectRatio: 16 / 10, borderRadius: radius.photo, overflow: 'hidden', backgroundColor: color.surface },
  bigImg: { width: '100%', height: '100%' },
  stamp: {
    position: 'absolute', left: space(2), bottom: space(2), color: color.paper, backgroundColor: color.ink,
    paddingHorizontal: space(2), paddingVertical: 2, borderRadius: radius.check, overflow: 'hidden',
  },
  card: { marginTop: space(3), marginBottom: space(4), backgroundColor: color.surface, borderRadius: radius.card, padding: space(4), gap: space(3) },
  compare: { gap: space(2) },
  divider: { height: 1, backgroundColor: color.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  name: { width: 64, color: color.black },
  bar: { flex: 1, height: 8, borderRadius: 4, backgroundColor: color.line, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: color.gray },
  fillMe: { backgroundColor: color.black },
  num: { width: 56, textAlign: 'right', color: color.black },
});
