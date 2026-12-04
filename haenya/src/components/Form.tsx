import { ReactNode, useState } from 'react';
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

/** 숫자 고르기: − 큰 숫자 + */
export function Stepper({
  label, value, onChange, min, max, step = 1, unit,
}: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  // 숫자를 눌러 바로 입력할 수도 있다 (150으로 맞추려면 +를 14번 눌러야 했다). 다 쓰면(포커스 해제) 범위 안으로
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft == null) return;
    const n = parseInt(draft, 10);
    if (!Number.isNaN(n)) onChange(clamp(n));
    setDraft(null);
  };
  return (
    <View style={styles.block}>
      <Label>{label}</Label>
      <View style={styles.stepRow}>
        <StepButton label="−" onPress={() => onChange(clamp(value - step))} disabled={value <= min} />
        <View style={styles.stepMid}>
          <TextInput
            value={draft ?? String(value)}
            onChangeText={(t) => setDraft(t.replace(/[^0-9]/g, '').slice(0, 4))}
            onFocus={() => setDraft(String(value))}
            onBlur={commit}
            onSubmitEditing={commit}
            keyboardType="number-pad"
            inputMode="numeric"
            selectTextOnFocus
            accessibilityLabel={label}
            style={[styles.stepValue, styles.stepInput, { width: Math.max(2, (draft ?? String(value)).length) * 40 + 4 }]}
          />
          {unit ? <Text style={styles.stepUnit}>{unit}</Text> : null}
        </View>
        <StepButton label="+" onPress={() => onChange(clamp(value + step))} disabled={value >= max} />
      </View>
    </View>
  );
}

function StepButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={[styles.stepBtn, disabled && { borderColor: color.gray }]}
    >
      <Text style={[styles.stepBtnText, disabled && { color: color.gray }]}>{label}</Text>
    </Pressable>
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
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBtn: {
    width: layout.minTouch + space(2),
    height: layout.minTouch + space(2),
    borderWidth: line.box,
    borderColor: color.black,
    borderRadius: radius.button,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // − 와 + 굵기·크기가 달라 보이던 문제: 제목 글꼴 대신 본문 굵은 글꼴, 같은 크기·줄 높이
  stepBtnText: { ...font.bodyBold, fontSize: 26, lineHeight: 30, color: color.black, textAlign: 'center' },
  stepValue: { ...font.display, fontSize: 64, lineHeight: 70, color: color.black },
  stepMid: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center' },
  stepInput: { textAlign: 'right', padding: 0, outlineStyle: 'none' } as object,
  stepUnit: { ...font.display, fontSize: 28, color: color.gray },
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
