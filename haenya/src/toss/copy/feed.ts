/** 토스판: 그룹 소식 한 줄 문구 (해요체). 웹판은 src/copy/feed.ts. 새 종류를 DB에 추가하면 두 파일 다 고친다. */
import type { FeedEvent } from '../../lib/feed';

const EX: Record<string, string> = { strength: '근력', run: '러닝', yoga: '요가', home: '홈트' };
const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);
const n = (name: string) => `${name} 님`;

/** 소식 한 줄. warn = 감시용(숫자 초기화)이라 빨간 글씨. 모르는 종류면 null */
export function feedText(e: FeedEvent): { text: string; warn?: boolean } | null {
  const d = e.data;
  const a = n(d.actor_name ?? '누군가');
  const t = n(d.target_name ?? '누군가');
  switch (e.kind) {
    case 'checkin': {
      const weekly = num(d.weekly_goal);
      const count = weekly == null ? `올해 ${num(d.season_count) ?? 0}번째예요.` : `이번 주 ${num(d.week_count) ?? 0}/${weekly}.`;
      const min = num(d.after_nudge_min);
      const after = min == null ? '' : ` 찔리고 ${min < 60 ? `${Math.max(1, min)}분` : `${Math.round(min / 60)}시간`} 만이에요.`;
      const bonus = d.bonus === true ? ' 2+1 보너스.' : '';
      const ex = EX[String(d.exercise)] ? ` ${EX[String(d.exercise)]}.` : '';
      return { text: `${a}이 인증했어요.${ex} ${count}${bonus}${d.verified === false ? ' 날짜 미확인.' : ''}${after}` };
    }
    case 'nudge': {
      const k = num(d.week_nudged) ?? 1;
      return { text: `${a}이 ${t}을 찔렀어요.${k >= 2 ? ` 이번 주 ${k}번째예요.` : ''}` };
    }
    case 'nudge_all':
      return { text: `${a}이 다 같이 찔렀어요. ${num(d.count) ?? 0}명.` };
    case 'milestone':
      return { text: `${a}이 ${num(d.count) ?? 0}회를 채웠어요.` };
    case 'goal_done':
      return { text: `${a}이 올해 목표를 달성했어요. ${num(d.count) ?? 0}회.` };
    case 'overtake': {
      const passed = Array.isArray(d.passed) ? (d.passed as string[]).map(n) : [];
      return passed.length ? { text: `${a}이 ${passed.join('·')}을 제치고 ${num(d.rank) ?? ''}등이 됐어요.` } : null;
    }
    case 'silence':
      return { text: `${t}, ${num(d.days) ?? 0}일째 소식이 없어요.` };
    case 'pin_reset':
      return { text: `그룹장 ${a}이 ${t}의 숫자를 초기화했어요.`, warn: true };
    case 'goal_change':
      return { text: `${a}의 올해 목표가 바뀌었어요. ${d.from} → ${d.to}.` };
    case 'checkin_delete': {
      const [, m, day] = String(d.date ?? '').split('-');
      return { text: `${a}이 ${Number(m)}월 ${Number(day)}일 인증을 지웠어요.` };
    }
    case 'photo_remove': {
      const [, m, day] = String(d.date ?? '').split('-');
      return { text: `${a}이 ${Number(m)}월 ${Number(day)}일 인증 사진을 지웠어요. 횟수는 그대로예요.` };
    }
    case 'group_rename':
      return { text: `그룹 이름이 바뀌었어요. ${d.from} → ${d.to}.` };
    case 'weekly_goal':
      if (d.to == null) return { text: '주간 목표가 없어졌어요. 이제 올해 목표만 봐요.' };
      if (d.from == null) return { text: `주간 목표가 생겼어요. 주 ${d.to}회.` };
      return { text: `주간 목표가 바뀌었어요. ${d.from} → ${d.to}회.` };
    case 'join':
      return { text: `${a}이 들어왔어요.` };
    case 'seat':
      return { text: `${a}이 자리를 찾아 들어왔어요.` };
    case 'leave':
      return { text: `${a}이 나갔어요.` };
    case 'owner_change':
      return { text: `이제 ${t}이 그룹장이에요.` };
    case 'rename':
      return { text: `${n(String(d.from))}이 이름을 ${d.to}(으)로 바꿨어요.` };
    default:
      return null;
  }
}
