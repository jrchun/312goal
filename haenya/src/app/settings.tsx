import Constants from 'expo-constants';
import { Redirect, router } from 'expo-router';
import { ReactNode, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Check, Field, Label, Notice, PinField } from '../components/Form';
import { IS_TOSS } from '../lib/target';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { deleteMyAccount, leaveGroup } from '../lib/account';
import { errorMessage } from '../lib/errors';
import { copyOrShareInvite } from '../lib/invite';
import { isTossAccount, nextRoute, profileComplete, useSession } from '../lib/session';
import { useScreenFocused } from '../lib/useScreenFocused';
import { supabase } from '../lib/supabase';
import type { RestoreCandidate } from '../lib/types';
import { color, line, space, type } from '../theme';
import { T } from '../copy/settings';
import { isMovedToToss, TOSS_MOVE_OPEN } from '../lib/tossMove';
import { askPush, PUSH_ASK, stopPush } from '../lib/push';

type Msg = { text: string; tone: 'info' | 'error' } | null;

/** 문의처 (개인정보처리방침의 책임자 연락처와 같다, 사용자 확정) */
const CONTACT = 'jrchun1@naver.com';

/** 설정 — 닉네임, 내 올해 목표, (그룹장) 그룹 설정, 초대 링크, 로그아웃, 그룹 나가기, 회원 탈퇴 */
export default function Settings() {
  const s = useSession();
  const focused = useScreenFocused();
  const m = s.membership;
  const g = m?.group;
  const uid = s.session?.user.id;
  const isOwner = !!g && g.owner_id === uid;

  const [family, setFamily] = useState(s.profile?.family_name ?? '');
  const [given, setGiven] = useState(s.profile?.given_name ?? '');
  const [newPin, setNewPin] = useState('');
  const [members, setMembers] = useState<RestoreCandidate[]>([]);
  const [gName, setGName] = useState(g?.name ?? '');
  const [msg, setMsg] = useState<Record<string, Msg>>({});
  const [confirm, setConfirm] = useState<'leave' | 'delete' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (s.profile) {
      setFamily(s.profile.family_name ?? '');
      setGiven(s.profile.given_name ?? '');
    }
    if (g) setGName(g.name);
  }, [s.profile, g]);

  useEffect(() => {
    if (!isOwner || !g) return;
    supabase.rpc('restore_candidates', { p_code: g.invite_code }).then(({ data }) =>
      setMembers(((data as RestoreCandidate[]) ?? []).filter((x) => x.user_id !== uid)),
    );
  }, [isOwner, g, uid]);

  // 웹: 이미 토스로 옮긴 계정이면 [토스로 옮기기]를 숨긴다
  const [moved, setMoved] = useState<boolean | null>(null);
  useEffect(() => {
    if (IS_TOSS || !TOSS_MOVE_OPEN || !uid) return;
    isMovedToToss().then(setMoved, () => setMoved(null));
  }, [uid]);

  // 토스판: 찌르기 알림 켜짐 여부 (템플릿 검수 통과 전에는 칸 자체가 없다)
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (!PUSH_ASK || !uid) return;
    supabase.rpc('toss_push_on').then(({ data }) => setPushOn(data === true));
  }, [uid]);
  const togglePush = async () => {
    setBusy('push');
    try {
      if (pushOn) {
        await stopPush();
        setPushOn(false);
        say('push', T.changed);
      } else if (await askPush()) {
        setPushOn(true);
        say('push', T.changed);
      } else say('push', T.pushFailed, 'error');
    } catch {
      say('push', T.pushFailed, 'error');
    }
    setBusy(null);
  };

  // 토스판에는 메뉴를 두지 않는다(2026-12-07 검수 반려: 토스 안 코드 입력 = 자체 로그인으로 봄). 웹 [토스에서 열기] 링크로만
  const showMove = !IS_TOSS && TOSS_MOVE_OPEN && moved === false;

  const say = (key: string, text: string, tone: 'info' | 'error' = 'info') => setMsg((x) => ({ ...x, [key]: { text, tone } }));

  const run = async (key: string, fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) => {
    setBusy(key);
    const { error } = await fn();
    setBusy(null);
    if (error) return say(key, errorMessage(error), 'error');
    await s.refresh();
    say(key, ok);
  };

  // 저장 버튼은 바꾼 칸 아래에만 나타난다 (사용자 확정 2026-11-10)
  const nameChanged = family.trim() !== (s.profile?.family_name ?? '') || given.trim() !== (s.profile?.given_name ?? '');

  if (focused && !s.loading && (!s.session || !profileComplete(s))) return <Redirect href={nextRoute(s) as never} />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/my'));

  return (
    <Screen>
      {/* 토스판은 위쪽 토스 바의 뒤로 버튼이 있어 자체 뒤로 버튼을 같이 두지 않는다(앱인토스 출시 체크리스트) */}
      {IS_TOSS ? null : (
        <View style={styles.top}>
          <Button variant="text" label={T.back} onPress={back} />
        </View>
      )}
      <Text style={[styles.title, IS_TOSS && styles.titleToss]}>{T.title}</Text>

      {/* 내 정보 / 그룹 / 계정 / 정보 로 묶는다 (예전엔 한 줄로 길게 이어지고 선이 겹쳤다) */}
      <Group title={T.groupMe} />
      <Section first>
        <View style={styles.nameRow}>
          <View style={styles.family}>
            <Field label={T.family} value={family} onChangeText={setFamily} maxLength={5} />
          </View>
          <View style={styles.given}>
            <Field label={T.given} value={given} onChangeText={setGiven} maxLength={10} />
          </View>
        </View>
        <Notice tone={msg.nick?.tone}>{msg.nick?.text}</Notice>
        {nameChanged ? (
        <Button
          label={T.saveName}
          busy={busy === 'nick'}
          disabled={!family.trim() || !given.trim()}
          onPress={() =>
            run(
              'nick',
              () =>
                supabase
                  .from('profiles')
                  .update({ family_name: family.trim(), given_name: given.trim(), nickname: `${family.trim()}${given.trim()}` })
                  .eq('id', uid!),
              T.changed,
            )
          }
        />
        ) : null}
      </Section>

      <Section>
        <Button variant="secondary" label={T.mochi} onPress={() => router.push('/mochi')} />
      </Section>

      {/* 토스 계정은 숫자 4자리가 없다(토스가 알아본다) */}
      {isTossAccount(s) ? null : (
      <Section>
        <PinField label={T.pin} value={newPin} onChange={setNewPin} />
        <Notice tone={msg.pin?.tone}>{msg.pin?.text}</Notice>
        {newPin.length === 4 ? (
          <Button
            label={T.savePin}
            busy={busy === 'pin'}
            onPress={async () => {
              await run('pin', () => supabase.rpc('set_my_pin', { p_pin: newPin }), T.pinChanged);
              setNewPin('');
            }}
          />
        ) : null}
      </Section>
      )}

      {m && g ? (
        <Section>
          {/* 목표는 모두 주 3회 · 올해 150(남은 날만큼)으로 고정 — 사용자 결정 2026-12-04 */}
          <Label>{T.myGoal}</Label>
          <Text style={type.caption}>{T.goalNow(g.weekly_goal, m.season_goal)}</Text>
        </Section>
      ) : null}

      {IS_TOSS && s.profile && uid ? (
        // 공개 순위(리그·전체)에 이름·이번 주 횟수가 보인다 → 빠질 수 있게 (2026-12-04)
        <Section>
          <Check
            checked={!s.profile.league_off}
            onToggle={() =>
              run('league', () => supabase.from('profiles').update({ league_off: !s.profile?.league_off }).eq('id', uid), T.changed)
            }
          >
            {T.leagueOn}
          </Check>
          <Text style={type.caption}>{T.leagueNote}</Text>
          <Notice tone={msg.league?.tone}>{msg.league?.text}</Notice>
        </Section>
      ) : null}

      {PUSH_ASK && s.profile && uid && pushOn !== null ? (
        <Section>
          <Check checked={pushOn} onToggle={() => busy !== 'push' && togglePush()}>
            {T.pushOn}
          </Check>
          <Text style={type.caption}>{T.pushNote}</Text>
          <Notice tone={msg.push?.tone}>{msg.push?.text}</Notice>
        </Section>
      ) : null}

      {g ? <Group title={T.groupGroup} /> : null}
      {isOwner && g ? (
        <Section first>
          <Text style={type.caption}>{T.groupSettings}</Text>
          <Field label={T.groupName} value={gName} onChangeText={setGName} maxLength={20} />
          <Notice tone={msg.group?.tone}>{msg.group?.text}</Notice>
          {gName.trim() !== g.name ? (
          <Button
            label={T.saveGroup}
            busy={busy === 'group'}
            disabled={!gName.trim()}
            onPress={() =>
              run(
                'group',
                () => supabase.from('groups').update({ name: gName.trim() }).eq('id', g.id),
                T.changed,
              )
            }
          />
          ) : null}
        </Section>
      ) : null}

      {isOwner && g && members.length ? (
        <Section>
          <Label>{T.resetTitle}</Label>
          <Text style={[type.caption]}>{T.resetNote}</Text>
          <Notice tone={msg.reset?.tone}>{msg.reset?.text}</Notice>
          {members.map((mm) => (
            <View key={mm.user_id} style={styles.memberRow}>
              <Text style={[type.sentence, { color: color.black }]}>{mm.display_name}</Text>
              {mm.can_pin ? (
                <Button
                  variant="text"
                  label={T.reset}
                  onPress={async () => {
                    const { data, error } = await supabase.rpc('reset_member_pin', { p_group_id: g.id, p_user: mm.user_id });
                    if (error) return say('reset', errorMessage(error), 'error');
                    say('reset', T.resetDone(mm.given_name ?? mm.display_name, data as string));
                  }}
                />
              ) : (
                <Text style={type.caption}>{mm.claimable ? T.notYet : mm.toss ? T.tossAccount : T.kakaoAccount}</Text>
              )}
            </View>
          ))}
        </Section>
      ) : null}

      {g ? (
        <Section first={!isOwner}>
          <Label>{T.invite}</Label>
          <Notice tone={msg.invite?.tone}>{msg.invite?.text}</Notice>
          <Button
            variant="secondary"
            label={T.copyInvite}
            onPress={async () => {
              const r = await copyOrShareInvite(g.id);
              if (r === 'copied') say('invite', T.copied);
            }}
          />
        </Section>
      ) : null}

      <Group title={T.groupAccount} />
      {/* 웹 계정 → 토스로 옮기기 (2026-12-06). 웹: 토스판 받는 쪽이 출시된 뒤(TOSS_MOVE_OPEN)·아직 안 옮겼을 때 / 토스판: 아직 토스 계정일 때(가져오기) */}
      {showMove ? (
        <Section first>
          <Button variant="secondary" label={T.move} onPress={() => router.push(IS_TOSS ? '/move' : '/moving')} />
          <Text style={type.caption}>{T.moveNote}</Text>
        </Section>
      ) : null}
      {/* 토스 계정은 로그아웃이 없다(토스 앱에서 열면 다시 자동으로 들어온다) */}
      {isTossAccount(s) ? null : (
      <Section first={!showMove}>
        <Button
          variant="secondary"
          label={T.logout}
          arrow={false}
          onPress={async () => {
            await s.signOut();
            router.replace('/');
          }}
        />
      </Section>
      )}

      <Section first={isTossAccount(s) && !showMove}>
        <Label>{T.danger}</Label>
        <Notice tone={msg.danger?.tone}>{msg.danger?.text}</Notice>
        {g ? (
          confirm === 'leave' ? (
            <>
              <Text style={[type.sentence, styles.warn]}>
                {T.leaveWarn(isOwner)}
              </Text>
              <Button
                variant="poke"
                label={T.leaveConfirm}
                busy={busy === 'leave'}
                onPress={async () => {
                  setBusy('leave');
                  try {
                    await leaveGroup(g.id, uid!);
                    await s.refresh();
                    router.replace('/create-group');
                  } catch (e) {
                    say('danger', errorMessage(e), 'error');
                  }
                  setBusy(null);
                }}
              />
              <Button variant="text" label={T.cancel} onPress={() => setConfirm(null)} />
            </>
          ) : (
            <Button variant="text" label={T.leave} onPress={() => setConfirm('leave')} />
          )
        ) : null}
        {confirm === 'delete' ? (
          <>
            <Text style={[type.sentence, styles.warn]}>{T.deleteWarn}</Text>
            <Button
              variant="poke"
              label={T.deleteConfirm}
              busy={busy === 'delete'}
              onPress={async () => {
                setBusy('delete');
                try {
                  await deleteMyAccount(g?.id ?? null, uid!);
                  await s.refresh();
                  router.replace('/');
                } catch (e) {
                  say('danger', errorMessage(e), 'error');
                }
                setBusy(null);
              }}
            />
            <Button variant="text" label={T.cancel} onPress={() => setConfirm(null)} />
          </>
        ) : (
          <Button variant="text" label={T.deleteAccount} onPress={() => setConfirm('delete')} />
        )}
      </Section>

      {/* 약관·방침·문의·버전: 가입 뒤에도 다시 볼 수 있게 */}
      <Group title={T.groupInfo} />
      <Section first>
        <View style={styles.links}>
          <Button variant="text" label={T.terms} onPress={() => router.push('/terms')} />
          <Button variant="text" label={T.privacy} onPress={() => router.push('/privacy')} />
        </View>
        <Text style={type.caption}>{T.contact(CONTACT)}</Text>
        <Text style={type.caption}>{T.version(Constants.expoConfig?.version ?? '1.0.0')}</Text>
      </Section>
      <View style={{ height: space(10) }} />
    </Screen>
  );
}

/** 묶음 제목 (구획 선 + 작은 제목) */
function Group({ title }: { title: string }) {
  return (
    <View style={styles.group}>
      <Rule />
      <Text style={styles.groupTitle}>{title}</Text>
    </View>
  );
}

function Section({ children, first }: { children: ReactNode; first?: boolean }) {
  return <View style={[styles.section, first && styles.sectionFirst]}>{children}</View>;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', paddingTop: space(2) },
  titleToss: { paddingTop: space(6) },
  title: { ...type.rankName, fontSize: 56, lineHeight: 60, color: color.black, paddingBottom: space(3) },
  group: { paddingTop: space(8) },
  groupTitle: { ...type.rankName, fontSize: 26, lineHeight: 30, color: color.black, paddingTop: space(2) },
  // 묶음 안의 칸은 선 없이 간격만 (입력칸 밑줄과 구분선이 겹쳐 보이던 문제)
  section: { gap: space(3), paddingTop: space(6) },
  sectionFirst: { paddingTop: space(4) },
  links: { flexDirection: 'row', gap: space(5) },
  warn: { color: color.textRed },
  nameRow: { flexDirection: 'row', gap: space(4) },
  family: { width: 96 },
  given: { flex: 1 },
  memberRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
