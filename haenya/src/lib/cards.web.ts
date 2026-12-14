/**
 * 공유 카드 이미지 (웹, canvas로 직접 그림) — 디자인 가이드라인 06 스티커 · 08 공유 카드.
 *  인증 스토리 1080×1920 / 나 했다 카드 1200×1200 / 재촉 카드 1200×1200
 * 스티커는 단색 블록, 기울기 -6°~+3°, 7개 이하. 사진 위 반투명 글자 금지. (인증 카드는 2026-12-14부터 둥근 흰 카드 하나)
 */
import { T, YEAR } from '../copy/cards';
import { paint as color } from '../theme';
import { personSpec, wallColor, type Avatar, type Exercise } from './mochi';
import { personImage } from './people';

const DISPLAY = "'Black Han Sans'";
const GOTHIC = "'Gothic A1'";

export type DidCardInput = {
  photoUrl: string;
  groupName: string;
  weekLabel: string; // "12월 1주"
  nickname: string;
  weekCount: number;
  weeklyGoal: number;
  /** 날짜·그룹 뒤에 덧붙일 말 (2+1 · 오늘 한 장 더 · 0번째 · 연습). 보통은 없음 */
  tag?: string;
  timeLabel: string; // "11월 9일 월 · 17:26" 또는 "날짜 미확인"
  /** 카드 위에 세울 내 했나요정 (그날 운동 모습) */
  fairy?: { avatar: Avatar; exercise?: Exercise | null };
  /** 사진을 나만 보기로 올렸으면 사진 대신 요정만 (fairy 필요) */
  hidePhoto?: boolean;
  /** 연간 목표만인 그룹: 숫자 앞 글자가 "이번 주" 대신 "올해" */
  annual?: boolean;
};

export type NudgeCardInput = {
  groupName: string;
  weekLabel: string; // "12월 1주 · 월요일 밤"
  callName: string; // "민지야" / 다 같이면 "얘들아"
  /** 다 같이 찌르기: 큰 숫자 자리에 "N명", 옆에 "오늘 아직 안 했다." + 이름들 */
  group?: { names: string[] };
  weekCount: number;
  weeklyGoal: number;
  daysSilent: number;
};

export async function ensureFonts(text: string) {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  await Promise.all([
    document.fonts.load(`100px ${DISPLAY}`, text),
    document.fonts.load(`800 40px ${GOTHIC}`, text),
  ]).catch(() => undefined);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
    img.src = url;
  });
}

function canvasOf(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('NO_CANVAS');
  return { c, ctx };
}

function toBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('ENCODE_FAILED'))), 'image/jpeg', 0.9),
  );
}

/** 사진을 꽉 채워 자르기 (object-fit: cover) */
export function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement | ImageBitmap, w: number, h: number) {
  const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const ih = 'naturalHeight' in img ? img.naturalHeight : img.height;
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

/** font가 있으면 그 글자만 다른 글꼴·크기 (예: 숫자 스티커 앞 작은 "이번 주") */
export type Run = { text: string; color: string; font?: string };
type StickerOpts = {
  x: number;
  y: number; // 왼쪽 위 기준 (anchor right 이면 x는 오른쪽 끝)
  font: string;
  size: number;
  bg: string;
  runs: Run[] | Run[][]; // 한 줄 또는 여러 줄
  rotate?: number; // 도
  padX: number;
  padY: number;
  minWidth?: number;
  anchor?: 'left' | 'right';
  lineGap?: number;
};

/** 단색 블록 스티커. 돌리기 전 크기를 돌려준다 */
export function sticker(ctx: CanvasRenderingContext2D, o: StickerOpts) {
  const lines: Run[][] = Array.isArray(o.runs[0]) ? (o.runs as Run[][]) : [o.runs as Run[]];
  ctx.font = o.font;
  const lineH = o.size * (o.lineGap ?? 1.15);
  const measure = (r: Run) => {
    ctx.font = r.font ?? o.font;
    return ctx.measureText(r.text).width;
  };
  const widths = lines.map((l) => l.reduce((s, r) => s + measure(r), 0));
  const w = Math.max(o.minWidth ?? 0, Math.max(...widths) + o.padX * 2);
  const h = lineH * lines.length + o.padY * 2;
  const left = o.anchor === 'right' ? o.x - w : o.x;
  ctx.save();
  ctx.translate(left + w / 2, o.y + h / 2);
  ctx.rotate(((o.rotate ?? 0) * Math.PI) / 180);
  ctx.fillStyle = o.bg;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => {
    let cx = -w / 2 + o.padX;
    const cy = -h / 2 + o.padY + lineH * i + lineH / 2 + o.size * 0.04;
    for (const r of line) {
      ctx.font = r.font ?? o.font;
      ctx.fillStyle = r.color;
      ctx.fillText(r.text, cx, cy);
      cx += ctx.measureText(r.text).width;
    }
  });
  ctx.restore();
  return { w, h };
}

