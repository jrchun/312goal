import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Field, Label, Notice, Stepper } from '../components/Form';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { errorMessage } from '../lib/errors';
import { needsMochiIntro } from '../lib/mochiIntro';
import { copyOrShareInvite, inviteLabel } from '../lib/invite';
import { sendInviteCard } from '../lib/inviteShare';
import { INVITE } from '../copy/common';
import { profileComplete, useSession } from '../lib/session';
import { supabase } from '../lib/supabase';
import type { Group } from '../lib/types';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, space, type } from '../theme';
import { CREATE as T } from '../copy/start';
import { suggestSeasonGoal } from '../lib/season';

/** 그룹 만들기: 이름 · 주간 목표(기본 3) · 연간 목표(기본 150) → 초대 링크 */
export default function CreateGroup() {
  const s = useSession();
  const [name, setName] = useState('');
  const [weekly, setWeekly] = useState(3);
  // 오늘부터 연말까지 기준으로 줄인 목표를 먼저 보여준다 (12월에 만들면 150이 아니라 10, 사용자 결정 2026-12-03)
  const [season, setSeason] = useState(() => suggestSeasonGoal(150));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<Group | null>(null);

  const focused = useScreenFocused();
  if (created) return <Created group={created} />;
  if (focused && !s.loading && !s.session) return <Redirect href="/login?next=/create-group" />;
  if (focused && !s.loading && s.session && !profileComplete(s)) return <Redirect href="/login?next=/create-group" />;
  if (focused && !s.loading && s.membership) return <Redirect href="/home" />;

  const submit = async () => {
    setBusy(true);
    setError('');
    const { data, error: e } = await supabase
      .rpc('create_group', { p_name: name.trim(), p_weekly_goal: weekly, p_season_goal: season })
      .single();
    setBusy(false);
    if (e || !data) {
      setError(errorMessage(e));
      return;
    }
    setCreated(data as Group);
    s.refresh();
  };

  return (
    <Screen>
      <Text style={styles.title}>{T.title}</Text>
      <Rule />
      <View style={styles.form}>
        <Field label={T.name} value={name} onChangeText={setName} maxLength={20} placeholder={T.nameHint} />
        <Stepper label={T.weekly} value={weekly} onChange={setWeekly} min={1} max={7} unit={T.unit} />
        <Stepper label={T.season} value={season} onChange={setSeason} min={10} max={366} step={10} unit={T.unit} />
        <Text style={type.caption}>{T.seasonNote}</Text>
      </View>
      <View style={styles.actions}>
        <Notice tone="error">{error}</Notice>
        <Button label={T.submit} onPress={submit} disabled={!name.trim()} busy={busy} />
      </View>
    </Screen>
  );
}

function Created({ group }: { group: Group }) {
  const s = useSession();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const share = async () => {
    const r = await copyOrShareInvite(group.invite_code);
    setMsg(r === 'copied' ? T.copied : r === 'failed' ? T.copyFailed : '');
  };
  // 바로 카톡으로 초대 카드 보내기 (예전엔 링크 복사뿐이었다)
  const kakao = async () => {
    setBusy(true);
    setMsg(await sendInviteCard(group));
    setBusy(false);
  };
  return (
    <Screen>
      <Text style={styles.title}>{T.done}</Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        {T.doneLine(group.name)}
      </Text>
      <View style={styles.form}>
        <Label>{T.invite}</Label>
        <Text selectable style={styles.link}>{inviteLabel(group.invite_code)}</Text>
      </View>
      <View style={styles.actions}>
        <Notice>{msg}</Notice>
        <Button label={INVITE.button2} onPress={kakao} busy={busy} />
        <Button variant="text" label={T.copy} onPress={share} />
        <Button variant="secondary" label={T.next} onPress={() => router.replace(needsMochiIntro(s.profile) ? '/mochi?first=1&next=/onboarding' : '/onboarding')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 72, lineHeight: 76, color: color.black, paddingTop: space(6), paddingBottom: space(3) },
  sentence: { color: color.black, paddingTop: space(4) },
  form: { gap: space(6), paddingTop: space(6) },
  link: { ...type.sentence, fontSize: 18, lineHeight: 24, color: color.black, paddingTop: space(1) },
  actions: { marginTop: 'auto', gap: space(3), paddingVertical: space(6) },
});
