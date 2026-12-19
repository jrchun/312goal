import { Redirect, router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { Label, Notice } from './Form';
import { Rule } from './Rule';
import { GoalGrid } from './GoalGrid';
import { Mochi } from './Mochi';
import { RunningFairy } from './RunningFairy';
import { Screen } from './Screen';
import { useGuestStart } from '../lib/guestStart';
import { funnelStep, funnelView } from '../lib/funnel';
import { feedTime } from '../lib/feed';
import { toAvatar } from '../lib/mochi';
import { usePulse } from '../lib/pulse';
import { nextRoute, useSession } from '../lib/session';
import { useHydrated } from '../lib/useHydrated';
import { useScreenFocused } from '../lib/useScreenFocused';
import { fitHeadline } from '../lib/fit';
import { BRAND } from '../copy/components';
import { T as HOME } from '../copy/home';
import { SIGNUP as T } from '../copy/signup';
import { color, font, layout, mochi as mochiSize, space, type } from '../theme';

/**
 * 웹 첫 화면 (/): "했냐?"에 답하게 해서 두 길로 (사용자 결정 2026-12-19, 오퍼스 만들기·평가 반복 4판).
 * [했다. 한 장 올리기] = 이 기기에 이름 없는 계정 → 바로 카메라(동의 한 줄 → 올리기 → 완료 화면에서 이름 한 칸).
 * [아직. 이따 할 거다] = /later(이름 먼저 → 친구 부르기). 방금 한 사람(최근 이틀)이 없으면 달리는 캐릭터.
 * 이미 로그인했으면 갈 곳으로. 토스판: src/toss/components/Landing.tsx (웹 → 토스 안내 없음, 2026-12-13)
 */
export function Landing() {
  const s = useSession();
  const focused = useScreenFocused();
  const hydrated = useHydrated();
  const { start, busy, error } = useGuestStart();
  const pulse = usePulse();
  // 이탈 기록(2026-12-16 사용자 요청): 로그인 안 한 사람만(회원은 바로 갈 곳으로 간다)
  useEffect(() => {
    if (hydrated && !s.loading && !s.session) funnelView('home');
  }, [hydrated, s.loading, s.session]);
  if (focused && !s.loading && s.session && !busy) return <Redirect href={nextRoute(s) as never} />;
  const recent = hydrated ? pulse?.recent ?? [] : [];
  return (
    <Screen>
      <View style={styles.top}>
        <Pressable accessibilityRole="link" hitSlop={8} style={styles.restore} onPress={() => {
            funnelStep('restore');
            router.push('/restore');
          }}>
          <Text style={type.caption}>{T.restore}</Text>
        </Pressable>
      </View>
      <Text style={[type.headline, styles.headline, fitHeadline(BRAND)]} adjustsFontSizeToFit numberOfLines={1}>
        {BRAND}
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>{T.landingLine}</Text>
      <GoalGrid style={styles.goal} />
      {recent.length ? (
        <View style={styles.recent}>
          <View style={styles.head}>
            <Label>{T.recentHead}</Label>
            {pulse?.week_total ? <Text style={type.caption}>{T.weekTotal(pulse.week_total)}</Text> : null}
          </View>
          {recent.map((r, i) => (
            <View key={`${r.at}-${i}`} style={styles.row}>
              <Mochi avatar={toAvatar(r.mochi)} exercise={r.exercise} size={mochiSize.rank} />
              <Text style={[type.caption, styles.rowText]} numberOfLines={1}>
                <Text style={font.bodyBold}>{r.name}</Text>
                {HOME.recentLine(r.exercise ? HOME.exercise[r.exercise] ?? null : null)}
              </Text>
              <Text style={type.caption}>{feedTime(r.at)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <RunningFairy compact />
      )}
      <View style={styles.actions}>
        <Notice tone="error">{error}</Notice>
        <Button label={T.did} onPress={() => start('/checkin')} busy={s.loading || busy} />
        <Button variant="secondary" label={T.notYet} disabled={busy} onPress={() => {
            funnelStep('login');
            router.push('/later');
          }} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingTop: space(2) },
  restore: { minHeight: layout.minTouch, justifyContent: 'center' },
  headline: { color: color.red, paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(4) },
  goal: { marginTop: space(4) },
  recent: { paddingTop: space(4), gap: 2 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: space(6) },
  row: { flexDirection: 'row', gap: space(3), alignItems: 'center', minHeight: 36 },
  rowText: { flex: 1, color: color.black },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(5), paddingBottom: space(4) },
});
