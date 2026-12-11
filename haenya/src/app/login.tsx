import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Check, Field, Notice, PinField } from '../components/Form';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { registerDevice } from '../lib/device-auth';
import { errorMessage } from '../lib/errors';
import { isTossAccount, needsPin, nextRoute, profileComplete, useSession } from '../lib/session';
import { track } from '../lib/track';
import { supabase } from '../lib/supabase';
import { IS_TOSS } from '../lib/target';
import { askPush, PUSH_ASK } from '../lib/push';
import { getPref, setPref } from '../lib/prefs';
import { useHydrated } from '../lib/useHydrated';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, space, type } from '../theme';
import { CREATE, LOGIN as T } from '../copy/start';

/**
 * 시작하기 (기본 로그인) — 성·이름·숫자 4자리·약관을 한 화면에서.
 *  로그인 전: 이 기기를 등록(새 계정) → 다음부터 자동 로그인
 *  로그인했지만 프로필 미완성(카카오로 들어온 예전 계정, 임시 숫자 등): 빈 칸만 채운다
 * 다른 폰·홈 화면 아이콘에서는 "나 이미 있어"(/restore)로 이름 + 4자리를 넣어 되찾는다.
 */
export default function Start() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const hydrated = useHydrated();
  const s = useSession();
  const [family, setFamily] = useState('');
  const [given, setGiven] = useState('');
  const [pin, setPin] = useState('');
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [age, setAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (s.profile?.family_name && !family) setFamily(s.profile.family_name);
    if (s.profile?.given_name && !given) setGiven(s.profile.given_name);
  }, [s.profile]); // eslint-disable-line react-hooks/exhaustive-deps

  const focused = useScreenFocused();
  if (focused && !s.loading && s.session && profileComplete(s)) return <Redirect href={nextRoute(s, next) as never} />;

  const loggedIn = !!s.session;
  const agreedBefore = !!s.profile?.terms_agreed_at;
  const toss = IS_TOSS || isTossAccount(s); // 토스판: 숫자 4자리 없이 성·이름·약관만
  const needPin = needsPin(s);
  const tempPin = !!s.pin?.is_temp;
  const allChecked = terms && privacy && age;
  const f = family.trim();
  const g = given.trim();
  const ready = f.length >= 1 && f.length <= 5 && g.length >= 1 && g.length <= 10 && (!needPin || pin.length === 4) && (agreedBefore || allChecked);
  // 버튼 글자(참여하기/시작하기)가 주소 값에 달려 있어 정적 HTML과 첫 화면을 맞춘다(lib/useHydrated)
  const code = hydrated && next?.startsWith('/join/') ? next.slice(6).split('?')[0] : '';

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    setError('');
    try {
      // 이 기기 등록 (토스판은 src/toss/lib/device-auth.ts → 토스 자동 로그인 한 번 더)
      if (!loggedIn) await registerDevice({ family: f, given: g });
      // 서버에 묻지 않고 이 기기의 로그인 정보에서 읽는다(왕복 1번 줄임 — 처음 온 사람의 "저장 → 홈"이 5초 걸렸다)
      const { data: u } = await supabase.auth.getSession();
      const uid = u.session?.user.id;
      if (!uid) throw new Error('REGISTER_FAILED');
      const fields = {
        family_name: f,
        given_name: g,
        nickname: `${f}${g}`,
        ...(agreedBefore ? {} : { terms_agreed_at: new Date().toISOString() }),
      };
      const { error: e1 } = await supabase.from('profiles').update(fields).eq('id', uid);
      if (e1) throw new Error(e1.message === 'NAME_BANNED' ? 'NAME_BANNED' : 'SAVE_FAILED');
      if (needPin) {
        const { error: e2 } = await supabase.rpc('set_my_pin', { p_pin: pin });
        if (e2) throw new Error(e2.message);
      }
      if (!agreedBefore) track('signup_complete', { toss });
      // 그룹이 없고 초대 링크로 온 게 아니면 내 그룹을 여기서 바로 만든다(/create-group을 거치면 읽기가 한 번 더 든다).
      // 실패하면 그냥 넘어가고 /create-group이 다시 시도한다.
      if (!s.membership && !next?.startsWith('/join/')) {
        await supabase.rpc('create_group', { p_name: CREATE.autoName(g).slice(0, 20) });
      }
      // 토스판 처음 가입: 약관과 따로, 시작하기를 누른 뒤 찌르기 알림 동의를 한 번 묻는다 (거절해도 그대로 시작, 2026-12-10).
      // 가입 전에 예시 그룹(/tour)을 먼저 둘러보므로 "써 보기 전 동의"가 아니다(사용자 결정 2026-12-11: 가입 직후 묻기 유지)
      if (!agreedBefore && PUSH_ASK && !getPref(`push-asked:${uid}`)) {
        setPref(`push-asked:${uid}`, '1');
        await askPush().catch(() => false);
      }
      const state = await s.refresh();
      router.replace(nextRoute(state, next) as never);
    } catch (e) {
      setError(e instanceof Error && e.message === 'SAVE_FAILED' ? T.saveFailed : errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={styles.title}>{tempPin ? T.titleTemp : loggedIn ? T.titleAlmost : T.title}</Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        {tempPin
          ? T.introTemp
          : toss
            ? T.introToss
            : T.intro}
      </Text>
      <View style={styles.form}>
        <View style={styles.nameRow}>
          <View style={styles.family}>
            <Field label={T.family} value={family} onChangeText={setFamily} maxLength={5} placeholder={T.familyHint} />
          </View>
          <View style={styles.given}>
            <Field label={T.given} value={given} onChangeText={setGiven} maxLength={10} placeholder={T.givenHint} />
          </View>
        </View>
        {needPin ? <PinField label={tempPin ? T.pinNew : T.pin} value={pin} onChange={setPin} onSubmit={submit} /> : null}
        {!agreedBefore ? (
          <View>
            <Check
              checked={allChecked}
              onToggle={() => {
                const v = !allChecked;
                setTerms(v);
                setPrivacy(v);
                setAge(v);
              }}
            >
              {T.agreeAll}
            </Check>
            <Rule weight="row" />
            <Check checked={terms} onToggle={() => setTerms(!terms)}
              right={<Button variant="text" label={T.view} onPress={() => router.push('/terms')} />}>
              {T.terms}
            </Check>
            <Check checked={privacy} onToggle={() => setPrivacy(!privacy)}
              right={<Button variant="text" label={T.view} onPress={() => router.push('/privacy')} />}>
              {T.privacy}
            </Check>
            <Check checked={age} onToggle={() => setAge(!age)}>
              {T.age}
            </Check>
          </View>
        ) : null}
      </View>
      <View style={styles.actions}>
        <Notice tone="error">{error}</Notice>
        <Button label={loggedIn ? T.saveStart : code ? T.join : T.start} onPress={submit} disabled={!ready} busy={busy || s.loading} />
        {!loggedIn && !toss ? (
          <Button
            variant="text"
            label={T.restore}
            onPress={() => router.push((code ? `/restore?code=${code}` : '/restore') as never)}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 64, lineHeight: 68, color: color.black, paddingTop: space(6), paddingBottom: space(3) },
  sentence: { color: color.black, paddingTop: space(4) },
  form: { gap: space(7), paddingTop: space(7) },
  nameRow: { flexDirection: 'row', gap: space(4) },
  family: { width: 96 },
  given: { flex: 1 },
  actions: { marginTop: 'auto', gap: space(2), paddingVertical: space(6) },
});
