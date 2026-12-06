import { router } from 'expo-router';
import { ReactNode, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { checkDate } from '../lib/dates';
import { IS_TOSS } from '../lib/target';
import { isMovedToToss, TOSS_MOVE_OPEN } from '../lib/tossMove';
import { color, layout, line, radius, space, type } from '../theme';
import { T } from '../copy/components';

const KEY = 'haenya:toss-move-toast';

/**
 * 웹 홈 아래 알림 "이제 토스에서도 된다." (2026-12-06, 웹 계정 → 토스로 옮기기). 하루 한 번, 아직 안 옮긴 사람만, 닫을 때까지.
 * 누르면 /moving(이사 안내 포스터). 이 알림이 안 뜨는 날·닫은 뒤에는 children(내 영상 알림)을 보여 준다 — 같은 자리라 겹치지 않게.
 */
export function TossMoveToast({ children }: { children?: ReactNode }) {
  const [state, setState] = useState<'wait' | 'show' | 'off'>(IS_TOSS || !TOSS_MOVE_OPEN ? 'off' : 'wait');

  useEffect(() => {
    if (state !== 'wait') return;
    if (Platform.OS !== 'web') return setState('off');
    const today = checkDate();
    try {
      if (localStorage.getItem(KEY) === today) return setState('off');
    } catch {
      // 저장소를 못 쓰는 브라우저: 그냥 묻는다
    }
    isMovedToToss().then(
      (moved) => {
        if (moved) return setState('off');
        try {
          localStorage.setItem(KEY, today);
        } catch {
          // 기억 못 해도 괜찮다
        }
        setState('show');
      },
      () => setState('off'),
    );
  }, [state]);

  if (state === 'off') return <>{children}</>;
  if (state === 'wait') return null;
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.toast}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={T.moveToastLabel}
          style={styles.body}
          onPress={() => {
            setState('off');
            router.push('/moving');
          }}
        >
          <Text style={styles.title}>{T.moveToastTitle}</Text>
          <Text style={[type.caption, { color: color.black }]}>{T.moveToastBody}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={T.closeNotice} hitSlop={8} onPress={() => setState('off')} style={styles.x}>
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
