import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { Notice } from './Form';
import { Rule } from './Rule';
import { RunningFairy } from './RunningFairy';
import { Screen } from './Screen';
import { registerDevice } from '../lib/device-auth';
import { funnelStep, funnelView } from '../lib/funnel';
import { nextRoute, useSession } from '../lib/session';
import { useHydrated } from '../lib/useHydrated';
import { useScreenFocused } from '../lib/useScreenFocused';
import { fitHeadline } from '../lib/fit';
import { BRAND } from '../copy/components';
import { NAME } from '../copy/start';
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // 이탈 기록(2026-12-16 사용자 요청): 로그인 안 한 사람만(회원은 바로 갈 곳으로 간다)
  useEffect(() => {
    if (hydrated && !s.loading && !s.session) funnelView('home');
  }, [hydrated, s.loading, s.session]);
  if (focused && !s.loading && s.session && !busy) return <Redirect href={nextRoute(s) as never} />;
  // 바로 가입시키지 않는다(사용자 결정 2026-12-17): 이 기기에 이름 없는 계정만 만들고 캐릭터 → 목표 → 홈으로.
  // 이름·약관은 첫 사진을 올릴 때(NameSheet), 비밀번호는 나중에.
  const start = async () => {
    funnelStep('start');
    setBusy(true);
    setError('');
    try {
      await registerDevice({ family: '', given: '' });
      await s.refresh();
      router.replace('/create-group' as never);
    } catch {
      setError(NAME.startFailed);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={[type.headline, styles.headline, fitHeadline(BRAND)]} adjustsFontSizeToFit numberOfLines={1}>
        {BRAND}
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        운동하고 사진 한 장이면 끝.{'\n'}혼자 시작해도 된다.{'\n'}친구 오면 서로 찌른다.
      </Text>
      <RunningFairy />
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
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(5), paddingBottom: space(4) },
});
