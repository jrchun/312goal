import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { color, layout, radius, space, type } from '../../theme';

type Variant = 'primary' | 'secondary' | 'poke' | 'text';

/**
 * 토스판 버튼 (TDS 모양: 둥근 모서리, 글자 가운데, 화살표 없음). 원래: src/components/Button.tsx
 * primary: 빨강 + 흰 글자 / secondary: 연회색 + 검정 글자 / poke: 작은 빨강(fill이면 큰) / text: 회색 글자
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  busy,
  fill,
}: {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  arrow?: boolean;
  disabled?: boolean;
  busy?: boolean;
  fill?: boolean;
}) {
  if (variant === 'text') {
    return (
      <Pressable accessibilityRole="link" onPress={onPress} disabled={disabled} style={styles.textBtn}>
        <Text style={[type.button, styles.textLabel]}>{label}</Text>
      </Pressable>
    );
  }
  const v = variants[variant];
  const small = variant === 'poke' && !fill;
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [styles.base, small && styles.small, v.box, fill && styles.fill, disabled && styles.disabled, pressed && styles.pressed]}
    >
      {busy ? <ActivityIndicator color={v.text} /> : (
        <Text style={[type.button, small && styles.smallLabel, { color: v.text }]} numberOfLines={1}>{label}</Text>
      )}
    </Pressable>
  );
}

const variants = {
  primary: { box: { backgroundColor: color.red }, text: color.cream },
  secondary: { box: { backgroundColor: color.surface }, text: color.black },
  poke: { box: { backgroundColor: color.red, alignSelf: 'flex-start' as const }, text: '#141414' },
};

const styles = StyleSheet.create({
  base: {
    minHeight: 56,
    paddingHorizontal: space(5),
    borderRadius: radius.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { minHeight: 36, paddingHorizontal: space(3), borderRadius: 10 },
  smallLabel: { fontSize: 14, lineHeight: 18 },
  fill: { alignSelf: 'stretch' },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.8 },
  textBtn: { minHeight: layout.minTouch, alignItems: 'center', justifyContent: 'center' },
  textLabel: { color: color.bodyGray, fontSize: 15 },
});
