import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { color, font, layout, line, radius, space, type } from '../theme';

/** 섹션 라벨: Gothic A1 800 · 12px · 자간 2px */
export function Label({ children }: { children: ReactNode }) {
  return <Text style={[type.label, { color: color.black }]}>{children}</Text>;
}

/** 글자 입력: 상자 대신 아래 검정 선 */
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.block}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor={color.gray}
        accessibilityLabel={label} // 화면 읽기 프로그램이 칸 이름을 읽게
        {...props}
        style={[styles.input, props.style]}
      />
    </View>
  );
}

/** 체크 줄: 네모 체크 + 문장 + (선택) 오른쪽 링크 */
export function Check({
  checked, onToggle, children, right,
}: { checked: boolean; onToggle: () => void; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.checkRow}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        onPress={onToggle}
        style={styles.checkTouch}
      >
        <View style={[styles.box, checked && styles.boxOn]}>
          {checked ? <Text style={styles.tick}>✓</Text> : null}
        </View>
        <Text style={[type.sentence, { color: color.black, flexShrink: 1 }]}>{children}</Text>
      </Pressable>
      {right}
    </View>
  );
}

/** 읽기 전용 체크 줄 (첫 주 할 일 등): 끝난 일은 체크 + 회색 취소선 */
export function CheckItem({ done, children, right }: { done: boolean; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.checkRow} accessibilityRole="checkbox" accessibilityState={{ checked: done }}>
      <View style={styles.checkTouch}>
        <View style={[styles.box, done && styles.boxOn]}>
          {done ? <Text style={styles.tick}>✓</Text> : null}
        </View>
        <Text style={[type.sentence, { color: done ? color.bodyGray : color.black, flexShrink: 1 }, done && { textDecorationLine: 'line-through' }]}>
          {children}
        </Text>
      </View>
      {right}
    </View>
  );
}

/** 결과·오류 한 줄. tone=error 는 작은 빨간 글자(#C4250F) */
export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'error' }) {
  if (!children) return null;
  return (
    <Text style={[type.sentence, { color: tone === 'error' ? color.textRed : color.black }]}>{children}</Text>
  );
}

const styles = StyleSheet.create({
  block: { gap: space(2) },
  input: {
    ...font.bodyBold,
    fontSize: 22,
    color: color.black,
    paddingVertical: space(2),
    borderBottomWidth: line.row,
    borderBottomColor: color.line,
    outlineStyle: 'none',
  } as object,
  pin: { ...font.display, fontSize: 40, letterSpacing: 18, paddingVertical: space(1) },
  checkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(3), minHeight: layout.minTouch },
  checkTouch: { flexDirection: 'row', alignItems: 'center', gap: space(3), flex: 1, minHeight: layout.minTouch },
  box: { width: 24, height: 24, borderWidth: line.check, borderColor: color.checkLine, borderRadius: radius.check, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: color.black, borderColor: color.black },
  tick: { color: color.cream, ...font.bodyBold, fontSize: 15, lineHeight: 18 },
});

/** 숫자 4자리 입력: 숫자 키패드, 가려서 표시, 큰 글자 */
export function PinField({
  label, value, onChange, autoFocus, onSubmit,
}: { label: string; value: string; onChange: (v: string) => void; autoFocus?: boolean; onSubmit?: () => void }) {
  return (
    <View style={styles.block}>
      <Label>{label}</Label>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^0-9]/g, '').slice(0, 4))}
        keyboardType="number-pad"
        inputMode="numeric"
        secureTextEntry
        autoComplete="off"
        accessibilityLabel={label}
        autoFocus={autoFocus}
        onSubmitEditing={onSubmit}
        placeholder="····"
        placeholderTextColor={color.gray}
        style={[styles.input, styles.pin]}
      />
    </View>
  );
}
