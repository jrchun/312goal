import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { Notice } from './Form';
import { RankRow } from './RankRow';
import { Rule } from './Rule';
import { makeBragCard } from '../lib/cards';
import { checkDate, weekShort } from '../lib/dates';
import { inviteUrl } from '../lib/invite';
import { createInvite } from '../lib/inviteToken';
import { shareCardToKakao } from '../lib/kakao';
import { supabase } from '../lib/supabase';
import { League, leagueKey, loadLeague, type LeagueRow } from '../lib/league';
import { useCache } from '../lib/cache';
import { toAvatar } from '../lib/mochi';
import { isGuest, useSession } from '../lib/session';
import { color, radius, space, type } from '../theme';
import { T } from '../copy/group';

type Row = LeagueRow;
type Everyone = { total: number; me: Row | null } | null;

/**
 * 이번 주 리그 (토스판, 사용자 결정 2026-12-04 · 2026-12-10 "그룹 / 이번 주 리그" 두 칸으로, 전체는 리그 위 한 줄).
 * 모르는 사람들이라 이름 찌르기 대신 [내 기록으로 찌르기] = 내 기록 카드를 내 친구에게(링크는 우리 그룹 초대).
 * DB `league_board()` · `everyone_board()` — 토스 계정이 아니거나 빠지기를 골랐으면 null.
 */
export function PublicRank({ group, uid }: { group: { id: string; name: string }; uid: string }) {
  const guest = isGuest(useSession());
  // 홈 리그 줄과 같은 임시 저장 (순위 탭을 다시 열면 바로 보이고 뒤에서 새로 읽는다)
  const league = useCache<League>(leagueKey(uid));
  const [all, setAll] = useState<Everyone>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    loadLeague(uid).catch(() => {
      if (alive) setMsg(T.bragFailed);
    });
    // 전체는 리그 위 한 줄(상위 N%)에만 쓴다. 못 읽어도 리그는 그대로
    supabase.rpc('everyone_board').then(({ data }) => {
      if (alive) setAll((data as Everyone) ?? null);
    });
    return () => {
      alive = false;
    };
  }, [uid]);

  if (league === undefined) return <Text style={type.caption}>{T.loading}</Text>;
  if (league === null) return <Text style={[type.sentence, { color: color.black }]}>{T.publicOff}</Text>;

  // 이름 없는 손님은 내 줄을 기본 이름 '친구' 대신 '나'로 (2026-12-19, 손님은 '친구'라고 부르지 않는다)
  const rows = guest ? league.rows.map((r) => (r.is_me ? { ...r, name: T.meName } : r)) : league.rows;
  const me = rows.find((r) => r.is_me);
  // 한 번 더 하면 몇 위? = 나보다 횟수가 많은 사람 중, 나 +1 이하인 사람 수만큼 올라간다
  const nextPlace = me ? 1 + rows.filter((r) => !r.is_me && r.week_count > me.week_count + 1).length : 0;
  const hint = !me ? '' : me.rank === 1 ? (me.week_count > 0 ? T.topPlace : '') : nextPlace < me.rank ? T.nextPlace(nextPlace) : '';
  const pct = all?.me && all.total ? Math.max(1, Math.ceil((all.me.rank / all.total) * 100)) : 0;
  const place = me ? T.leaguePlace(me.rank) : '';

  const brag = async () => {
    if (!me) return;
    setBusy(true);
    setMsg('');
    try {
      // 링크는 3일짜리 초대장 → 받은 사람이 들어오면 우리 그룹 멤버
      const [image, token] = await Promise.all([
        makeBragCard({ name: me.name, weekLabel: weekShort(checkDate()), weekCount: me.week_count, place }),
        createInvite(group.id),
      ]);
      await shareCardToKakao({
        image,
        title: T.bragTitle(me.name, me.week_count),
        description: T.bragDescription,
        link: inviteUrl(token),
        buttonTitle: T.bragButton,
      });
      setMsg(T.bragSent);
    } catch (e) {
      if (!(e instanceof Error && e.message === 'CANCELLED')) setMsg(T.bragFailed);
    }
    setBusy(false);
  };

  return (
    <View>
      {me ? (
        <View style={styles.summary}>
          <Text style={[type.rankName, { color: color.black }]}>{place}</Text>
          {pct ? <Text style={[type.caption, { color: color.black }]}>{T.allLine(all!.total, pct)}</Text> : null}
        </View>
      ) : null}
      {rows.map((r) => (
        <RankRow
          key={`${r.rank}-${r.name}-${r.is_me}`}
          rank={r.rank}
          name={r.name}
          value={T.thisWeek(r.week_count)}
          isMe={r.is_me}
          mochi={{ avatar: toAvatar(r.mochi), exercise: r.exercise }}
          compact
        />
      ))}
      <Rule weight="row" />
      <Text style={[type.caption, styles.note]}>{T.leagueNote(rows.length)}</Text>
      {hint ? <Text style={[type.sentence, styles.hint]}>{hint}</Text> : null}
      <View style={styles.cta}>
        <Notice>{msg}</Notice>
        <Button variant="poke" fill label={T.brag} onPress={brag} busy={busy} disabled={!me} />
        <Text style={type.caption}>{T.bragNote}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space(2), backgroundColor: color.surface, borderRadius: radius.card, paddingHorizontal: space(4), paddingVertical: space(3), marginBottom: space(2) },
  note: { paddingTop: space(2) },
  hint: { color: color.black, paddingTop: space(2) },
  cta: { gap: space(2), paddingTop: space(4) },
});