/** 둥근 칸 (roundRect는 옛 Safari에 없어서 직접 그린다) */
function roundBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
  ctx.fill();
}

/** 폭을 넘으면 뒤를 줄이고 … (긴 그룹 이름) */
function fitText(ctx: CanvasRenderingContext2D, s: string, maxW: number) {
  if (ctx.measureText(s).width <= maxW) return s;
  let t = s;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
}

/**
 * 왼쪽 그룹 이름 + 오른쪽 주차처럼 한 줄에 둘을 놓을 때: 이름이 maxW를 넘으면 글자를 줄인다(base의 60%까지),
 * 그래도 넘치면 fitText로 자른다. 그룹 이름은 최대 20자라 긴 이름이 오른쪽 글자와 겹쳤다(오픈 전 점검 2026-12-15).
 * ctx.font를 맞춘 채로 돌려준다.
 */
export function fitLeft(ctx: CanvasRenderingContext2D, s: string, base: number, maxW: number, font: (px: number) => string) {
  ctx.font = font(base);
  const w = ctx.measureText(s).width;
  const size = w <= maxW ? base : Math.max(Math.round(base * 0.6), Math.floor((base * maxW) / w));
  ctx.font = font(size);
  return fitText(ctx, s, maxW);
}

/**
 * 인증 카드: 사진 전체 + 아래 둥근 흰 카드 하나 (사용자 결정 2026-12-14, 예전 스티커 7개는 난잡해서 정리).
 *  왼쪽 위 로고 알약 / 아래 카드: "했다." + 이번 주 2/3 · 날짜 · 그룹(· 덧붙임)
 *  카드 위에 내 했나요정(그날 운동 모습)이 선다. 빨강은 "했다."에만. 기울기 없음.
 *  스토리(1080×1920)와 정사각(1200×1200) 공용
 */
