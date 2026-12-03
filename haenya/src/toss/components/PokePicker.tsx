import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { BoardRow } from '../../lib/types';
import { color, font, layout, space, type } from '../../theme';
import { Button } from '../../components/Button';
import { T } from '../../copy/components';

/**
 * 토스판 찌르기 창: 아래에서 올라오는 둥근 시트(TDS BottomSheet 모양) + 이름 동그라미 줄.
 * 동작은 원래와 같다. 원래: src/components/PokePicker.tsx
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
          <View style={styles.handle} />
          <Text style={styles.title}>{T.pokeTitle}</Text>
          <Text style={[type.caption, styles.caption]}>{T.pokeCaption}</Text>
          <ScrollView style={styles.list}>
            {members.length > 1 ? (
              <Row
                avatar={T.pokeAllName}
                name={T.pokeAllName}
                sub={T.pokeAllCaption(members.length)}
                label={pokedAll ? T.poked : T.pokeAll}
                done={pokedAll}
                onPress={onPokeAll}
              />
            ) : null}
            {members.map((r) => (
              <Row
                key={r.user_id}
                avatar={r.nickname}
                name={r.nickname}
                silent={r.days_silent >= 3}
                sub={(r.weekly_goal == null ? T.pokeAnnual(r.week_count, r.season_count, r.season_goal) : T.pokeWeekly(r.week_count, r.weekly_goal))
                  + (r.days_silent >= 2 ? T.silentTail(r.days_silent) : '')}
                label={poked[r.user_id] ? T.poked : T.poke}
                done={!!poked[r.user_id]}
                onPress={() => onPoke(r)}
              />
            ))}
          </ScrollView>
          <Button variant="secondary" label={T.close} onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Row({ avatar, name, sub, label, done, onPress, silent }: {
  avatar: string; name: string; sub: string; label: string; done: boolean; onPress: () => void; silent?: boolean;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.avatar}><Text style={styles.avatarText} numberOfLines={1}>{[...avatar].slice(0, 2).join('')}</Text></View>
      <View style={styles.mid}>
        <Text style={[styles.name, silent && styles.strike]} numberOfLines={1}>{name}</Text>
        <Text style={[type.caption, silent && { color: color.textRed }]} numberOfLines={1}>{sub}</Text>
      </View>
      <Button variant="poke" label={label} disabled={done} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: color.scrim, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%', maxWidth: layout.maxWidth, backgroundColor: color.cream, maxHeight: '80%',
    borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: space(5), paddingTop: space(3), paddingBottom: space(5), gap: space(2),
  },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: color.line, marginBottom: space(3) },
  title: { ...font.bodyBold, fontSize: 22, lineHeight: 30, color: color.black },
  caption: { fontSize: 15, lineHeight: 22, marginBottom: space(2) },
  list: { flexGrow: 0, marginBottom: space(2) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 64 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.highlight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { ...font.bodyBold, fontSize: 14, color: color.textRed },
  mid: { flex: 1, gap: 2 },
  name: { ...font.bodySemi, fontSize: 17, color: color.black },
  strike: { textDecorationLine: 'line-through', textDecorationColor: color.red, color: color.bodyGray },
});
