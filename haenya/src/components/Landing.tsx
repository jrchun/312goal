import { Redirect, router } from 'expo-router';
import { useEffect, useRef } from 'react';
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
 * 웹 첫 화면 (/): 보여주지 않고 바로 홈으로 (사용자 결정 2026-12-19 밤 "그냥 첫화면 없애자").
 * 처음 온 사람 → 이 기기에 이름 없는 계정을 저절로 만들고 홈. 그동안은 이름 + 달리는 캐릭터만.
 * 운동하고 [인증샷 올리기] → 동의 한 줄 → 올리기 → 완료 화면에서 이름 한 칸. 기존 회원 되찾기는 손님 홈의 [내 기록 찾기].
 * 검색 로봇·링크 미리보기·자동 브라우저(?test=1 없으면)는 계정을 만들지 않고 예전 첫 화면을 본다. 만들기가 실패해도 예전 화면 + [시작하기].
 * 이미 로그인했으면 갈 곳으로. 토스판: src/toss/components/Landing.tsx (웹 → 토스 안내 없음, 2026-12-13)
 */
export function Landing() {
  const s = useSession();
  const focused = useScreenFocused();
  const hydrated = useHydrated();
  const { start, busy, error } = useGuestStart();
  const pulse = usePulse();
  const tried = useRef(false);
  const bot = hydrated && isBot();
  // 이탈 기록(2026-12-16 사용자 요청): 로그인 안 한 사람만(회원은 바로 갈 곳으로 간다)
  useEffect(() => {
    if (hydrated && !s.loading && !s.session) funnelView('home');
  }, [hydrated, s.loading, s.session]);
  // 첫 화면 없이 바로 시작 (한 번만. 실패하면 아래 예전 화면의 [시작하기])
  useEffect(() => {
    if (!hydrated || !focused || s.loading || s.session || bot || tried.current) return;
    tried.current = true;
    start('/home');
  }, [hydrated, focused, s.loading, s.session, bot]); // eslint-disable-line react-hooks/exhaustive-deps
  if (focused && !s.loading && s.session && !busy) return <Redirect href={nextRoute(s) as never} />;
  if (!bot && !error) {
    return (
      <Screen>
        <View style={styles.splash}>
          <Text style={[type.headline, styles.headline, fitHeadline(BRAND)]} adjustsFontSizeToFit numberOfLines={1}>
            {BRAND}
          </Text>
          <RunningFairy compact />
        </View>
      </Screen>
    );
  }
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
        <Button label={T.start} onPress={() => start('/home')} busy={s.loading || busy} />
      </View>
    </Screen>
  );
}

/** 계정을 만들면 안 되는 방문: 검색·미리보기 로봇, 자동 테스트 브라우저(사람이 테스트할 땐 ?test=1 → funnel.ts가 표시) */
function isBot(): boolean {
  try {
    if (/bot|crawl|spider|slurp|preview|scrap|facebookexternalhit|Yeti|Daum|Kakaotalk-scrap|Lighthouse/i.test(navigator.userAgent)) {
      return true;
    }
    if (navigator.webdriver !== true) return false;
    if (new URLSearchParams(location.search).get('test') === '1') localStorage.setItem('haenya-test', '1');
    return localStorage.getItem('haenya-test') !== '1';
  } catch {
    return false;
  }
}

const styles = StyleSheet.create({
  splash: { flex: 1, justifyContent: 'center', paddingBottom: space(10) },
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