async function drawDid(input: DidCardInput, W: number, H: number): Promise<Blob> {
  const info = [input.timeLabel, input.groupName, input.tag].filter(Boolean).join(' · ');
  await ensureFonts(`${T.logo}${T.did}${T.countWeek}${T.countYear}0123456789/ ·${info}`);
  const { c, ctx } = canvasOf(W, H);
  const u = W / 1080; // 1080 기준 비율
  const m = 60 * u; // 가장자리 여백
  // 사진 숨김(나만 보기): 사진 대신 내 벽 색 + 가운데 큰 했나요정 (그룹·단톡에 사진이 나가지 않게)
  const hidden = input.hidePhoto && input.fairy;
  if (hidden) {
    // 기본 벽(gray)은 웹 화면에선 CSS 변수라 canvas는 paint 값으로
    const wall = wallColor(input.fairy!.avatar);
    ctx.fillStyle = wall.startsWith('#') ? wall : color.mochiBg;
    ctx.fillRect(0, 0, W, H);
  } else {
    const img = await loadImage(input.photoUrl);
    ctx.fillStyle = color.black;
    ctx.fillRect(0, 0, W, H);
    drawCover(ctx, img, W, H);
  }

  // 1. 로고 — 왼쪽 위 흰 알약, 빨간 워드마크
  ctx.font = `${50 * u}px ${DISPLAY}`;
  const lw = ctx.measureText(T.logo).width;
  roundBox(ctx, m, m, lw + 52 * u, 84 * u, 42 * u, color.paper);
  ctx.fillStyle = color.red;
  ctx.textBaseline = 'middle';
  ctx.fillText(T.logo, m + 26 * u, m + 45 * u);

  // 2. 아래 카드 자리
  const pw = W - m * 2;
  const ph = 320 * u;
  const px = m;
  const py = H - m - ph;
  const pad = 48 * u;

  // 3. 했나요정 — 카드 위 오른쪽에 선다 (도트는 정수 배율: 120×3). 사진 숨김이면 가운데 크게
  if (input.fairy) {
    const scale = hidden ? Math.max(2, Math.floor(Math.min(pw, py - m * 2 - 84 * u) / 120)) : Math.max(2, Math.round(3 * u));
    const fi = personImage(personSpec(input.fairy.avatar, input.fairy.exercise), scale, 'square');
    const fimg = fi ? await loadImage(fi.uri).catch(() => null) : null;
    if (fi && fimg) {
      const fs = fi.h * scale;
      ctx.imageSmoothingEnabled = false;
      if (hidden) ctx.drawImage(fimg, (W - fs) / 2, py - fs + 14 * u, fs, fs);
      else ctx.drawImage(fimg, px + pw - fs - 30 * u, py - fs + 14 * u, fs, fs);
      ctx.imageSmoothingEnabled = true;
    }
  }
  roundBox(ctx, px, py, pw, ph, 44 * u, color.paper);

  // 4. 첫 줄: 했다. (왼쪽, 빨강) · 이번 주 2/3 (오른쪽)
  ctx.textBaseline = 'alphabetic';
  const y1 = py + 178 * u;
  ctx.fillStyle = color.red;
  ctx.font = `${150 * u}px ${DISPLAY}`;
  ctx.fillText(T.did, px + pad - 4 * u, y1);
  ctx.textAlign = 'right';
  const right = px + pw - pad;
  ctx.font = `${110 * u}px ${DISPLAY}`;
  const goal = `/${input.weeklyGoal}`;
  ctx.fillStyle = color.gray;
  ctx.fillText(goal, right, y1);
  const gw = ctx.measureText(goal).width;
  const num = String(input.weekCount);
  ctx.fillStyle = color.ink;
  ctx.fillText(num, right - gw, y1);
  const nw = ctx.measureText(num).width;
  ctx.font = `800 ${36 * u}px ${GOTHIC}`;
  ctx.fillStyle = color.bodyGray;
  ctx.fillText(input.annual ? T.countYear : T.countWeek, right - gw - nw - 16 * u, y1 - 8 * u);
  ctx.textAlign = 'left';

  // 5. 가는 선
  ctx.fillStyle = color.line;
  ctx.fillRect(px + pad, py + 222 * u, pw - pad * 2, 3 * u);

  // 6. 둘째 줄: 날짜 · 그룹 (회색). "너도 했냐 →" 버튼은 이미지라 눌리지 않아서 뺐다 (사용자 결정 2026-12-14)
  const infoText = fitLeft(ctx, info, 30 * u, pw - pad * 2, (px) => `800 ${px}px ${GOTHIC}`); // 긴 그룹 이름은 글자를 줄여서
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color.bodyGray;
  ctx.fillText(infoText, px + pad, py + 222 * u + (ph - 222 * u) / 2);

  return toBlob(c);
}

export const makeStoryCard = (i: DidCardInput) => drawDid(i, 1080, 1920);
export const makeDidSquareCard = (i: DidCardInput) => drawDid(i, 1200, 1200);

