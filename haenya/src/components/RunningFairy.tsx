import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Mochi } from './Mochi';
import { DEFAULT_AVATAR, wallColor } from '../lib/mochi';
import { radius, space } from '../theme';

/**
 * 첫 화면 가운데: 회색 칸 안에서 달리는 기본 했나요정(웹·토스 같은 모양, 2026-12-12 토스판 → 2026-12-13 웹도).
 * 칸 크기를 잰 뒤 들어가는 가장 큰 120의 배수(최대 240)로 그린다(도트 정수 배율 규칙).
 */
export function RunningFairy() {
  const [size, setSize] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize(Math.min(height, width) >= 240 ? 240 : 120);
  };
  return (
    <View style={styles.box} onLayout={onLayout} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {size ? <Mochi avatar={DEFAULT_AVATAR} exercise="run" size={size} crop="square" motion /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    minHeight: 180,
    maxHeight: 360,
    marginTop: space(5),
    borderRadius: radius.card,
    backgroundColor: wallColor(DEFAULT_AVATAR),
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
});
