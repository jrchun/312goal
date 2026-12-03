import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { Wordmark } from '../components/Wordmark';
import { fitHeadline, useHeadlineWidth } from '../lib/fit';
import { color, space, type } from '../theme';
import { NOT_FOUND as T } from '../copy/common';

/**
 * 없는 주소 (예: /hoem). 이게 없으면 Expo 기본 화면(검정 바탕 영어 "Unmatched Route" + 모든 주소 목록 링크)이 나온다.
 * 로그인했으면 처음으로 → 갈 곳(홈)으로 다시 보내진다.
 */
export default function NotFound() {
  const headW = useHeadlineWidth();
  return (
    <Screen>
      <View style={styles.top}>
        <Wordmark />
      </View>
      <Text style={[type.headline, styles.headline, fitHeadline(T.title, 96, headW)]}>{T.title}</Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>{T.body}</Text>
      <View style={styles.actions}>
        <Button label={T.home} onPress={() => router.replace('/')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: space(4) },
  headline: { color: color.red, paddingTop: space(4), paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(4) },
  actions: { marginTop: 'auto', paddingVertical: space(6) },
});