/** 재촉 카드 1200×1200: 빨강 바탕 전체 + "○○야 했냐?" + 아래 검정 띠 */
export async function makeNudgeCard(i: NudgeCardInput): Promise<Blob> {
  const W = 1200;
  const H = 1200;
  await ensureFonts(`${i.callName}${T.nudgeAsk}${T.nudgeBand}${T.nudgeGroupNotYet}${T.nudgeNotYet}${T.nudgeWaiting}0123456789/명 일째무소식외·${i.groupName}${i.weekLabel}${i.group?.names.join('') ?? ''}`);
  const { c, ctx } = canvasOf(W, H);
  const m = 72;
  ctx.fillStyle = color.red;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = color.black;
  ctx.textBaseline = 'alphabetic';

  ctx.font = `800 34px ${GOTHIC}`;
  const nudgeLabelW = ctx.measureText(i.weekLabel).width;
  ctx.fillText(fitLeft(ctx, i.groupName, 34, W - m * 2 - nudgeLabelW - 32, (px) => `800 ${px}px ${GOTHIC}`), m, m + 30);
  ctx.font = `800 34px ${GOTHIC}`;
  ctx.textAlign = 'right';
  ctx.fillText(i.weekLabel, W - m, m + 30);
  ctx.textAlign = 'left';

  // 헤드라인: 두 줄, 화면 폭을 꽉 채우게
  let size = 270;
  ctx.font = `${size}px ${DISPLAY}`;
  const widest = Math.max(ctx.measureText(i.callName).width, ctx.measureText(T.nudgeAsk).width);
  if (widest > W - m * 2) {
    size = Math.floor((size * (W - m * 2)) / widest);
    ctx.font = `${size}px ${DISPLAY}`;
  }
  const lh = size * 0.92;
  ctx.fillText(i.callName, m - 6, m + 70 + lh);
  ctx.fillText(T.nudgeAsk, m - 6, m + 70 + lh * 2);

  // n/목표 + 문장
  const y = m + 70 + lh * 2 + 150;
  ctx.font = `120px ${DISPLAY}`;
  const cnt = i.group ? `${i.group.names.length}명` : `${i.weekCount}/${i.weeklyGoal}`;
  ctx.fillText(cnt, m, y);
  const cw = ctx.measureText(cnt).width;
  ctx.font = `800 40px ${GOTHIC}`;
  const x = m + cw + 36;
  if (i.group) {
    // 다 같이: "오늘 아직." + 이름들 (길면 "외 N명")
    ctx.fillText(T.nudgeGroupNotYet, x, y - 58);
    const names = i.group.names;
    const maxW = W - m - x;
    let k = names.length;
    let line = names.join(' · ');
    while (k > 1 && ctx.measureText(line).width > maxW) {
      k -= 1;
      line = `${names.slice(0, k).join(' · ')} ${T.nudgeMore(names.length - k)}`;
    }
    ctx.fillText(line, x, y - 6);
  } else {
    const first = i.daysSilent > 0 ? T.nudgeSilent(i.daysSilent) : T.nudgeNotYet;
    ctx.fillText(first, x, y - 58);
    ctx.fillText(T.nudgeWaiting, x, y - 6);
  }

  // 아래 띠: "했냐고." 한 번 더 재촉 (사용자 요청 2026-11-10. 카톡 메시지 아래에 했냐 아이콘·이름이 따로 붙고,
  // "눌러서 인증하기"도 카톡 버튼이 따로 있어서 뺐다)
  const bandH = 170;
  ctx.fillStyle = color.black;
  ctx.fillRect(0, H - bandH, W, bandH);
  ctx.fillStyle = color.cream;
  ctx.font = `70px ${DISPLAY}`;
  ctx.fillText(T.nudgeBand, m, H - bandH / 2 + 26);
  return toBlob(c);
}

export type BragCardInput = { name: string; weekLabel: string; weekCount: number; place: string };

/** 내 기록 카드 1200×1200 (공개 순위에서 "내 기록으로 찌르기", 2026-12-04): 빨강 바탕 + "민지 했다." + 이번 주 N번 · 리그 7위 */
export async function makeBragCard(i: BragCardInput): Promise<Blob> {
  const W = 1200;
  const H = 1200;
  await ensureFonts(`${i.name}${T.bragDid}${T.bragBand}${T.bragCount(i.weekCount)}${i.place}${i.weekLabel}${T.logo}`);
  const { c, ctx } = canvasOf(W, H);
  const m = 72;
  ctx.fillStyle = color.red;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = color.black;
  ctx.textBaseline = 'alphabetic';
  ctx.font = `800 34px ${GOTHIC}`;
  ctx.fillText(T.logo, m, m + 30);
  ctx.textAlign = 'right';
  ctx.fillText(i.weekLabel, W - m, m + 30);
  ctx.textAlign = 'left';

  let size = 270;
  ctx.font = `${size}px ${DISPLAY}`;
  const widest = Math.max(ctx.measureText(i.name).width, ctx.measureText(T.bragDid).width);
  if (widest > W - m * 2) {
    size = Math.floor((size * (W - m * 2)) / widest);
    ctx.font = `${size}px ${DISPLAY}`;
  }
  const lh = size * 0.92;
  ctx.fillText(i.name, m - 6, m + 70 + lh);
  ctx.fillText(T.bragDid, m - 6, m + 70 + lh * 2);

  const y = m + 70 + lh * 2 + 150;
  ctx.font = `110px ${DISPLAY}`;
  ctx.fillText(T.bragCount(i.weekCount), m, y);
  ctx.font = `800 40px ${GOTHIC}`;
  ctx.fillText(i.place, m, y + 70);

  const bandH = 170;
  ctx.fillStyle = color.black;
  ctx.fillRect(0, H - bandH, W, bandH);
  ctx.fillStyle = color.cream;
  ctx.font = `70px ${DISPLAY}`;
  ctx.fillText(T.bragBand, m, H - bandH / 2 + 26);
  return toBlob(c);
}

