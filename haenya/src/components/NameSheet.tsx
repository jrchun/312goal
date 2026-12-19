import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { saveMyName } from '../lib/account';
import { errorMessage } from '../lib/errors';
import { funnelStep } from '../lib/funnel';
import { useSession } from '../lib/session';
import { track } from '../lib/track';
import { color, font, layout, space, type } from '../theme';
import { Button } from './Button';
import { Agree, agreed, Consent, NO_AGREE } from './Consent';
import { Notice } from './Form';
import { NameField, type Name } from './NameField';
import { CREATE } from '../copy/start';
import { SIGNUP as T } from '../copy/signup';

/**
 * 이름 한 칸 창 (2026-12-19 가입 흐름): 완료 화면에서 "나중에"를 누른 손님이 홈 [이름 넣기]로 연다.
 * 약관은 사진 올릴 때 받았으면 다시 안 묻는다(안 받았으면 같이). 비밀번호는 묻지 않는다(홈 안내 줄·설정에서 나중에).
 */
export function NameSheet({ visible, onClose, onDone }: { visible: boolean; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const needAgree = !s.profile?.terms_agreed_at;
  const [name, setName] = useState<Name | null>(null);
  const [agree, setAgree] = useState<Agree>(NO_AGREE);
  const [open, setOpen] = useState(false);
  const [alert, setAlert] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    const uid = s.session?.user.id;
    if (!name || !uid || busy) return;
    if (needAgree && !agreed(agree)) {
      setOpen(true);
      setAlert(true);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await saveMyName(uid, name, { agree: needAgree, group: s.membership?.group, guestGroup: CREATE.guestGroup, autoName: CREATE.autoName(name.given) });
      track('signup_complete', { toss: false });
      funnelStep('signup');
      await s.refresh();
      onDone();
    } catch (e) {
      setError(e instanceof Error && e.message === 'SAVE_FAILED' ? T.failed : errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={[font.bodyBold, styles.title]}>{T.homeName}</Text>
            <Text style={type.caption}>{T.doneSub}</Text>
          </View>
          <NameField onChange={setName} onSubmit={save} autoFocus />
          {needAgree ? <Consent value={agree} onChange={(v) => { setAgree(v); if (agreed(v)) setAlert(false); }} open={open} onOpen={setOpen} alert={alert} /> : null}
          <Notice tone="error">{error}</Notice>
          <View style={styles.actions}>
            <Button label={T.save} onPress={save} disabled={!name || busy} busy={busy} />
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
  head: { gap: space(1) },
  title: { fontSize: 20, color: color.black },
  actions: { gap: space(1) },
});
