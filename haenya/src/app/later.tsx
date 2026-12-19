import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Agree, agreed, Consent, NO_AGREE } from '../components/Consent';
import { Notice } from '../components/Form';
import { NameField, type Name } from '../components/NameField';
import { Screen } from '../components/Screen';
import { saveMyName } from '../lib/account';
import { makeInviteCard } from '../lib/cards';
import { registerDevice } from '../lib/device-auth';
import { errorMessage } from '../lib/errors';
import { funnelStep } from '../lib/funnel';
import { useGuestStart } from '../lib/guestStart';
import { inviteUrl } from '../lib/invite';
import { createInvite } from '../lib/inviteToken';
import { shareCardToKakao } from '../lib/kakao';
import { usePulse } from '../lib/pulse';
import { nextRoute, useSession } from '../lib/session';
import { supabase } from '../lib/supabase';
import { IS_TOSS } from '../lib/target';
import { track } from '../lib/track';
import { useHydrated } from '../lib/useHydrated';
import { useScreenFocused } from '../lib/useScreenFocused';
import { INVITE } from '../copy/common';
import { CREATE } from '../copy/start';
import { SIGNUP as T } from '../copy/signup';
import { color, font, layout, radius, space, type } from '../theme';

type When = keyof typeof T.when;

/**
 * 첫 화면 [아직. 이따 할 거다] (사용자 결정 2026-12-19 "두 길 다 만들기"): 운동 전인 사람은 사진 없이 이름 먼저.
 * 이름 한 칸 + 동의 → 계정·내 그룹 만들기 → 리그에 들어감 → 언제 할지 고르고 [같이 할 친구 부르기](3일 초대장 카톡, 안 열리면 링크 복사).
 * [둘러보기만]은 이름 없이 손님으로 홈. 웹 전용(토스는 처음부터 토스 계정) — 토스판은 홈으로.
 */
