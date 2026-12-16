import { StyleSheet, View } from 'react-native';
import { color } from '../theme';

/** 스위치 모양만 (누르기는 감싼 줄이 받는다). 켜짐 = 검정 바탕 — 인증 완료 화면 '사진 숨기기'와 같은 모양 */
export function Toggle({ on }: { on: boolean }) {
  return (
    <View style={[styles.sw, on && styles.swOn]}>
      <View style={[styles.knob, on && styles.knobOn]} />
    </View>
  );
}

const styles = StyleSheet.create({
  sw: { width: 50, height: 30, borderRadius: 15, backgroundColor: color.line, padding: 3, flexShrink: 0 },
  swOn: { backgroundColor: color.black },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: color.paper },
  knobOn: { marginLeft: 20, backgroundColor: color.cream },
});
