/**
 * 모찌 캐릭터 (사용자 확정 2026-12-03).
 * 인증할 때 그룹에 사진 대신(또는 사진과 함께) 올라가는 그림. 모양은 SVG 문자열 하나로 만든다 →
 * 화면(`Mochi` 부품)과 카드 그리기(canvas) 어디서든 같은 그림을 쓴다.
 *
 * 꾸미기는 두 가지만: 몸 색(시작색·끝색 + 그라데이션 모양) / 머리띠 색.
 * 운동은 4가지: 근력 · 러닝 · 요가 · 홈트 (인증할 때마다 고른다).
 *
 * 외곽선 정리: 머리·몸·팔다리를 먼저 "진한 색으로 조금 크게" 한 번 다 그리고, 그 위에 몸 색으로 다시 그린다.
 * 그러면 겹치는 곳에는 선이 안 생기고 바깥 윤곽에만 선이 남는다(팔이 몸에 붙은 곳에 선이 지나가던 문제).
 */

export type Exercise = 'strength' | 'run' | 'yoga' | 'home';
export const EXERCISES: Exercise[] = ['strength', 'run', 'yoga', 'home'];

export type GradType = 'v' | 'd' | 'belly' | 'top';
export const GRAD_TYPES: GradType[] = ['belly', 'v', 'd', 'top'];

export type Avatar = { b1: string; b2: string; grad: GradType; band: string };
export const DEFAULT_AVATAR: Avatar = { b1: '#FFF4E4', b2: '#FFC9B5', grad: 'belly', band: '#E0361C' };

const HEX = /^#[0-9a-fA-F]{6}$/;
/** DB에서 읽은 값(아무 모양일 수 있음)을 안전한 캐릭터 설정으로 */
export function toAvatar(v: unknown): Avatar {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const pick = (k: keyof Avatar, d: string) => (typeof o[k] === 'string' && HEX.test(o[k] as string) ? (o[k] as string) : d);
  return {
    b1: pick('b1', DEFAULT_AVATAR.b1),
    b2: pick('b2', DEFAULT_AVATAR.b2),
    band: pick('band', DEFAULT_AVATAR.band),
    grad: GRAD_TYPES.includes(o.grad as GradType) ? (o.grad as GradType) : DEFAULT_AVATAR.grad,
  };
}
export const isExercise = (v: unknown): v is Exercise => EXERCISES.includes(v as Exercise);

// ---------- 색 도구 ----------
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const lum = (h: string) => { const [r, g, b] = rgb(h); return 0.299 * r + 0.587 * g + 0.114 * b; };
const shade = (h: string, f: number) => hex(rgb(h).map((v) => v * f));
const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };

/** 연속 팔레트: 0~1 위치 → 색. 앞 84%는 색상환(파스텔/진한), 뒤는 흰색 → 검정 */
export function paletteAt(t: number, kind: 'body' | 'band'): string {
  const x = Math.max(0, Math.min(1, t));
  const split = 0.84;
  if (x >= split) {
    const u = (x - split) / (1 - split);
    return kind === 'body' ? mix('#FFFFFF', '#5A5550', u) : mix('#FFFFFF', '#141414', u);
  }
  const h = (x / split) * 360;
  const [s, l] = kind === 'body' ? [0.85, 0.84] : [0.78, 0.52];
  return hslHex(h, s, l);
}
/** 아무 색이나: 몸은 비슷한 색 두 개(색상환 안에서 가까이), 머리띠는 아무 색 */
export function randomAvatar(): Avatar {
  const t = Math.random() * 0.84;
  const t2 = (t + 0.04 + Math.random() * 0.12) % 0.84;
  return { b1: paletteAt(t, 'body'), b2: paletteAt(t2, 'body'), grad: GRAD_TYPES[Math.floor(Math.random() * GRAD_TYPES.length)], band: paletteAt(Math.random(), 'band') };
}
/** 팔레트 막대에 쓰는 색 멈춤점 (그라데이션 배경) */
export function paletteStops(kind: 'body' | 'band', n = 13): string[] {
  return Array.from({ length: n }, (_, i) => paletteAt(i / (n - 1), kind));
}
function hslHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return hex([f(0) * 255, f(8) * 255, f(4) * 255]);
}