export type WeeklyCardInput = {
  groupName: string;
  weekLabel: string; // "2026 · 12월 1주 결산"
  groupTotal: number;
  groupTarget: number;
  achievedMembers: number;
  nudgeCount: number;
};

/** 주간 결산 스토리 1080×1920: 검정 바탕, 그룹 합계만 (뒤처진 멤버 이름·수치 비노출) */
export async function makeWeeklyCard(i: WeeklyCardInput): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  await ensureFonts(`${T.weeklyHead.join('')}${T.weeklyTotal}0123456789/명번${T.weeklyAchieved}${T.weeklyNudges}${T.logo}${T.weeklyBand1}${T.weeklyBand2}${i.groupName}${i.weekLabel}`);
  const { c, ctx } = canvasOf(W, H);
  const m = 80;
  ctx.fillStyle = color.black;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = color.cream;
  ctx.font = `800 36px ${GOTHIC}`;
  const weeklyLabelW = ctx.measureText(i.weekLabel).width;
  ctx.fillText(fitLeft(ctx, i.groupName, 36, W - m * 2 - weeklyLabelW - 32, (px) => `800 ${px}px ${GOTHIC}`), m, m + 40);
  ctx.font = `800 36px ${GOTHIC}`;
  ctx.textAlign = 'right';
  ctx.fillText(i.weekLabel, W - m, m + 40);
  ctx.textAlign = 'left';

  // 헤드라인 (빨강, 검정 바탕 위 큰 글자)
  ctx.fillStyle = color.red;
  ctx.font = `210px ${DISPLAY}`;
  const lh = 200;
  T.weeklyHead.forEach((t, k) => ctx.fillText(t, m - 8, m + 120 + lh * (k + 1)));

  // 구분선
  const y0 = m + 120 + lh * 3 + 90;
  ctx.fillStyle = color.cream;
  ctx.fillRect(m, y0, W - m * 2, 8);

  ctx.font = `800 36px ${GOTHIC}`;
  ctx.fillText(T.weeklyTotal, m, y0 + 90);
  ctx.font = `260px ${DISPLAY}`;
  const total = String(i.groupTotal);
  ctx.fillText(total, m - 6, y0 + 330);
  const tw = ctx.measureText(total).width;
  ctx.fillStyle = color.gray;
  ctx.font = `150px ${DISPLAY}`;
  ctx.fillText(`/${i.groupTarget}`, m + tw + 4, y0 + 330);

  // 두 숫자: 달성 인원 · 찌른 횟수 (빨간 밑줄)
  const y1 = y0 + 440;
  const colW = (W - m * 2 - 60) / 2;
  [
    { v: `${i.achievedMembers}명`, l: T.weeklyAchieved },
    { v: `${i.nudgeCount}번`, l: T.weeklyNudges },
  ].forEach((s2, k) => {
    const x = m + k * (colW + 60);
    ctx.fillStyle = color.red;
    ctx.fillRect(x, y1, colW, 6);
    ctx.fillStyle = color.cream;
    ctx.font = `120px ${DISPLAY}`;
    ctx.fillText(s2.v, x, y1 + 150);
    ctx.font = `800 34px ${GOTHIC}`;
    ctx.fillStyle = color.gray;
    ctx.fillText(s2.l, x, y1 + 210);
  });

  // 아래 빨강 띠: 워드마크 + 유입 문구
  const bandH = 230;
  ctx.fillStyle = color.red;
  ctx.fillRect(0, H - bandH, W, bandH);
  ctx.fillStyle = color.black;
  ctx.font = `100px ${DISPLAY}`;
  ctx.fillText(T.logo, m, H - bandH / 2 + 36);
  ctx.font = `800 34px ${GOTHIC}`;
  ctx.textAlign = 'right';
  ctx.fillText(T.weeklyBand1, W - m, H - bandH / 2 - 8);
  ctx.fillText(T.weeklyBand2, W - m, H - bandH / 2 + 42);
  ctx.textAlign = 'left';
  return toBlob(c);
}

