import { Redirect, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { Rule } from './Rule';
import { RunningFairy } from './RunningFairy';
import { Screen } from './Screen';
import { nextRoute, useSession } from '../lib/session';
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
  if (focused && !s.loading && s.session) return <Redirect href={nextRoute(s) as never} />;
  const start = () => router.push('/login?next=/create-group' as never);

  return (
    <Screen>
      <Text style={[type.headline, styles.headline, fitHeadline(BRAND)]} adjustsFontSizeToFit numberOfLines={1}>
        {BRAND}
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        친구끼리 운동 인증.{'\n'}사진 한 장이면 끝.{'\n'}안 하면 단톡방에서 찔린다.
      </Text>
      <RunningFairy />
      <View style={styles.actions}>
        <Button label="우리 그룹 만들기" onPress={start} busy={s.loading} />
        <Button variant="text" label="나 이미 있어. 내 기록 찾기" onPress={() => router.push('/restore')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headline: { color: color.red, paddingTop: space(8), paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(4) },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(5), paddingBottom: space(4) },
});
