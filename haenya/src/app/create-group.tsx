import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Field, Label, Notice } from '../components/Form';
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

/** 그룹 만들기: 이름만 → 초대 링크. 목표는 모두 주 3회 · 올해 150(남은 날만큼, 사용자 결정 2026-12-04) */
export default function CreateGroup() {
  const s = useSession();
  const [name, setName] = useState('');
  // 실제 목표는 DB(default_season_goal)가 정한다. 화면은 같은 계산으로 미리 보여주기만
  const season = suggestSeasonGoal(150);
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
      .rpc('create_group', { p_name: name.trim() })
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
        <View style={styles.goal}>
          <Label>{T.goalLabel}</Label>
          <Text style={styles.goalText}>{T.goal(season)}</Text>
          <Text style={type.caption}>{T.goalNote}</Text>
        </View>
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
  goal: { gap: space(1) },
  goalText: { ...type.sentence, fontSize: 18, lineHeight: 24, color: color.black },
  link: { ...type.sentence, fontSize: 18, lineHeight: 24, color: color.black, paddingTop: space(1) },
  actions: { marginTop: 'auto', gap: space(3), paddingVertical: space(6) },
});