/** 연말 2+1 이벤트 포스터 1200×1200 (카톡): 헬스장 전단처럼 빨강 바탕 + 거대한 "2+1" + 아래 검정 띠 */
export async function makeEventCard(): Promise<Blob> {
  const W = 1200;
  const H = 1200;
  await ensureFonts(`${T.logo}${T.eventTop}12.31–2+1${T.eventLine1}${T.eventLine2}${T.eventBand1}${T.eventBand2}★`);
  const { c, ctx } = canvasOf(W, H);
  const m = 72;
  ctx.fillStyle = color.red;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = color.black;
  ctx.textBaseline = 'alphabetic';

  ctx.font = `800 36px ${GOTHIC}`;
  ctx.fillText(T.eventTop, m, m + 30);
  ctx.textAlign = 'right';
  ctx.fillText('12.1 – 12.31', W - m, m + 30);
  ctx.textAlign = 'left';
  ctx.fillRect(m, m + 56, W - m * 2, 8);

  // 2+1: 폭을 꽉 채우게
  let size = 560;
  ctx.font = `${size}px ${DISPLAY}`;
  const tw = ctx.measureText('2+1').width;
  if (tw > W - m * 2) size = Math.floor((size * (W - m * 2)) / tw);
  ctx.font = `${size}px ${DISPLAY}`;
  const base = m + 90 + size * 0.86;
  ctx.fillText('2+1', m - 10, base);

  // 황금별 스티커 (검정 블록, -6°) — 문장 오른쪽
  const bw = 190;
  ctx.save();
  ctx.translate(W - m - bw / 2, base + 185 - 30);
  ctx.rotate((-6 * Math.PI) / 180);
  ctx.fillStyle = color.black;
  ctx.fillRect(-bw / 2, -bw / 2, bw, bw);
  ctx.fillStyle = color.gold;
  ctx.font = `150px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 0, 8);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';

  // 문장
  ctx.fillStyle = color.black;
  ctx.font = `96px ${DISPLAY}`;
  ctx.fillText(T.eventLine1, m, base + 130);
  ctx.fillText(T.eventLine2, m, base + 240);

  // 아래 띠: 워드마크 + 유입 문구
  const bandH = 170;
  ctx.fillStyle = color.black;
  ctx.fillRect(0, H - bandH, W, bandH);
  ctx.fillStyle = color.cream;
  ctx.font = `76px ${DISPLAY}`;
  ctx.fillText(T.logo, m, H - bandH / 2 + 28);
  ctx.font = `800 34px ${GOTHIC}`;
  ctx.textAlign = 'right';
  ctx.fillText(T.eventBand1, W - m, H - bandH / 2 - 8);
  ctx.fillText(T.eventBand2, W - m, H - bandH / 2 + 42);
  ctx.textAlign = 'left';
  return toBlob(c);
}

/** 초대 카드 1200×1200 (카톡): 크림 바탕 + 빨간 "너도 했냐?" + 그룹 이름 + 아래 검정 띠(워드마크 + 유입 문구) */
export async function makeInviteCard(i: { groupName: string }): Promise<Blob> {
  const W = 1200;
  const H = 1200;
  const top = T.inviteTop(i.groupName);
  await ensureFonts(`${T.logo}${top}${T.inviteHead.join('')}${T.inviteLine}${T.inviteBand}`);
  const { c, ctx } = canvasOf(W, H);
  const m = 72;
  ctx.fillStyle = color.cream;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color.black;
  ctx.font = `800 36px ${GOTHIC}`;
  ctx.fillText(top, m, m + 30);
  ctx.fillRect(m, m + 56, W - m * 2, 8);

  // 헤드라인 두 줄: 폭을 꽉 채우게
  let size = 330;
  ctx.font = `${size}px ${DISPLAY}`;
  const widest = Math.max(...T.inviteHead.map((t) => ctx.measureText(t).width));
  if (widest > W - m * 2) size = Math.floor((size * (W - m * 2)) / widest);
  ctx.font = `${size}px ${DISPLAY}`;
  const lh = size * 0.88;
  ctx.fillStyle = color.red;
  T.inviteHead.forEach((t, k) => ctx.fillText(t, m - 8, m + 100 + lh * (k + 1)));

  ctx.fillStyle = color.black;
  ctx.font = `800 40px ${GOTHIC}`;
  ctx.fillText(T.inviteLine, m, m + 100 + lh * 2 + 100);

  const bandH = 170;
  ctx.fillRect(0, H - bandH, W, bandH);
  ctx.fillStyle = color.cream;
  ctx.font = `76px ${DISPLAY}`;
  ctx.fillText(T.logo, m, H - bandH / 2 + 28);
  ctx.font = `800 36px ${GOTHIC}`;
  ctx.textAlign = 'right';
  ctx.fillText(T.inviteBand, W - m, H - bandH / 2 + 14);
  ctx.textAlign = 'left';
  return toBlob(c);
}

export type YearCardInput = {
  name: string;
  year: number;
  /** 지난해 카드(1월에 보는 작년): 숫자 앞 글자가 "올해" 대신 "2026년", 문장은 "N번 모자랐다." */
  past: boolean;
  goal: number;
  /** 그해 횟수가 인정된 날(YYYY-MM-DD) */
  days: string[];
  /** 그날 칸에 깔 작은 사진 주소 {날짜: 주소}. 없으면(지운 사진) 빨간 칸 */
  photos: Record<string, string>;
  /** 날짜 없는 옛 기록(150 Challenge) */
  legacy: number;
  /** 연말 2+1 보너스 */
  bonus: number;
  /** 오늘(YYYY-MM-DD). 이후 날은 테두리만 */
  today: string;
};

/** 작은 사진들을 받아 그림으로 (canvas가 더럽혀지지 않게 파일로 받아서 푼다). 실패한 건 빼고 */
async function loadBitmaps(urls: Record<string, string>): Promise<Map<string, ImageBitmap | HTMLImageElement>> {
  const out = new Map<string, ImageBitmap | HTMLImageElement>();
  const keys = Object.keys(urls);
  let next = 0;
  const worker = async () => {
    while (next < keys.length) {
      const k = keys[next++];
      try {
        const r = await fetch(urls[k]);
        if (!r.ok) continue;
        const b = await r.blob();
        if (typeof createImageBitmap === 'function') out.set(k, await createImageBitmap(b));
        else {
          const u = URL.createObjectURL(b);
          out.set(k, await loadImage(u));
          URL.revokeObjectURL(u);
        }
      } catch {
        // 한 장 못 받아도 카드는 만든다(빨간 칸)
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  return out;
}

/**
 * 나의 1년 카드 스토리 1080×1920 (사용자 결정 2026-12-12, 시안 2026-12-02):
 * 큰 숫자(그해 누적/목표) + 1~12월 달력(월요일 시작, 3열×4줄). 인증한 날 칸은 그날 작은 사진(나만 보기 사진 포함), 지운 사진은 빨간 칸.
 * 날짜 없는 옛 기록·2+1 보너스는 아래 한 줄.
 */
export async function makeYearCard(i: YearCardInput): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const m = 60;
  const count = i.days.length + i.legacy + i.bonus;
  const left = i.goal - count;
  const sentence = left <= 0 ? YEAR.done : i.past ? YEAR.short(left) : YEAR.left(left);
  const label = i.past ? YEAR.pastLabel(i.year) : T.countYear;
  const foot = [i.legacy > 0 ? YEAR.legacy(i.legacy) : '', i.bonus > 0 ? YEAR.bonus(i.bonus) : ''].filter(Boolean).join(' · ');
  await ensureFonts(`${T.logo}${T.didInvite}${YEAR.top(i.name, i.year)}${label}${sentence}${foot}0123456789/월번`);
  const imgs = await loadBitmaps(i.photos);
  const { c, ctx } = canvasOf(W, H);
  ctx.fillStyle = color.cream;
  ctx.fillRect(0, 0, W, H);

  // 1. 로고 — 왼쪽 위, 빨강 −3° / 2. 이름 · 2026 나의 1년 — 오른쪽 위, 검정
  sticker(ctx, { x: m, y: m, font: `64px ${DISPLAY}`, size: 64, bg: color.red,
    runs: [{ text: T.logo, color: color.black }], rotate: -3, padX: 28, padY: 16 });
  sticker(ctx, { x: W - m, y: m + 8, font: `800 34px ${GOTHIC}`, size: 34, bg: color.black,
    runs: [{ text: YEAR.top(i.name, i.year), color: color.cream }], padX: 22, padY: 14, anchor: 'right' });

  // 3. 큰 숫자: 올해 142/150 + 한 문장
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color.black;
  ctx.font = `800 44px ${GOTHIC}`;
  ctx.fillText(label, m, 250);
  ctx.font = `250px ${DISPLAY}`;
  const big = String(count);
  ctx.fillText(big, m - 6, 480);
  const bw = ctx.measureText(big).width;
  ctx.fillStyle = color.gray;
  ctx.font = `130px ${DISPLAY}`;
  ctx.fillText(`/${i.goal}`, m + bw + 6, 480);
  ctx.fillStyle = left <= 0 ? color.textRed : color.black;
  ctx.font = `800 44px ${GOTHIC}`;
  ctx.fillText(sentence, m, 548);

  // 4. 달력 3열×4줄, 한 달 = 월 이름 + 7칸×최대 6줄 (월요일 시작)
  const cell = 36;
  const gap = 4;
  const monthW = cell * 7 + gap * 6;
  const gapX = (W - m * 2 - monthW * 3) / 2;
  const headH = 48;
  const blockH = headH + cell * 6 + gap * 5;
  const gapY = 18;
  const top = 590;
  const done = new Set(i.days);
  for (let mo = 1; mo <= 12; mo++) {
    const col = (mo - 1) % 3;
    const row = Math.floor((mo - 1) / 3);
    const x0 = m + col * (monthW + gapX);
    const y0 = top + row * (blockH + gapY);
    const ym = `${i.year}-${String(mo).padStart(2, '0')}`;
    const monthDone = i.days.filter((d) => d.startsWith(ym)).length;
    ctx.fillStyle = color.black;
    ctx.font = `36px ${DISPLAY}`;
    ctx.fillText(YEAR.month(mo), x0, y0 + 36);
    if (monthDone > 0) {
      ctx.fillStyle = color.bodyGray;
      ctx.font = `800 26px ${GOTHIC}`;
      ctx.textAlign = 'right';
      ctx.fillText(YEAR.monthCount(monthDone), x0 + monthW, y0 + 34);
      ctx.textAlign = 'left';
    }
    const first = new Date(Date.UTC(i.year, mo - 1, 1));
    const lead = (first.getUTCDay() + 6) % 7; // 월요일 = 0
    const len = new Date(Date.UTC(i.year, mo, 0)).getUTCDate();
    for (let d = 1; d <= len; d++) {
      const k = lead + d - 1;
      const x = x0 + (k % 7) * (cell + gap);
      const y = y0 + headH + Math.floor(k / 7) * (cell + gap);
      const date = `${ym}-${String(d).padStart(2, '0')}`;
      if (done.has(date)) {
        const img = imgs.get(date);
        if (img) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, cell, cell);
          ctx.clip();
          ctx.translate(x, y);
          drawCover(ctx, img, cell, cell);
          ctx.restore();
        } else {
          ctx.fillStyle = color.red;
          ctx.fillRect(x, y, cell, cell);
        }
      } else if (date > i.today) {
        ctx.strokeStyle = color.line;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
      } else {
        ctx.fillStyle = color.surface;
        ctx.fillRect(x, y, cell, cell);
      }
    }
  }

  // 5. 아래: 날짜 없는 기록·보너스 한 줄(있으면) + 너도 했냐 →
  const bottomY = H - m - 62;
  if (foot) {
    ctx.fillStyle = color.bodyGray;
    ctx.font = `800 30px ${GOTHIC}`;
    ctx.fillText(foot, m, bottomY + 42);
  }
  sticker(ctx, { x: W - m, y: bottomY, font: `800 34px ${GOTHIC}`, size: 34, bg: color.red,
    runs: [{ text: T.didInvite, color: color.black }], padX: 22, padY: 14, anchor: 'right' });

  imgs.forEach((b) => ('close' in b ? b.close() : undefined));
  return toBlob(c);
}