// ---------- 그림 ----------
type Pt = [number, number];
const path = (pts: Pt[]) => pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ',' + p[1]).join(' ');
// 팔다리는 부드럽게 휘게 (가운데 점을 조절점으로)
const curve = (pts: Pt[]) =>
  pts.length === 3 ? `M${pts[0][0]},${pts[0][1]} Q${pts[1][0]},${pts[1][1]} ${pts[2][0]},${pts[2][1]}` : path(pts);

type Pose = {
  /** 몸 전체 이동·회전 */
  tf?: string;
  arms: Pt[][];
  legs: Pt[][];
  /** 다리 대신 쓰는 모양 (요가: 책상다리) */
  seat?: boolean;
  face: 'effort' | 'run' | 'calm' | 'joy';
  back?: (ink: string) => string; // 캐릭터 뒤
  front?: (ink: string, band: string) => string; // 캐릭터 앞
  shadow: { rx: number; y: number };
};

const POSES: Record<Exercise, Pose> = {
  // 근력: 바벨을 머리 위로. 바가 살짝 휘고 땀이 난다
  strength: {
    arms: [[[64, 110], [36, 80], [50, 24]], [[136, 110], [164, 80], [150, 24]]],
    legs: [[[84, 152], [74, 168], [70, 180]], [[116, 152], [126, 168], [130, 180]]],
    face: 'effort',
    front: (ink) => `
      <path d="M18,28 Q100,14 182,28" stroke="#6B7684" stroke-width="6" fill="none" stroke-linecap="round"/>
      <g fill="#333D4B"><rect x="10" y="8" width="14" height="42" rx="5" transform="rotate(-6 17 29)"/><rect x="176" y="8" width="14" height="42" rx="5" transform="rotate(6 183 29)"/></g>
      <g fill="#4E5968"><rect x="25" y="15" width="9" height="28" rx="4" transform="rotate(-5 29 29)"/><rect x="166" y="15" width="9" height="28" rx="4" transform="rotate(5 170 29)"/></g>
      <g fill="#9FD3F5" stroke="${ink}" stroke-width="1.5" opacity=".95"><path d="M152,70 q5,8 0,12 q-5,-4 0,-12z"/><path d="M44,64 q4,6 0,9 q-4,-3 0,-9z"/></g>`,
    shadow: { rx: 46, y: 188 },
  },
  // 러닝: 앞으로 기울고, 다리를 크게 벌려 달린다. 뒤에 바람 줄·먼지
  run: {
    tf: 'rotate(9 100 140)',
    arms: [[[64, 112], [42, 116], [40, 136]], [[136, 110], [158, 120], [164, 98]]],
    legs: [[[88, 152], [70, 164], [54, 158]], [[112, 152], [128, 168], [142, 180]]],
    face: 'run',
    back: (ink) => `
      <g stroke="${ink}" stroke-width="5" stroke-linecap="round" opacity=".35"><path d="M8,92 H34"/><path d="M2,114 H28"/><path d="M12,136 H34"/></g>
      <g fill="#E5E8EB"><circle cx="34" cy="176" r="8"/><circle cx="22" cy="181" r="5.5"/><circle cx="44" cy="183" r="5"/></g>`,
    front: (ink) => `<g fill="#9FD3F5" stroke="${ink}" stroke-width="1.5"><path d="M48,58 q-8,3 -10,10 q7,1 10,-10z"/></g>`,
    shadow: { rx: 40, y: 190 },
  },
  // 요가: 매트 위 책상다리 명상. 살짝 떠 있고 눈은 감았다
  yoga: {
    tf: 'translate(0 -4)',
    arms: [[[62, 112], [30, 120], [32, 150]], [[138, 112], [170, 120], [168, 150]]],
    legs: [],
    seat: true,
    face: 'calm',
    back: () => `<rect x="26" y="178" width="148" height="9" rx="4.5" fill="#D9E8DC"/>`,
    front: (ink) => `<g fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" opacity=".5">
      <path d="M100,14 v8 M88,18 l3,6 M112,18 l-3,6"/></g>
      <g fill="#F2B90F"><path d="M40,46 l2.5,6 6,2.5 -6,2.5 -2.5,6 -2.5,-6 -6,-2.5 6,-2.5z"/><path d="M162,52 l2,5 5,2 -5,2 -2,5 -2,-5 -5,-2 5,-2z"/></g>`,
    shadow: { rx: 38, y: 176 },
  },
  // 홈트: 매트 위 팔벌려뛰기. 공중에 떠 있고 팔 옆에 움직임 선, 옆에 물병
  home: {
    tf: 'translate(0 -10)',
    arms: [[[64, 106], [36, 86], [30, 52]], [[136, 106], [164, 86], [170, 52]]],
    legs: [[[86, 152], [70, 170], [60, 182]], [[114, 152], [130, 170], [140, 182]]],
    face: 'joy',
    back: (ink) => `<rect x="34" y="186" width="132" height="8" rx="4" fill="#E8DDF5"/>
      <g transform="translate(166 150)"><rect x="0" y="8" width="16" height="30" rx="5" fill="#BFE3F7" stroke="${ink}" stroke-width="2"/><rect x="3" y="2" width="10" height="7" rx="2" fill="${ink}"/></g>`,
    front: (ink) => `<g fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" opacity=".45">
      <path d="M14,70 q-4,-12 4,-22"/><path d="M186,70 q4,-12 -4,-22"/><path d="M84,196 h-12 M116,196 h12"/></g>`,
    shadow: { rx: 30, y: 192 },
  },
};

