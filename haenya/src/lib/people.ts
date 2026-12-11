/**
 * 도트 사람 캐릭터 (128×128) 조합.
 *
 * 그림 원본은 imagegen 저장소의 pixel-gen/people에서 만들고 export.py로 assets/people/people.json에 넣는다.
 * 그림은 색 대신 "재질 코드"(외곽선·피부 명암·머리 명암…)로 저장돼 있어서,
 * 모양(머리 스타일)과 색(피부톤·머리색)을 따로 고를 수 있다.
 *
 * 화면에서 쓰는 법(웹):
 *   const url = personDataUrl({ hair: 'f_bob', hairColor: 'pink', skin: 'tan' }, 3);
 *   <Image source={{ uri: url }} style={{ width: 384, height: 384 }} />   // 정수 배율로만 키운다
 *
 * 순수 계산(personPixels)은 플랫폼과 무관하고, 그림 주소 만들기(personDataUrl)만 웹 canvas가 필요하다.
 */
import data from '../../assets/people/people.json';

type Rle = number[] | null;
type Ramp = { label: string; ramp: string[] };
type Item = { label: string; default_color: string | null; rle: Rle; source?: string };
type PeopleData = {
  version: string;
  size: number;
  order: string[];
  codes: { outline: number; skin: number[]; hair: number[]; fixed_from: number };
  outline: string;
  fixed: Record<string, string>;
  skin: Record<string, Ramp>;
  hair_colors: Record<string, Ramp>;
  base: number[];
  poses: Record<string, Pose>;
  parts: Record<string, Record<string, Item>>;
};
/** 포즈: 몸 + 머리보다 앞에 그릴 부분(든 팔·바벨 등) + 머리 위치 이동량 [아래로, 오른쪽으로].
 *  flip이면 거꾸로 선 자세: 부위를 위아래로 뒤집어 y' = head[0] - y 에 놓는다. */
type Frame = { base: number[]; front: Rle; head: [number, number]; ms: number };
/** frames: 움직임(차례로 보여 주고 반복). 없으면 멈춘 그림만 있는 포즈 */
type Pose = { label: string; base: number[]; front: Rle; head: [number, number]; flip?: boolean; source?: string; frames?: Frame[] };

const D = data as unknown as PeopleData;

export const PERSON_SIZE = D.size;

/** 고를 수 있는 것들 (화면의 선택지용). */
export const POSES = Object.entries(D.poses).map(([id, v]) => ({ id, label: v.label }));
export const HAIR_STYLES = Object.entries(D.parts.hair ?? {}).map(([id, v]) => ({ id, label: v.label }));
export const HAIR_COLORS = Object.entries(D.hair_colors).map(([id, v]) => ({ id, label: v.label, swatch: v.ramp[1] }));
export const SKIN_TONES = Object.entries(D.skin).map(([id, v]) => ({ id, label: v.label, swatch: v.ramp[0] }));

export type PersonSpec = {
  pose?: string;       // POSES의 id(stand/strength/yoga/running/hometraining). 없으면 기본(서 있기)
  hair?: string;       // HAIR_STYLES의 id. 없거나 'bald'면 민머리
  hairColor?: string;  // HAIR_COLORS의 id. 없으면 그 머리의 기본 색
  skin?: string;       // SKIN_TONES의 id. 없으면 첫 번째 톤
};

const decoded = new Map<Rle, Uint8Array>();

function decode(rle: Rle): Uint8Array | null {
  if (!rle) return null;
  const hit = decoded.get(rle);
  if (hit) return hit;
  const out = new Uint8Array(D.size * D.size);
  let p = 0;
  for (let i = 0; i < rle.length; i += 2) {
    out.fill(rle[i], p, p + rle[i + 1]);
    p += rle[i + 1];
  }
  decoded.set(rle, out);
  return out;
}

