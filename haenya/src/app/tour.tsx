import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Label } from '../components/Form';
import { HomeProgress } from '../components/HomeProgress';
import { RankRow } from '../components/RankRow';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { TopBar } from '../components/TopBar';
import { addDays, checkDate, weekName, weekStart } from '../lib/dates';
import { feedText, type FeedEvent } from '../lib/feed';
import type { Avatar, Exercise } from '../lib/mochi';
import { track } from '../lib/track';
import { useHydrated } from '../lib/useHydrated';
import { color, font, home, radius, space, type } from '../theme';
import { T } from '../copy/tour';

/**
 * 로그인 전 둘러보기 (/tour, 2026-12-11 토스 피드백: "로그인·동의 없이도 앱을 둘러볼 수 있게").
 * 예시 그룹의 홈을 그대로 보여 준다(요정·잔디·찌르기·순위·소식). 데이터는 전부 화면 안 예시 값 — DB를 읽지 않는다.
 * 어느 버튼을 눌러도 /login(이름·약관)으로 간다. 토스판은 이름을 아직 안 정한 사람이 첫 화면(/)에서 여기로 온다.
 */
const PEOPLE: { name: string; avatar: Avatar; exercise: Exercise | null; week: number; silent?: number }[] = [
  { name: '고은', avatar: { skin: 'porcelain', hair: 'f_bob', hairColor: 'dark_brown', wall: 'mint' }, exercise: 'yoga', week: 3 },
  { name: T.me, avatar: { skin: 'light', hair: 'f_ponytail', hairColor: 'black', wall: 'pink' }, exercise: 'run', week: 2 },
  { name: '지훈', avatar: { skin: 'tan', hair: 'm_short_crop', hairColor: 'black', wall: 'sky' }, exercise: 'strength', week: 1 },
  { name: '태오', avatar: { skin: 'light', hair: 'm_spiky', hairColor: 'brown', wall: 'yellow' }, exercise: null, week: 0, silent: 5 },
];
const ME = PEOPLE[1];

/** 예시 잔디: 최근 12주 동안 띄엄띄엄, 이번 주는 어제·오늘 두 번 (숫자 2/3·말풍선 "2일 연속"과 맞춤) */
function sampleDays(today: string): string[] {
  const week = weekStart(today);
  const out = [addDays(today, -1), today];
  for (let i = 2; i < home.grassWeeks * 7; i++) {
    const d = addDays(today, -i);
    const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    if (d < week && r > 0.6) out.push(d);
  }
  return out;
}

function ev(id: number, kind: string, minutesAgo: number, data: FeedEvent['data']): FeedEvent {
  return { id, kind, actor: null, target: null, data, created_at: new Date(Date.now() - minutesAgo * 60000).toISOString() };
}

export default function Tour() {
  // 주차 글자는 화면이 뜬 뒤에만(미리 만든 HTML은 빌드한 주 기준이라 주가 바뀌면 #418, 2026-12-12)
  const hydrated = useHydrated();
  const today = checkDate();
  const days = useMemo(() => sampleDays(today), [today]);
  const news = useMemo(
    () => [
      ev(1, 'checkin', 25, { actor_name: T.me, exercise: 'run', weekly_goal: 3, week_count: 2 }),
      ev(2, 'nudge', 70, { actor_name: '고은', target_name: '지훈', week_nudged: 1 }),
      ev(3, 'silence', 180, { target_name: '태오', days: 5 }),
    ].map((e) => feedText(e)?.text ?? ''),
    [],
  );
  const start = (from: string) => {
    track('tour_start', { from });
    router.push('/login');
  };
  const notYet = PEOPLE.filter((p) => p !== ME && p.week < 3).map((p) => p.name);

  return (
    <Screen
      footer={
        <>
          <Text style={[type.caption, styles.center]}>{T.startNote}</Text>
          <Button label={T.start} onPress={() => start('footer')} />
        </>
      }
    >
      <View style={styles.tag}>
        <Text style={[type.caption, { color: color.black }]}>{T.tag}</Text>
      </View>
      <TopBar left={T.group} right={hydrated ? weekName(today) : ''} />
      <Text style={[type.headline, styles.headline]} numberOfLines={1}>{T.headline}</Text>
      <Rule />
      <HomeProgress
        loaded
        annual={false}
        avatar={ME.avatar}
        exercise={ME.exercise}
        bubble={T.bubble}
        days={days}
        count={ME.week}
        goal={3}
        sentence={T.sentence}
        caption={T.caption}
      />
      <View style={styles.cta}>
        <View style={styles.ctaPair}>
          <View style={styles.ctaHalf}><Button label={T.upload} variant="secondary" arrow={false} onPress={() => start('checkin')} /></View>
          <View style={styles.ctaHalf}><Button label={T.poke} variant="secondary" arrow={false} onPress={() => start('poke')} /></View>
        </View>
        <Text style={[type.caption, { color: color.black }]}>
          {T.notYetHead}
          <Text style={styles.names}>{notYet.join('·')}</Text>
          {T.notYetTail}
        </Text>
      </View>
      <Rule />
      <View style={styles.sectionHead}><Label>{T.rank}</Label></View>
      {PEOPLE.map((p, i) => (
        <RankRow
          key={p.name}
          rank={i + 1}
          name={p.name}
          value={T.times(p.week, 3)}
          isMe={p === ME}
          daysSilent={p.silent}
          mochi={{ avatar: p.avatar, exercise: p.exercise }}
          onPoke={() => start('poke-row')}
        />
      ))}
      <Pressable accessibilityRole="button" onPress={() => start('feed')} style={styles.news}>
        <Rule />
        <View style={styles.sectionHead}><Label>{T.feed}</Label></View>
        {news.map((t) => (
          <Text key={t} style={[type.caption, { color: color.black }]} numberOfLines={1}>{t}</Text>
        ))}
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tag: { alignSelf: 'flex-start', marginTop: space(3), paddingHorizontal: space(3), paddingVertical: space(1), backgroundColor: color.surface, borderRadius: radius.button },
  headline: { color: color.red, fontSize: home.headline, lineHeight: home.headline * 0.85, paddingTop: home.headlineTop, paddingBottom: space(1) },
  cta: { paddingTop: space(2), paddingBottom: space(3), gap: space(1) },
  ctaPair: { flexDirection: 'row', gap: space(2) },
  ctaHalf: { flex: 1 },
  names: { ...font.bodyBold, color: color.black },
  sectionHead: { flexDirection: 'row', alignItems: 'center', minHeight: space(6) },
  news: { paddingTop: space(2), paddingBottom: space(3), gap: 2 },
  center: { textAlign: 'center' },
});
