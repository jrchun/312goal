import { useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { saveMyName } from '../lib/account';
import { errorMessage } from '../lib/errors';
import { funnelStep } from '../lib/funnel';
import { siteUrl } from '../lib/invite';
import { useSession } from '../lib/session';
import { track } from '../lib/track';
import { color, layout, space, type } from '../theme';
import { Button } from './Button';
import { Check, Field, Notice } from './Form';
import { Rule } from './Rule';
import { CREATE, LOGIN, NAME as T } from '../copy/start';

/**
 * 이름·약관 창 (사용자 결정 2026-12-17: 처음 온 사람을 바로 가입시키지 않는다).
 * 웹 손님(isGuest)이 첫 사진을 [올린다] 누르면 인증 화면 위에 아래서 올라온다. 저장하면 onDone → 그대로 올린다.
 * 비밀번호는 여기서 묻지 않는다(홈 안내 줄·설정에서 나중에). 약관 보기는 새 탭(찍은 사진을 잃지 않게).
 */
export function NameSheet({ visible, onClose, onDone }: { visible: boolean; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const [family, setFamily] = useState('');
  const [given, setGiven] = useState('');
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [age, setAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const all = terms && privacy && age;
  const f = family.trim();
  const g = given.trim();
  const ready = f.length >= 1 && f.length <= 5 && g.length >= 1 && g.length <= 10 && all;

  const save = async () => {
    const uid = s.session?.user.id;
    if (!ready || !uid) return;
    setBusy(true);
    setError('');
    try {
      await saveMyName(uid, { family: f, given: g }, {
        agree: true,
        group: s.membership?.group,
        guestGroup: CREATE.guestGroup,
        autoName: CREATE.autoName(g),
      });
      track('signup_complete', { toss: false });
      funnelStep('signup');
      await s.refresh();
      onDone();
    } catch (e) {
      setError(e instanceof Error && e.message === 'SAVE_FAILED' ? LOGIN.saveFailed : errorMessage(e));
      setBusy(false);
    }
  };

  const view = (path: string) => Linking.openURL(`${siteUrl()}${path}`).catch(() => undefined);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          <Text style={styles.title}>{T.title}</Text>
          <Text style={[type.sentence, styles.line]}>{T.line}</Text>
          <View style={styles.nameRow}>
            <View style={styles.family}>
              <Field label={LOGIN.family} value={family} onChangeText={setFamily} maxLength={5} placeholder={LOGIN.familyHint} />
            </View>
            <View style={styles.given}>
              <Field label={LOGIN.given} value={given} onChangeText={setGiven} maxLength={10} placeholder={LOGIN.givenHint} onSubmitEditing={save} />
            </View>
          </View>
          <View>
            <Check
              checked={all}
              onToggle={() => {
                const v = !all;
                setTerms(v);
                setPrivacy(v);
                setAge(v);
              }}
            >
              {LOGIN.agreeAll}
            </Check>
            <Rule weight="row" />
            <Check checked={terms} onToggle={() => setTerms(!terms)} right={<Button variant="text" label={LOGIN.view} onPress={() => view('/terms')} />}>
              {LOGIN.terms}
            </Check>
            <Check checked={privacy} onToggle={() => setPrivacy(!privacy)} right={<Button variant="text" label={LOGIN.view} onPress={() => view('/privacy')} />}>
              {LOGIN.privacy}
            </Check>
            <Check checked={age} onToggle={() => setAge(!age)}>
              {LOGIN.age}
            </Check>
          </View>
          <Notice tone="error">{error}</Notice>
          <View style={styles.actions}>
            <Button label={T.save} onPress={save} disabled={!ready || busy} busy={busy} />
            <Button variant="text" label={T.later} onPress={onClose} disabled={busy} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: color.scrim, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%', maxWidth: layout.maxWidth, backgroundColor: color.cream,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: space(5), paddingTop: space(3), paddingBottom: space(6), gap: space(4),
  },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: color.line, marginBottom: space(1) },
  title: { ...type.rankName, fontSize: 26, lineHeight: 32, color: color.black },
  line: { color: color.black },
  nameRow: { flexDirection: 'row', gap: space(4) },
  family: { width: 96 },
  given: { flex: 1 },
  actions: { gap: space(1) },
});
