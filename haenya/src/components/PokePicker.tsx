import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { BoardRow } from '../lib/types';
import { color, font, layout, line, space, type } from '../theme';
import { Button } from './Button';
import { T } from '../copy/components';

/**
 * 누구 찌를까? — 오늘 아직 인증 안 한 멤버 중에서 직접 고른다 (사용자 결정 2026-11-10: 무소식 기준 대신 직접 선택).
 * 같은 사람은 하루 1번(DB send_nudge). 오늘 이미 찌른 사람만 "찔렀다"로 막히고, 다른 사람은 따로 찌를 수 있다.
 * 맨 위 "얘들아": 오늘 안 한 사람 전부를 한 장으로 (단톡방용, 하루 1번, DB send_group_nudge).
 */
export function PokePicker({
  visible, members, poked, pokedAll, onPoke, onPokeAll, onClose,
}: {
  visible: boolean;
  members: BoardRow[];
  poked: Record<string, boolean>;
  pokedAll: boolean;
  onPoke: (r: BoardRow) => void;
  onPokeAll: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Text style={styles.title}>{T.pokeTitle}</Text>
          <View style={styles.rule} />
          <Text style={[type.caption, styles.caption]}>{T.pokeCaption}</Text>
          <ScrollView style={styles.list}>
            {members.length > 1 ? (
              <View style={styles.row}>
                <View style={styles.left}>
                  <Text style={{ ...font.display, fontSize: 26, color: color.black }}>{T.pokeAllName}</Text>
                  <Text style={type.caption}>{T.pokeAllCaption(members.length)}</Text>
                </View>
                <Button variant="poke" label={pokedAll ? T.poked : T.pokeAll} disabled={pokedAll} onPress={onPokeAll} />
              </View>
            ) : null}
            {members.map((r) => (
              <View key={r.user_id} style={styles.row}>
                <View style={styles.left}>
                  <Text style={{ ...font.display, fontSize: 26, color: color.black }}>{r.nickname}</Text>
                  <Text style={type.caption}>
                    {r.weekly_goal == null ? T.pokeAnnual(r.week_count, r.season_count, r.season_goal) : T.pokeWeekly(r.week_count, r.weekly_goal)}
                    {r.days_silent >= 2 ? T.silentTail(r.days_silent) : ''}
                  </Text>
                </View>
                <Button variant="poke" label={poked[r.user_id] ? T.poked : T.poke} disabled={poked[r.user_id]} onPress={() => onPoke(r)} />
              </View>
            ))}
          </ScrollView>
          <Button variant="secondary" label={T.close} arrow={false} onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: color.scrim, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: layout.maxWidth, backgroundColor: color.cream, padding: space(5), gap: space(3), maxHeight: '80%' },
  title: { ...font.display, fontSize: 40, lineHeight: 44, color: color.black },
  rule: { height: line.section, backgroundColor: color.black },
  caption: { color: color.bodyGray },
  list: { flexGrow: 0 },
  row: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(3),
    minHeight: layout.minTouch + space(4), borderTopWidth: line.row, borderTopColor: color.black,
  },
  left: { gap: 2, flexShrink: 1 },
});
