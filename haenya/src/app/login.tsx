import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Check, Field, Notice, PinField } from '../components/Form';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { registerDevice } from '../lib/device-auth';
import { errorMessage } from '../lib/errors';
import { fullyRegistered, isNamed, isTossAccount, needsPin, nextRoute, useSession } from '../lib/session';
import { saveMyName } from '../lib/account';
import { track } from '../lib/track';
import { funnelStep } from '../lib/funnel';
import { supabase } from '../lib/supabase';
import { IS_TOSS } from '../lib/target';
import { useHydrated } from '../lib/useHydrated';
import { useScreenFocused } from '../lib/useScreenFocused';
import { firstRunRoute } from '../lib/mochiIntro';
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

  // 홍보 페이지(/2027)를 거쳐 온 기기만 "이름 화면까지 왔다"를 남긴다(lib/funnel)
  useEffect(() => {
    if (hydrated) funnelStep('login');
  }, [hydrated]);

  const focused = useScreenFocused();
  // 비밀번호까지 마친 사람만 넘긴다: 이름 전 손님·비밀번호를 아직 안 정한 사람은 여기서 채운다(2026-12-17)
  if (focused && !s.loading && s.session && fullyRegistered(s)) return <Redirect href={nextRoute(s, next) as never} />;

  const loggedIn = !!s.session;
  const agreedBefore = !!s.profile?.terms_agreed_at;
  const toss = IS_TOSS || isTossAccount(s); // 토스판: 숫자 4자리 없이 성·이름·약관만
  const needPin = needsPin(s);
  const tempPin = !!s.pin?.is_temp;
  // 이름·약관은 마쳤고 비밀번호만 남음(홈 안내 줄에서 옴): 이름 칸 없이 비밀번호만
  const pinOnly = loggedIn && !toss && !tempPin && needPin && isNamed(s);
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
      // 이름 전에 시작한 손님 그룹("내 그룹")은 여기서 "성우네 그룹"으로 바뀐다
      await saveMyName(uid, { family: f, given: g }, {
        agree: !agreedBefore,
        group: s.membership?.group,
        guestGroup: CREATE.guestGroup,
        autoName: CREATE.autoName(g),
      });
      if (needPin) {
        const { error: e2 } = await supabase.rpc('set_my_pin', { p_pin: pin });
        if (e2) throw new Error(e2.message);
      }
      if (!agreedBefore) {
        track('signup_complete', { toss });
        funnelStep('signup');
      }
      // 그룹이 없고 초대 링크로 온 게 아니면 내 그룹을 여기서 바로 만든다(/create-group을 거치면 읽기가 한 번 더 든다).
      // 실패하면 그냥 넘어가고 /create-group이 다시 시도한다.
      let made = false;
      if (!s.membership && !next?.startsWith('/join/')) {
        const { error: e3 } = await supabase.rpc('create_group', { p_name: CREATE.autoName(g).slice(0, 20) });
        made = !e3;
      }
      // 가입 직후엔 알림 동의를 묻지 않는다(2026-12-11 토스 추천 기준: "로그인 직후 연달아" 알림 동의 금지).
      // 동의는 첫 찌르기 뒤·첫 인증 뒤 홈 안내 줄·설정에서만.
      const state = await s.refresh();
      // 그룹을 막 만든 사람도 초대받은 사람과 같은 첫 흐름(요정 → 0번째 인증) (2026-12-12)
      // 초대 링크로 왔으면 그룹이 있어도(혼자인 손님) 초대 화면으로: 거기서 바로 합류한다(move_group)
      router.replace((made && state.membership ? firstRunRoute(state.profile) : next?.startsWith('/join/') ? next : nextRoute(state, next)) as never);
    } catch (e) {
      setError(e instanceof Error && e.message === 'SAVE_FAILED' ? T.saveFailed : errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={styles.title}>{tempPin ? T.titleTemp : pinOnly ? T.titlePin : loggedIn ? T.titleAlmost : T.title}</Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        {tempPin
          ? T.introTemp
          : pinOnly
            ? T.introPin
          : toss
            ? T.introToss
            : T.intro}
      </Text>
      <View style={styles.form}>
        {pinOnly ? null : <View style={styles.nameRow}>
          <View style={styles.family}>
            <Field label={T.family} value={family} onChangeText={setFamily} maxLength={5} placeholder={T.familyHint} />
          </View>
          <View style={styles.given}>
            <Field label={T.given} value={given} onChangeText={setGiven} maxLength={10} placeholder={T.givenHint} />
          </View>
        </View>}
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
        <Button label={pinOnly ? T.savePin : loggedIn ? T.saveStart : code ? T.join : T.start} onPress={submit} disabled={!ready} busy={busy || s.loading} />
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
