import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { splitName } from '../lib/names';
import { color, font, layout, line, radius, space, type } from '../theme';
import { SIGNUP as T } from '../copy/signup';

export type Name = { family: string; given: string };

/**
 * 이름 한 칸 (사용자 결정 2026-12-19). "천성우" → 성 천 · 이름 성우 미리 보여 주고 [바꾸기]로 두 칸.
 * 한글 2~5자가 아니면(외자·외국 이름) 저절로 두 칸. onChange는 저장 가능한 이름이 되면 값, 아니면 null.
 * 한글 조합 중에는 미리보기를 안 바꾼다(반쪽 글자 "성ㅇ" 방지).
 */
export function NameField({ onChange, onSubmit, autoFocus }: { onChange: (n: Name | null) => void; onSubmit?: () => void; autoFocus?: boolean }) {
  const [full, setFull] = useState('');
  const [two, setTwo] = useState(false);
  const [family, setFamily] = useState('');
  const [given, setGiven] = useState('');
  const auto = splitName(full);
  const manual = two || (!!full.trim() && !auto && full.trim().length > 1 && !/^[가-힣ㄱ-ㅎㅏ-ㅣ]+$/.test(full.trim()));

  const emit = (v: Name | null) => {
    const f = v?.family.trim() ?? '';
    const g = v?.given.trim() ?? '';
    onChange(f && g && f.length <= 5 && g.length <= 10 ? { family: f, given: g } : null);
  };

  if (manual) {
    return (
      <View style={styles.row2}>
        <View style={styles.family}>
          <Text style={type.caption}>{T.family}</Text>
          <TextInput
            value={family}
            onChangeText={(t) => { setFamily(t); emit({ family: t, given }); }}
            maxLength={5}
            accessibilityLabel={T.family}
            style={styles.input}
            autoFocus
          />
        </View>
        <View style={styles.given}>
          <Text style={type.caption}>{T.given}</Text>
          <TextInput
            value={given}
            onChangeText={(t) => { setGiven(t); emit({ family, given: t }); }}
            maxLength={10}
            accessibilityLabel={T.given}
            onSubmitEditing={onSubmit}
            enterKeyHint="done"
            style={styles.input}
          />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.block}>
      <TextInput
        value={full}
        onChangeText={(t) => {
          setFull(t);
          const s = splitName(t);
          emit(s);
          if (s) { setFamily(s.family); setGiven(s.given); }
        }}
        maxLength={15}
        placeholder={T.nameHint}
        placeholderTextColor={color.gray}
        accessibilityLabel={T.nameHint}
        autoComplete="name"
        autoFocus={autoFocus}
        onSubmitEditing={onSubmit}
        enterKeyHint="done"
        style={[styles.input, styles.one]}
      />
      {auto ? (
        <View style={styles.preview}>
          <Text style={type.caption}>{T.split(auto.family, auto.given)}</Text>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setTwo(true)} style={styles.change}>
            <Text style={[type.caption, styles.changeText]}>{T.splitChange}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space(1) },
  input: {
    ...font.bodyBold, fontSize: 20, color: color.black, paddingVertical: space(2),
    borderBottomWidth: line.row, borderBottomColor: color.line, outlineStyle: 'none',
  } as object,
  one: { borderWidth: line.check, borderColor: color.black, borderRadius: radius.check * 2, paddingHorizontal: space(3), minHeight: layout.minTouch + 8 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: space(2), minHeight: layout.minTouch },
  change: { minHeight: layout.minTouch, justifyContent: 'center' },
  changeText: { color: color.black, textDecorationLine: 'underline' },
  row2: { flexDirection: 'row', gap: space(4) },
  family: { width: 96, gap: space(1) },
  given: { flex: 1, gap: space(1) },
});
