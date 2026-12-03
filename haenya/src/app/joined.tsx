import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Notice, Stepper } from '../components/Form';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { TopBar } from '../components/TopBar';
import { displayName, useSession } from '../lib/session';
import { supabase } from '../lib/supabase';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, space, type } from '../theme';
import { JOINED as T } from '../copy/start';
import { suggestSeasonGoal } from '../lib/season';
import { needsMochiIntro } from '../lib/mochiIntro';

/** 그룹 합류 확인: 그룹 정보 + 내 올해 목표 */
export default function Joined() {
  const s = useSession();
  const m = s.membership;
  // 방금 들어온 사람: 그룹 기본 목표를 연말까지 남은 날만큼 줄여서 제안 (사용자 결정 2026-12-03)
  const suggested = m ? suggestSeasonGoal(m.season_goal) : 150;
  const [goal, setGoal] = useState(suggested);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (m) setGoal(suggestSeasonGoal(m.season_goal));
  }, [m?.season_goal]); // eslint-disable-line react-hooks/exhaustive-deps

  const focused = useScreenFocused();
  if (focused && !s.loading && !m) return <Redirect href="/" />;
  if (!m) return <Screen>{null}</Screen>;

  const save = async () => {
    setBusy(true);
    setError('');
    if (goal !== m.season_goal) {
      const { error: e } = await supabase
        .from('group_members')
        .update({ season_goal: goal })
        .eq('group_id', m.group.id)
        .eq('user_id', s.session!.user.id);
      if (e) {
        setBusy(false);
        setError(T.saveFailed);
        return;
      }
      await s.refresh();
    }
    router.replace(needsMochiIntro(s.profile) ? '/mochi?first=1&next=/onboarding' : '/onboarding');
  };

  return (
    <Screen>
      <TopBar left={m.group.name} right={m.group.weekly_goal == null ? T.annual : T.weekly(m.group.weekly_goal)} />
      <Text style={styles.title} adjustsFontSizeToFit numberOfLines={2}>{T.title}</Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        {T.line(displayName(s.profile), m.group.name)}
      </Text>
      <View style={styles.form}>
        <Stepper label={T.goal} value={goal} onChange={setGoal} min={10} max={366} step={10} unit={T.unit} />
        <Text style={type.caption}>{suggested < m.season_goal ? T.prorated(m.group.season_goal) : T.base(m.group.season_goal)}</Text>
      </View>
      <View style={styles.actions}>
        <Notice tone="error">{error}</Notice>
        <Button label={T.ok} onPress={save} busy={busy} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 72, lineHeight: 76, color: color.black, paddingTop: space(4), paddingBottom: space(3) },
  sentence: { color: color.black, paddingTop: space(4) },
  form: { gap: space(4), paddingTop: space(8) },
  actions: { marginTop: 'auto', gap: space(3), paddingVertical: space(6) },
});
