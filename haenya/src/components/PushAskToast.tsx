import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getPref, setPref } from '../lib/prefs';
import { askPush, PUSH_ASK } from '../lib/push';
import { useSession } from '../lib/session';
import { supabase } from '../lib/supabase';
import { color, layout, line, radius, space, type } from '../theme';
import { T } from '../copy/components';

/**
 * 토스판 홈 아래 "친구가 찌르면 알려드릴까요?" (2026-12-10). 인증을 안 해서 동의 창을 못 본 예전 가입자용.
 * 창이 아니라 눌러야 토스 동의 창이 뜬다(앱을 열자마자 창 금지). 알림이 꺼져 있고 아직 한 번도 안 물은 사람만.
 * 첫 인증을 한 뒤에만 뜬다(ready, 2026-12-11 토스 피드백: 앱을 써 보기 전에 동의를 권하지 않기 — 첫 홈에서 바로 뜨지 않게).
 * 누르거나 닫으면 다시 안 뜬다(사람마다 한 번 — 인증 뒤·처음 가입 때 묻기와 같은 기록 push-asked:<id>). 웹은 PUSH_ASK가 false라 안 뜬다.
 */
export function PushAskToast({ ready }: { ready: boolean }) {
  const { session } = useSession();
  const uid = session?.user.id;
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!PUSH_ASK || !ready || !uid || getPref(`push-asked:${uid}`)) return;
    let alive = true;
    supabase.rpc('toss_push_on').then(({ data, error }) => {
      if (alive && !error && data === false) setShow(true);
    });
    return () => {
      alive = false;
    };
  }, [uid, ready]);

  if (!show || !uid) return null;
  const close = () => {
    setPref(`push-asked:${uid}`, '1');
    setShow(false);
  };
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.toast}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={T.pushToastLabel}
          style={styles.body}
          onPress={() => {
            close();
            askPush().catch(() => false);
          }}
        >
          <Text style={styles.title}>{T.pushToastTitle}</Text>
          <Text style={[type.caption, { color: color.black }]}>{T.pushToastBody}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={T.closeNotice} hitSlop={8} onPress={close} style={styles.x}>
          <Text style={[type.sentence, { color: color.black }]}>✕</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: space(3), alignItems: 'center', paddingHorizontal: layout.gutter },
  toast: { width: '100%', maxWidth: layout.maxWidth - layout.gutter * 2, flexDirection: 'row', alignItems: 'center', backgroundColor: color.highlight, borderWidth: line.box, borderColor: color.black, borderRadius: radius.card, overflow: 'hidden' },
  body: { flex: 1, paddingVertical: space(3), paddingLeft: space(4), gap: 2 },
  title: { ...type.button, color: color.black },
  x: { width: layout.minTouch, height: layout.minTouch, alignItems: 'center', justifyContent: 'center' },
});
