import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { Notice } from './Form';
import { Rule } from './Rule';
import { SampleCard } from './SampleCard';
import { Screen } from './Screen';
import { nextRoute, useSession } from '../lib/session';
import { useScreenFocused } from '../lib/useScreenFocused';
import { useHydrated } from '../lib/useHydrated';
import { isMobileWeb, openToss } from '../lib/tossMove';
import { color, space, type } from '../theme';

/**
 * 일반 랜딩 (/): 한 줄 소개 + 시작. 이미 로그인했으면 갈 곳으로 보낸다. 토스판: src/toss/components/Landing.tsx
 * 휴대폰이면 주 버튼이 [토스에서 시작하기](사용자 결정 2026-12-07: 웹으로 온 사람을 토스로), 웹 시작은 글자 버튼.
 * 컴퓨터는 토스가 안 열리니 예전처럼 웹이 주 버튼. 휴대폰 판단은 화면이 뜬 뒤에(미리 만든 HTML과 같게 — #418)
 */
export function Landing() {
  const s = useSession();
  const focused = useScreenFocused();
  const hydrated = useHydrated();
  const mobile = hydrated && isMobileWeb();
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);
  const startWeb = () => router.push('/login?next=/create-group' as never);
  const startToss = async () => {
    setOpening(true);
    setFailed(false);
    const opened = await openToss();
    setOpening(false);
    if (!opened) setFailed(true);
  };

  if (focused && !s.loading && s.session) return <Redirect href={nextRoute(s) as never} />;

  return (
    <Screen>
      <Text style={[type.headline, styles.headline]} adjustsFontSizeToFit numberOfLines={1}>
        했냐?
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        친구끼리 운동 인증.{'\n'}사진 한 장이면 끝.{'\n'}안 하면 단톡방에서 찔린다.
      </Text>
      <SampleCard />
      {mobile ? (
        <View style={styles.actions}>
          <Text style={[type.sentence, styles.toss]}>토스에서 정식 오픈했다.</Text>
          {failed ? <Notice tone="error">토스가 안 열렸다. 토스가 없으면 웹으로 시작해.</Notice> : null}
          <Button label="토스에서 시작하기" onPress={startToss} busy={opening} />
          <Button variant="text" label="토스 없이 웹으로 시작" onPress={startWeb} />
          <Button variant="text" label="나 이미 있어. 내 기록 찾기" onPress={() => router.push('/restore')} />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button label="우리 그룹 만들기" onPress={startWeb} />
          <Button variant="text" label="나 이미 있어. 내 기록 찾기" onPress={() => router.push('/restore')} />
          <Text style={[type.caption, styles.center]}>휴대폰이면 토스에서 "했나요" 검색</Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headline: { color: color.red, paddingTop: space(8), paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(4) },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(5), paddingBottom: space(4) },
  center: { textAlign: 'center' },
  toss: { color: color.black, textAlign: 'center' },
});
