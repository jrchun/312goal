import { useMemo, useRef, useState } from 'react';
import { type HostInstance, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { paletteAt, paletteStops } from '../lib/mochi';
import { color, line, radius } from '../theme';

/** 색 → 팔레트 위의 가장 가까운 위치(0~1). 저장된 색으로 손잡이 자리를 찾을 때 */
function nearestT(hex: string, kind: 'body' | 'band'): number {
  const to = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = to(hex);
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i <= 240; i++) {
    const [r2, g2, b2] = to(paletteAt(i / 240, kind));
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i / 240;
    }
  }
  return best;
}

let gid = 0;
const KNOB = 28;
const H = 32;

/**
 * 연속 색 팔레트 막대 (사용자 요청 2026-12-03). 누르거나 끌면 그 자리 색이 골라진다.
 * 앞쪽은 색상환, 끝은 흰색 → 검정(머리띠) / 회색(몸).
 */
export function ColorStrip({ value, kind, onChange, label }: { value: string; kind: 'body' | 'band'; onChange: (hex: string) => void; label: string }) {
  const id = useMemo(() => `cs${(gid++).toString(36)}`, []);
  const stops = useMemo(() => paletteStops(kind, 25), [kind]);
  const [t, setT] = useState(() => nearestT(value, kind));
  const [w, setW] = useState(0);
  const ref = useRef<HostInstance>(null);
  const left = useRef(0);

  // 밖에서 값이 바뀌면(기본으로 되돌리기 등) 손잡이도 따라간다
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (paletteAt(t, kind) !== value) setT(nearestT(value, kind));
  }

  const pick = (pageX: number) => {
    if (!w) return;
    const nt = Math.max(0, Math.min(1, (pageX - left.current) / w));
    setT(nt);
    const hex = paletteAt(nt, kind);
    setSeen(hex);
    onChange(hex);
  };

  return (
    <View
      ref={ref}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const x = e.nativeEvent.pageX;
        ref.current?.measure((_x, _y, _w, _h, px) => {
          left.current = px;
          pick(x);
        });
      }}
      onResponderMove={(e) => pick(e.nativeEvent.pageX)}
      style={[styles.wrap, Platform.OS === 'web' ? (webNoScroll as object) : null]}
    >
      <View style={styles.bar}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
              {stops.map((c, i) => <Stop key={i} offset={i / (stops.length - 1)} stopColor={c} />)}
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
      {w ? <View pointerEvents="none" style={[styles.knob, { left: t * w - KNOB / 2, backgroundColor: value }]} /> : null}
    </View>
  );
}

// 웹: 막대를 끄는 동안 화면이 같이 스크롤되지 않게
const webNoScroll = { touchAction: 'none', cursor: 'pointer' };

const styles = StyleSheet.create({
  wrap: { height: KNOB + 8, justifyContent: 'center', marginHorizontal: KNOB / 2 },
  bar: { height: H - 14, borderRadius: radius.button, overflow: 'hidden', borderWidth: 1, borderColor: color.line },
  knob: { position: 'absolute', top: 4, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: line.box + 1, borderColor: color.black },
});
