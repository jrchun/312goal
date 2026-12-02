import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { nextRoute, useSession } from '../lib/session';
import { IS_TOSS } from '../lib/target';
import { signInWithToss } from '../lib/toss-auth';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, space, type } from '../theme';

/** 일반 랜딩 (/): 한 줄 소개 + 우리 그룹 만들기. 이미 로그인했으면 갈 곳으로 보낸다. */
export default function Landing() {
  const s = useSession();
  const focused = useScreenFocused();
  // 토스판 초대 링크: intoss://haenya?join=코드 → 첫 화면(/?join=코드)으로 열린다 → 초대 화면으로
  const { join } = useLocalSearchParams<{ join?: string }>();
  const joinCode = IS_TOSS && typeof join === 'string' && /^[A-Za-z0-9]{4,16}$/.test(join) ? join.toUpperCase() : '';

  if (focused && joinCode) return <Redirect href={`/join/${joinCode}` as never} />;
  if (focused && !s.loading && s.session) return <Redirect href={nextRoute(s) as never} />;
  if (IS_TOSS) return <TossLanding loading={s.loading} retry={async () => void (await s.refresh())} />;

  return (
    <Screen>
      <View style={styles.top}>
        <Text style={[type.caption, { color: color.black }]}>HAENYA</Text>
      </View>
      <Text style={[type.headline, styles.headline]} adjustsFontSizeToFit numberOfLines={1}>
        했냐?
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        친구끼리 운동 인증.{'\n'}사진 한 장이면 끝.{'\n'}안 하면 단톡방에서 찔린다.
      </Text>
      <View style={styles.actions}>
        <Button label="우리 그룹 만들기" onPress={() => router.push('/login?next=/create-group' as never)} />
        <Button variant="text" label="나 이미 있어. 내 기록 찾기" onPress={() => router.push('/restore')} />
        <Text style={[type.caption, styles.center]}>앱 설치 없이 웹에서 바로 시작</Text>
      </View>
    </Screen>
  );
}

/**
 * 토스판 첫 화면. 보통은 토스 자동 로그인이 끝나는 동안만 잠깐 보인다.
 * 자동 로그인이 안 됐을 때만 [다시 시작] (들어오자마자 창을 띄우지 않는다: 앱인토스 규칙)
 */
function TossLanding({ loading, retry }: { loading: boolean; retry: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const start = async () => {
    setBusy(true);
    setError('');
    try {
      await signInWithToss();
      await retry();
    } catch {
      setError('토스에서 확인이 안 됐다. 잠깐 뒤에 다시.');
    }
    setBusy(false);
  };
  return (
    <Screen>
      <Text style={[type.headline, styles.headline]} adjustsFontSizeToFit numberOfLines={1}>
        했냐?
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        친구끼리 운동 인증.{'\n'}사진 한 장이면 끝.{'\n'}안 하면 친구가 찌른다.
      </Text>
      <View style={styles.actions}>
        <Notice tone="error">{error}</Notice>
        <Button label="시작하기" onPress={start} busy={busy || loading} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: space(4) },
  headline: { color: color.red, paddingTop: space(4), paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(4) },
  actions: { marginTop: 'auto', gap: space(2), paddingVertical: space(6) },
  center: { textAlign: 'center' },
});
