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
type Pose = { label: string; base: number[]; front: Rle; head: [number, number]; flip?: boolean; source?: string };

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
export function personPixels(spec: PersonSpec): Uint8ClampedArray<ArrayBuffer> {
  const pose = (spec.pose && D.poses[spec.pose]) || D.poses.stand;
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
