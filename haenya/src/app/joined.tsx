import { Redirect, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Label } from '../components/Form';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { TopBar } from '../components/TopBar';
import { displayName, useSession } from '../lib/session';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, space, type } from '../theme';
import { JOINED as T } from '../copy/start';
import { needsMochiIntro } from '../lib/mochiIntro';

/** 그룹 합류 확인: 그룹 정보 + 내 목표(모두 주 3회 · 올해 150을 남은 날만큼, DB가 정함 — 사용자 결정 2026-12-04) */
export default function Joined() {
  const s = useSession();
  const m = s.membership;

  const focused = useScreenFocused();
  if (focused && !s.loading && !m) return <Redirect href="/" />;
  if (!m) return <Screen>{null}</Screen>;

  const next = () => router.replace(needsMochiIntro(s.profile) ? '/mochi?first=1&next=/onboarding' : '/onboarding');

  return (
    <Screen>
      <TopBar left={m.group.name} right={m.group.weekly_goal == null ? T.annual : T.weekly(m.group.weekly_goal)} />
      <Text style={styles.title} adjustsFontSizeToFit numberOfLines={2}>{T.title}</Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        {T.line(displayName(s.profile), m.group.name)}
      </Text>
      <View style={styles.form}>
        <Label>{T.goalLabel}</Label>
        <Text style={styles.goalText}>{T.goal(m.season_goal)}</Text>
        <Text style={type.caption}>{T.goalNote}</Text>
      </View>
      <View style={styles.actions}>
        <Button label={T.ok} onPress={next} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 72, lineHeight: 76, color: color.black, paddingTop: space(4), paddingBottom: space(3) },
  sentence: { color: color.black, paddingTop: space(4) },
  form: { gap: space(1), paddingTop: space(8) },
  goalText: { ...type.sentence, fontSize: 18, lineHeight: 24, color: color.black },
  actions: { marginTop: 'auto', gap: space(3), paddingVertical: space(6) },
});