function face(kind: Pose['face'], ink: string): string {
  const blush = `<ellipse cx="70" cy="96" rx="8.5" ry="5" fill="#FF8F80" opacity=".5"/><ellipse cx="130" cy="96" rx="8.5" ry="5" fill="#FF8F80" opacity=".5"/>`;
  const dots = `<circle cx="84" cy="84" r="5" fill="${ink}"/><circle cx="116" cy="84" r="5" fill="${ink}"/><circle cx="85.6" cy="82.4" r="1.6" fill="#fff"/><circle cx="117.6" cy="82.4" r="1.6" fill="#fff"/>`;
  switch (kind) {
    case 'effort': // 꽉 감은 눈 > <, 앙다문 입
      return `${blush}<path d="M78,79 l10,5 -10,5 M122,79 l-10,5 10,5" stroke="${ink}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M91,99 q3,-3 6,0 q3,3 6,0 q3,-3 6,0" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    case 'run': // 동그란 눈, 벌린 입
      return `${blush}${dots}<path d="M92,94 Q100,106 108,94 Z" fill="#E0361C" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>`;
    case 'calm': // 감은 눈 웃음, 작은 입
      return `${blush}<path d="M77,85 q7,6 14,0 M109,85 q7,6 14,0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M95,97 q5,4 10,0" stroke="${ink}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    case 'joy': // 웃는 눈 ^ ^, 크게 웃는 입
      return `${blush}<path d="M77,87 q7,-9 14,0 M109,87 q7,-9 14,0" stroke="${ink}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
        <path d="M89,95 Q100,110 111,95 Z" fill="#E0361C" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>`;
  }
}

let uid = 0;

