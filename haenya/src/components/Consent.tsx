import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { siteUrl } from '../lib/invite';
import { color, font, layout, line, radius, space, type } from '../theme';
import { Button } from './Button';
import { Check } from './Form';
import { SIGNUP as T } from '../copy/signup';

export type Agree = [terms: boolean, privacy: boolean, age: boolean];
export const NO_AGREE: Agree = [false, false, false];
export const agreed = (a: Agree) => a[0] && a[1] && a[2];

/**
 * 필수 동의 한 줄 (사용자 결정 2026-12-19 가입 흐름): 처음엔 비어 있다. 줄 전체를 누르면 셋 다 체크.
 * [펼치기]로 항목별 체크·보기·개인정보 요약. 비운 채 올리려 하면 부르는 쪽이 open=true로 펼친다(빨강 테두리).
 * 보기는 새 탭(찍은 사진을 잃지 않게).
 */
export function Consent({
  value, onChange, open, onOpen, alert,
}: { value: Agree; onChange: (v: Agree) => void; open: boolean; onOpen: (v: boolean) => void; alert?: boolean }) {
  const all = agreed(value);
  const view = (path: string) => Linking.openURL(`${siteUrl()}${path}`).catch(() => undefined);
  const set = (i: number) => {
    const v = [...value] as Agree;
    v[i] = !v[i];
    onChange(v);
  };
  return (
    <View style={[styles.box, alert && !all && styles.alert]}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: all }}
          accessibilityLabel={T.agreeAll}
          onPress={() => onChange(all ? NO_AGREE : [true, true, true])}
          style={styles.main}
        >
          <View style={[styles.tick, all && styles.tickOn]}>{all ? <Text style={styles.tickText}>✓</Text> : null}</View>
          <View style={styles.texts}>
            <Text style={[font.bodyBold, styles.mainText]}>{T.agreeAll}</Text>
            {!open ? <Text style={type.caption} numberOfLines={1}>{T.agreeItems}</Text> : null}
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => onOpen(!open)} hitSlop={8} style={styles.open}>
          <Text style={type.caption}>{open ? T.agreeClose : T.agreeOpen}</Text>
        </Pressable>
      </View>
      {open ? (
        <View style={styles.items}>
          <Check checked={value[0]} onToggle={() => set(0)} right={<Button variant="text" label={T.view} onPress={() => view('/terms')} />}>
            {T.terms}
          </Check>
          <Check checked={value[1]} onToggle={() => set(1)} right={<Button variant="text" label={T.view} onPress={() => view('/privacy')} />}>
            {T.privacy}
          </Check>
          <Text style={[type.caption, styles.summary]}>{T.privacySummary}</Text>
          <Check checked={value[2]} onToggle={() => set(2)}>
            {T.age}
          </Check>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.card, backgroundColor: color.surface, paddingHorizontal: space(3), borderWidth: line.check, borderColor: color.surface },
  alert: { borderColor: color.red },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: layout.minTouch + 8 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: layout.minTouch },
  texts: { flex: 1, gap: 2 },
  mainText: { fontSize: 15, color: color.black },
  tick: { width: 24, height: 24, borderRadius: radius.check, borderWidth: line.check, borderColor: color.checkLine, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: color.black, borderColor: color.black },
  tickText: { color: color.cream, fontSize: 14, lineHeight: 16, ...font.bodyBold },
  open: { minHeight: layout.minTouch, justifyContent: 'center', paddingLeft: space(2) },
  items: { paddingBottom: space(2) },
  summary: { paddingLeft: space(8), paddingBottom: space(1) },
});
