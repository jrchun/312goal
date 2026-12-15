import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { errorMessage } from '../lib/errors';
import { copyOrShareInvite } from '../lib/invite';
import { sendInviteCard } from '../lib/inviteShare';
import { supabase } from '../lib/supabase';
import { color, font, layout, line, space, type } from '../theme';
import { Button } from './Button';
import { Notice } from './Form';
import { INVITE } from '../copy/common';
import { T } from '../copy/group';

/**
 * 그룹 만들기 창 (사용자 결정 2026-12-15 B안: 그룹 탭 위에 아래서 올라오는 창).
 * 가입하면 내 그룹이 저절로 생겨 있으니(나 혼자 = 화면에선 "그룹 없음") 여기서는 이름만 정하고 초대를 보낸다.
 * 이름은 미리 채워 둔다("성우네 그룹"). 보내면 onSent → 그룹 탭은 "친구 기다리는 중"으로.
 * 열 때마다 새로 그리도록 부르는 쪽에서 열려 있을 때만 넣는다(이름·오류가 처음 상태로).
 */
export function CreateGroupSheet({ visible, group, onClose, onSent }: {
  visible: boolean;
  group: { id: string; name: string };
  onClose: () => void;
  /** 초대를 보냈거나 링크를 복사함. 바뀐 이름과 띄울 문장 */
  onSent: (name: string, text: string) => void;
}) {
  const [name, setName] = useState(group.name);
  const [busy, setBusy] = useState<'send' | 'copy' | null>(null);
  const [error, setError] = useState('');

  // 이름이 바뀌었으면 먼저 저장 (금지어 등은 DB가 막는다)
  const saveName = async (): Promise<string | null> => {
    const n = name.trim().slice(0, 20);
    if (!n) return group.name;
    if (n === group.name) return n;
    const { error: e } = await supabase.from('groups').update({ name: n }).eq('id', group.id);
    if (e) {
      setError(errorMessage(e));
      return null;
    }
    return n;
  };

  const go = async (how: 'send' | 'copy') => {
    setBusy(how);
    setError('');
    const n = await saveName();
    if (n == null) {
      setBusy(null);
      return;
    }
    let text = '';
    if (how === 'send') text = await sendInviteCard({ id: group.id, name: n });
    else {
      const r = await copyOrShareInvite(group.id);
      text = r === 'copied' ? INVITE.copied : r === 'failed' ? INVITE.failed : '';
    }
    setBusy(null);
    if (text === INVITE.failed) {
      setError(text);
      return;
    }
    if (text) onSent(n, text); // 빈 문자열 = 취소 → 창은 그대로
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          <Text style={styles.title}>{T.createTitle}</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={20}
              accessibilityLabel={T.createTitle}
              style={styles.input}
            />
            <Text style={type.caption}>{T.createLater}</Text>
          </View>
          <Text style={[type.caption, styles.note]}>{T.createNote}</Text>
          <Notice tone="error">{error}</Notice>
          <View style={styles.actions}>
            <Button label={T.createSend} busy={busy === 'send'} disabled={!!busy} onPress={() => go('send')} />
            <Button variant="text" label={T.createCopy} busy={busy === 'copy'} disabled={!!busy} onPress={() => go('copy')} />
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
    borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: space(5), paddingTop: space(3), paddingBottom: space(6), gap: space(2),
  },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: color.line, marginBottom: space(3) },
  title: { ...type.rankName, fontSize: 26, lineHeight: 32, color: color.black },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), borderBottomWidth: line.selected, borderBottomColor: color.black, paddingTop: space(2) },
  input: { ...font.display, flex: 1, minWidth: 0, fontSize: 28, lineHeight: 36, color: color.black, paddingVertical: space(2), outlineStyle: 'none' } as object,
  note: { paddingTop: space(1) },
  actions: { gap: space(1), paddingTop: space(3) },
});