/** 모찌 SVG 문자열. id는 그림마다 달라야 한 화면에 여러 개 그려도 색이 섞이지 않는다 */
export function mochiSvg(avatar: Avatar, exercise: Exercise | null | undefined, opts: { idPrefix?: string } = {}): string {
  const a = toAvatar(avatar);
  const pose = POSES[isExercise(exercise) ? exercise : 'strength'];
  const id = `${opts.idPrefix ?? 'm'}${(uid++).toString(36)}`;
  const darker = lum(a.b1) < lum(a.b2) ? a.b1 : a.b2;
  const line = shade(darker, lum(darker) > 90 ? 0.68 : 0.55);
  const ink = '#3A2F2C';
  const fill = `url(#${id})`;
  const O = 3.2; // 외곽선 두께

  const grad =
    a.grad === 'v' ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="100" y1="30" x2="100" y2="182">`
    : a.grad === 'd' ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="44" y1="34" x2="156" y2="182">`
    : a.grad === 'top' ? `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="82" cy="52" r="140">`
    : `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="100" cy="132" r="86">`;
  const gradEnd = a.grad === 'v' || a.grad === 'd' ? '</linearGradient>' : '</radialGradient>';

  const LIMB = 15;
  const limbs = [...pose.arms, ...pose.legs];
  // 몸(머리+배)
  const head = (extra: string) => `<circle cx="100" cy="80" r="46" ${extra}/>`;
  const belly = (extra: string) => `<ellipse cx="100" cy="126" rx="41" ry="33" ${extra}/>`;
  const seat = (extra: string) =>
    pose.seat
      ? `<ellipse cx="74" cy="160" rx="36" ry="13" transform="rotate(10 74 160)" ${extra}/><ellipse cx="126" cy="160" rx="36" ry="13" transform="rotate(-10 126 160)" ${extra}/>`
      : '';
  const limbPaths = (stroke: string, w: number) =>
    limbs.map((l) => `<path d="${curve(l)}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');

  // 1) 윤곽: 진한 색으로 조금 크게
  const outline = `${limbPaths(line, LIMB + O * 2)}${seat(`fill="${line}" stroke="${line}" stroke-width="${O * 2}"`)}${belly(`fill="${line}" stroke="${line}" stroke-width="${O * 2}"`)}${head(`fill="${line}" stroke="${line}" stroke-width="${O * 2}"`)}`;
  // 2) 몸 색으로 덮기 (겹치는 곳엔 선이 안 남는다)
  const body = `${limbPaths(fill, LIMB)}${seat(`fill="${fill}"`)}${belly(`fill="${fill}"`)}${head(`fill="${fill}"`)}`;
  // 책상다리는 두 다리가 겹치는 곳에 살짝 주름
  const seatCrease = pose.seat ? `<path d="M100,154 q-4,8 0,16" stroke="${line}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>` : '';
  // 머리띠: 머리 둘레를 따라 + 오른쪽 매듭
  const band = `<path d="M57,66 Q100,36 143,66" stroke="${a.band}" stroke-width="11" fill="none" stroke-linecap="round"/>
    <path d="M140,62 q14,-8 20,2 q-10,4 -20,-2z M140,64 q12,6 14,18 q-10,-4 -14,-18z" fill="${a.band}"/>`;
  // 몸 위 하이라이트(말랑한 느낌)
  const shine = `<ellipse cx="74" cy="58" rx="9" ry="5" fill="#fff" opacity=".45" transform="rotate(-30 74 58)"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
<defs>${grad}<stop offset="0" stop-color="${a.b1}"/><stop offset="1" stop-color="${a.b2}"/>${gradEnd}</defs>
<ellipse cx="100" cy="${pose.shadow.y}" rx="${pose.shadow.rx}" ry="5" fill="#000" opacity=".07"/>
${pose.back ? pose.back(ink) : ''}
<g${pose.tf ? ` transform="${pose.tf}"` : ''}>${outline}${body}${seatCrease}${shine}${band}${face(pose.face, ink)}</g>
${pose.front ? pose.front(ink, a.band) : ''}
</svg>`;
}
