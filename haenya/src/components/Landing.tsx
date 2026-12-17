import { Redirect, router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { Notice } from './Form';
import { Rule } from './Rule';
import { GoalGrid } from './GoalGrid';
import { RunningFairy } from './RunningFairy';
import { Screen } from './Screen';
import { useGuestStart } from '../lib/guestStart';
import { funnelStep, funnelView } from '../lib/funnel';
import { nextRoute, useSession } from '../lib/session';
import { useHydrated } from '../lib/useHydrated';
import { useScreenFocused } from '../lib/useScreenFocused';
import { fitHeadline } from '../lib/fit';
import { BRAND } from '../copy/components';
import { color, space, type } from '../theme';

/**
 * 웹 첫 화면 (/): 토스판 첫 화면과 같은 모양(사용자 결정 2026-12-13: 웹이 기준, 디자인은 토스판 구조로 맞춘다).
 * 큰 이름 → 세 줄 소개 → 달리는 기본 요정 → 아래쪽 주 버튼. 이미 로그인했으면 갈 곳으로 보낸다. 토스판: src/toss/components/Landing.tsx
 * 웹 → 토스로 옮기라는 안내는 없앴다(2026-12-13 사용자 결정. 예전 2026-12-07 "웹으로 온 사람을 토스로"를 바꿈).
 */
export function Landing() {
  const s = useSession();
  const focused = useScreenFocused();
  const hydrated = useHydrated();
  // 바로 가입시키지 않는다(사용자 결정 2026-12-17): 이름 없는 계정만 만들고 캐릭터 → 홈. 이름·약관은 첫 사진 올릴 때
  const { start, busy, error } = useGuestStart();
  // 이탈 기록(2026-12-16 사용자 요청): 로그인 안 한 사람만(회원은 바로 갈 곳으로 간다)
  useEffect(() => {
    if (hydrated && !s.loading && !s.session) funnelView('home');
  }, [hydrated, s.loading, s.session]);
  if (focused && !s.loading && s.session && !busy) return <Redirect href={nextRoute(s) as never} />;
  return (
    <Screen>
      <Text style={[type.headline, styles.headline, fitHeadline(BRAND)]} adjustsFontSizeToFit numberOfLines={1}>
        {BRAND}
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        운동하고 사진 한 장이면 끝.{'\n'}일주일에 세 번만 하면 된다.
      </Text>
      {/* 목표 설명을 첫 화면에 합쳤다(사용자 2026-12-17: 첫 화면이 2개면 이탈만 높인다). 따로 있던 /goal은 초대받은 사람만 */}
      <GoalGrid style={styles.goal} />
      <RunningFairy compact />
      <View style={styles.actions}>
        <Notice tone="error">{error}</Notice>
        <Button label="혼자 시작하기" onPress={start} busy={s.loading || busy} />
        <Button variant="text" label="나 이미 있어. 내 기록 찾기" onPress={() => {
            funnelStep('restore');
            router.push('/restore');
          }} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headline: { color: color.red, paddingTop: space(8), paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(4) },
  goal: { marginTop: space(4) },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(5), paddingBottom: space(4) },
});