export default function Later() {
  const s = useSession();
  const focused = useScreenFocused();
  const hydrated = useHydrated();
  const pulse = usePulse();
  const guestStart = useGuestStart();
  const [name, setName] = useState<Name | null>(null);
  const [agree, setAgree] = useState<Agree>(NO_AGREE);
  const [open, setOpen] = useState(false);
  const [alert, setAlert] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ given: string; gid: string; groupName: string } | null>(null);
  const [when, setWhen] = useState<When | null>(null);
  const [fallback, setFallback] = useState(false);
  const [notice, setNotice] = useState('');
  // 저녁 7시가 지나면 "오늘 저녁"은 뺀다 (기기 시각, 첫 그림 뒤에 정한다)
  const options = useMemo<When[]>(() => {
    if (!hydrated) return ['tomorrowMorning', 'tomorrowNight'];
    return new Date().getHours() < 19 ? ['tonight', 'tomorrowMorning', 'tomorrowNight'] : ['tomorrowMorning', 'tomorrowNight'];
  }, [hydrated]);
  const pick = when ?? options[0];

  if (IS_TOSS) return <Redirect href="/home" />;
  // 이미 계정이 있는 사람이 주소로 오면 갈 곳으로 (방금 여기서 만든 사람은 친구 부르기 단계)
  if (focused && !s.loading && s.session && !done && !busy && !guestStart.busy) return <Redirect href={nextRoute(s) as never} />;

  const save = async () => {
    if (busy) return;
    if (!name) {
      setError(T.nameNeed);
      return;
    }
    if (!agreed(agree)) {
      setOpen(true);
      setAlert(true);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await registerDevice(name);
      const st = await s.refresh();
      const uid = st.session?.user.id;
      if (!uid) throw new Error('SAVE_FAILED');
      await saveMyName(uid, name, { agree: true, group: null, guestGroup: CREATE.guestGroup, autoName: CREATE.autoName(name.given) });
      const groupName = CREATE.autoName(name.given).slice(0, 20);
      const { error: e } = await supabase.rpc('create_group', { p_name: groupName });
      if (e) throw e;
      const st2 = await s.refresh();
      track('signup_complete', { toss: false });
      funnelStep('signup');
      setDone({ given: name.given, gid: st2.membership?.group.id ?? '', groupName });
    } catch (e) {
      setError(e instanceof Error && e.message === 'SAVE_FAILED' ? T.failed : errorMessage(e));
    }
    setBusy(false);
  };

  const invite = async () => {
    if (!done?.gid || busy) return;
    setBusy(true);
    setNotice('');
    const text = T.inviteText(done.given, T.when[pick]);
    let hidden = false;
    const onHide = () => {
      if (document.visibilityState === 'hidden') hidden = true;
    };
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', onHide);
    try {
      const [image, token] = await Promise.all([makeInviteCard({ groupName: done.groupName }), createInvite(done.gid)]);
      await shareCardToKakao({ image, title: text, description: INVITE.description, link: inviteUrl(token), buttonTitle: INVITE.button });
      // 눌렀는데 카톡으로 안 넘어갔으면(앱 안 브라우저 등) 링크 복사로 바꾼다
      if (Platform.OS === 'web') {
        setTimeout(() => {
          document.removeEventListener('visibilitychange', onHide);
          if (!hidden) setFallback(true);
        }, 2500);
      }
    } catch (e) {
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', onHide);
      if (!(e instanceof Error && e.message === 'CANCELLED')) setFallback(true);
    }
    setBusy(false);
  };

  const copy = async () => {
    if (!done?.gid) return;
    try {
      const url = inviteUrl(await createInvite(done.gid));
      await navigator.clipboard.writeText(`${T.inviteText(done.given, T.when[pick])} ${url}`);
      setNotice(T.copied);
    } catch {
      setNotice(T.failed);
    }
  };

  if (done) {
    return (
      <Screen
        footer={
          <>
            {fallback ? <Text style={[type.caption, styles.dark]}>{T.kakaoFallback}</Text> : null}
            <Notice>{notice}</Notice>
            {fallback ? <Button label={T.copyLink} onPress={copy} /> : <Button label={T.invite} onPress={invite} busy={busy} />}
            <Text style={[type.caption, styles.center]}>{T.inviteNote}</Text>
          </>
        }
      >
        <View style={styles.topRow}>
          <View />
          <Pressable accessibilityRole="link" hitSlop={8} style={styles.topLink} onPress={() => router.replace('/home')}>
            <Text style={type.caption}>{T.toHome}</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{T.laterDone(done.given)}</Text>
        <Text style={[type.caption, styles.label]}>{T.laterWhen}</Text>
        <View style={styles.chips}>
          {options.map((o) => (
            <Pressable key={o} accessibilityRole="radio" accessibilityState={{ selected: pick === o }} onPress={() => setWhen(o)} style={[styles.chip, pick === o && styles.chipOn]}>
              <Text style={[font.bodyBold, styles.chipText]}>{T.when[o]}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.preview}>
          <Text style={type.caption}>{T.invitePreview}</Text>
          <Text style={[type.sentence, styles.dark]}>{T.inviteText(done.given, T.when[pick])}</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <>
          <Notice tone="error">{error || guestStart.error}</Notice>
          <Button label={T.laterSave} onPress={save} busy={busy} disabled={guestStart.busy} />
        </>
      }
    >
      <View style={styles.topRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로" hitSlop={8} style={styles.topLink} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Pressable accessibilityRole="link" hitSlop={8} style={styles.topLink} disabled={busy || guestStart.busy} onPress={() => guestStart.start('/home')}>
          <Text style={type.caption}>{T.laterSkip}</Text>
        </Pressable>
      </View>
      <Text style={styles.title}>{T.laterTitle(hydrated ? pulse?.rank_one ?? null : null)}</Text>
      <View style={styles.form}>
        <NameField onChange={(n) => { setName(n); setError(''); }} onSubmit={save} />
        <Consent value={agree} onChange={(v) => { setAgree(v); if (agreed(v)) setAlert(false); }} open={open} onOpen={setOpen} alert={alert} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(2) },
  topLink: { minHeight: layout.minTouch, minWidth: layout.minTouch, justifyContent: 'center' },
  back: { ...font.bodyBold, fontSize: 28, color: color.black },
  title: { ...type.rankName, fontSize: 30, lineHeight: 38, color: color.black, paddingTop: space(4), paddingBottom: space(6) },
  form: { gap: space(5) },
  label: { paddingBottom: space(2) },
  chips: { flexDirection: 'row', gap: space(2), flexWrap: 'wrap' },
  chip: { minHeight: layout.minTouch, paddingHorizontal: space(4), borderRadius: radius.card, backgroundColor: color.surface, justifyContent: 'center', borderWidth: 1.5, borderColor: color.surface },
  chipOn: { borderColor: color.black, backgroundColor: color.cream },
  chipText: { fontSize: 15, color: color.black },
  preview: { marginTop: space(5), padding: space(4), borderRadius: radius.card, backgroundColor: color.surface, gap: space(1) },
  dark: { color: color.black },
  center: { textAlign: 'center' },
});