function hex(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** 조합 결과 RGBA 픽셀 (길이 size*size*4). 투명 칸은 알파 0. */
export function personPixels(spec: PersonSpec, frame?: number): Uint8ClampedArray<ArrayBuffer> {
  const still = (spec.pose && D.poses[spec.pose]) || D.poses.stand;
  // 움직임 프레임은 머리가 바로 선 자세만 있다(flip 없음)
  const pose: Pick<Pose, 'base' | 'front' | 'head' | 'flip'> = (frame !== undefined && still.frames?.[frame]) || still;
  const codes = decode(pose.base)!.slice();
  const n = D.size;
  const [dy, dx] = pose.head;
  const flip = !!pose.flip;
  const chosen: Record<string, string | undefined> = { hair: spec.hair };
  for (const cat of D.order) {
    const id = chosen[cat];
    const layer = id ? decode(D.parts[cat]?.[id]?.rle ?? null) : null;
    if (!layer) continue;
    // 부위는 서 있는 몸 기준으로 그려져 있다 → 포즈의 머리 위치만큼 옮겨서 얹는다
    for (let y = 0; y < n; y++) {
      const ty = flip ? dy - y : y + dy;
      if (ty < 0 || ty >= n) continue;
      for (let x = 0; x < n; x++) {
        const v = layer[y * n + x];
        const tx = x + dx;
        if (v && tx >= 0 && tx < n) codes[ty * n + tx] = v;
      }
    }
  }
  const front = decode(pose.front);
  if (front) for (let i = 0; i < front.length; i++) if (front[i]) codes[i] = front[i];
  const skinId = spec.skin && D.skin[spec.skin] ? spec.skin : Object.keys(D.skin)[0];
  const hairItem = spec.hair ? D.parts.hair?.[spec.hair] : undefined;
  const hairId =
    (spec.hairColor && D.hair_colors[spec.hairColor] && spec.hairColor) ||
    hairItem?.default_color ||
    Object.keys(D.hair_colors)[0];

  const lut = new Map<number, [number, number, number]>();
  lut.set(D.codes.outline, hex(D.outline));
  D.codes.skin.forEach((c, k) => lut.set(c, hex(D.skin[skinId].ramp[k])));
  D.codes.hair.forEach((c, k) => lut.set(c, hex(D.hair_colors[hairId].ramp[k])));
  for (const [c, h] of Object.entries(D.fixed)) lut.set(Number(c), hex(h));

  const px = new Uint8ClampedArray(codes.length * 4);
  for (let i = 0; i < codes.length; i++) {
    const rgb = codes[i] ? lut.get(codes[i]) : undefined;
    if (!rgb) continue;
    px[i * 4] = rgb[0];
    px[i * 4 + 1] = rgb[1];
    px[i * 4 + 2] = rgb[2];
    px[i * 4 + 3] = 255;
  }
  return px;
}

/** 웹 전용: 조합한 캐릭터를 PNG 주소(data URL)로. scale은 정수(1, 2, 3…)만. 웹이 아니면 null. */
export function personDataUrl(spec: PersonSpec, scale = 1): string | null {
  if (typeof document === 'undefined') return null;
  const s = Math.max(1, Math.floor(scale));
  const src = document.createElement('canvas');
  src.width = src.height = D.size;
  const sctx = src.getContext('2d');
  if (!sctx) return null;
  sctx.putImageData(new ImageData(personPixels(spec), D.size, D.size), 0, 0);
  if (s === 1) return src.toDataURL('image/png');
  const out = document.createElement('canvas');
  out.width = out.height = D.size * s;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false; // 도트가 흐려지지 않게 (계단 확대)
  ctx.drawImage(src, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

// ---------- 잘라서 쓰기 (화면 부품용) ----------

/**
 * 잘라 쓰는 칸.
 *  - square: 모든 포즈가 들어가는 같은 크기 정사각형(가로 4~123, 세로 8~127 = 120×120). 격자·작은 칸용.
 *  - row: 모든 포즈가 같은 가로 칸(12~115, 가장 넓은 근력 바벨 기준 104칸) × 세로 8~127. 한 줄에 여러 포즈를 나란히 세울 때.
 *    포즈마다 그림 있는 곳만 자르면 그림 폭이 제각각이라 간격이 안 맞는다(2026-12-08 사용자 제보) → 모두 같은 칸, 몸 가운데도 같은 자리.
 *  - stand: 서 있는 모습 전용. 가로는 square와 같고 세로는 22~127(가장 높은 삐죽 머리 위부터) = 120×106. 꾸미기 화면 큰 그림(머리 위 빈칸을 줄여 한 화면에 들어가게).
 */
export type PersonCrop = 'square' | 'row' | 'stand';
export const PERSON_BOX = 120;
const BOX_X = 4;
const BOX_Y = 8;
const ROW_X = 12;
const ROW_W = 104;
const STAND_Y = 22;

/** 잘라 쓰는 칸의 1배 크기 (화면 부품이 정수 배율인지 볼 때) */
export function cropSize(crop: PersonCrop): { w: number; h: number } {
  const b = cropBox(crop);
  return { w: b.w, h: b.h };
}

function cropBox(crop: PersonCrop): { x: number; y: number; w: number; h: number } {
  if (crop === 'row') return { x: ROW_X, y: BOX_Y, w: ROW_W, h: D.size - BOX_Y };
  if (crop === 'stand') return { x: BOX_X, y: STAND_Y, w: PERSON_BOX, h: D.size - STAND_Y };
  return { x: BOX_X, y: BOX_Y, w: PERSON_BOX, h: PERSON_BOX };
}

const specKey = (s: PersonSpec) => `${s.pose ?? ''}|${s.hair ?? ''}|${s.hairColor ?? ''}|${s.skin ?? ''}`;
const imageCache = new Map<string, { uri: string; w: number; h: number } | null>();

/**
 * 웹 전용: 잘라서 정수 배율(scale)로 키운 PNG 주소와 원래(1배) 크기.
 * 같은 설정은 다시 만들지 않는다(그룹 격자에 같은 사람이 여러 번 나와도 가볍게). 웹이 아니면 null.
 */
export function personImage(spec: PersonSpec, scale = 1, crop: PersonCrop = 'square'): { uri: string; w: number; h: number } | null {
  if (typeof document === 'undefined') return null;
  const s = Math.max(1, Math.min(8, Math.floor(scale)));
  const key = `${specKey(spec)}|${s}|${crop}`;
  if (imageCache.has(key)) return imageCache.get(key)!;
  const px = personPixels(spec);
  const box = cropBox(crop);
  const src = document.createElement('canvas');
  src.width = src.height = D.size;
  const out = document.createElement('canvas');
  out.width = box.w * s;
  out.height = box.h * s;
  const sctx = src.getContext('2d');
  const ctx = out.getContext('2d');
  let res: { uri: string; w: number; h: number } | null = null;
  if (sctx && ctx) {
    sctx.putImageData(new ImageData(px, D.size, D.size), 0, 0);
    ctx.imageSmoothingEnabled = false; // 도트가 흐려지지 않게 (계단 확대)
    ctx.drawImage(src, box.x, box.y, box.w, box.h, 0, 0, out.width, out.height);
    res = { uri: out.toDataURL('image/png'), w: box.w, h: box.h };
  }
  if (imageCache.size > 300) imageCache.clear();
  imageCache.set(key, res);
  return res;
}

/** 움직임: 잘라 낸 칸의 1배 픽셀(RGBA 4바이트를 한 칸으로 묶음)과 보여 줄 시간 */
export type PersonMotion = { w: number; h: number; frames: { px: Uint32Array; ms: number }[] };
const motionCache = new Map<string, PersonMotion | null>();

/**
 * 움직임 프레임들의 픽셀. 움직임이 없는 포즈면 null. 화면(Mochi.web)이 drawMotionFrame으로 canvas에 한 장씩 칠한다.
 * PNG로 구워 <img>로 움직이지 않는다: 긴 PNG 한 장을 CSS로 밀었더니 아이폰에서 빨강·파랑이 뒤바뀌어
 * 피부가 파랗게 보였다(2026-12-11 사용자 제보, docs/people.md "움직임").
 */
export function personMotion(spec: PersonSpec, crop: PersonCrop = 'square'): PersonMotion | null {
  const frames = spec.pose ? D.poses[spec.pose]?.frames : undefined;
  if (!frames?.length) return null;
  const key = `${specKey(spec)}|${crop}`;
  if (motionCache.has(key)) return motionCache.get(key)!;
  const box = cropBox(crop);
  const res: PersonMotion = {
    w: box.w,
    h: box.h,
    frames: frames.map((f, i) => {
      const all = new Uint32Array(personPixels(spec, i).buffer);
      const px = new Uint32Array(box.w * box.h);
      for (let y = 0; y < box.h; y++) px.set(all.subarray((box.y + y) * D.size + box.x, (box.y + y) * D.size + box.x + box.w), y * box.w);
      return { px, ms: f.ms };
    }),
  };
  if (motionCache.size > 60) motionCache.clear();
  motionCache.set(key, res);
  return res;
}

/** 웹 전용: 프레임 한 장을 정수 배율로 키워 img(크기 w*scale × h*scale)에 채운다. 픽셀을 통째로 옮기므로 색 순서가 바뀌지 않는다. */
export function drawMotionFrame(img: ImageData, m: PersonMotion, i: number, scale: number) {
  const to = new Uint32Array(img.data.buffer);
  const px = m.frames[i].px;
  const row = m.w * scale;
  for (let y = 0; y < m.h; y++) {
    const at = y * scale * row;
    for (let x = 0; x < m.w; x++) to.fill(px[y * m.w + x], at + x * scale, at + (x + 1) * scale);
    for (let k = 1; k < scale; k++) to.copyWithin(at + k * row, at, at + row);
  }
}

/** 앱(native)용: 잘라 낸 그림을 SVG 문자열로(가로로 이어진 같은 색 칸을 사각형 하나로). canvas가 없어도 된다. */
export function personSvg(spec: PersonSpec, crop: PersonCrop = 'square'): { xml: string; w: number; h: number } {
  const px = personPixels(spec);
  const box = cropBox(crop);
  const n = D.size;
  const rects: string[] = [];
  const colorAt = (x: number, y: number) => {
    const i = (y * n + x) * 4;
    return px[i + 3] ? '#' + ((1 << 24) | (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]).toString(16).slice(1) : '';
  };
  for (let y = box.y; y < box.y + box.h; y++) {
    let x = box.x;
    while (x < box.x + box.w) {
      const c = colorAt(x, y);
      let e = x + 1;
      while (e < box.x + box.w && colorAt(e, y) === c) e++;
      if (c) rects.push(`<rect x="${x - box.x}" y="${y - box.y}" width="${e - x}" height="1" fill="${c}"/>`);
      x = e;
    }
  }
  return {
    xml: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box.w} ${box.h}" shape-rendering="crispEdges">${rects.join('')}</svg>`,
    w: box.w,
    h: box.h,
  };
}
