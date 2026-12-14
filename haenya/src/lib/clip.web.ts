/**
 * 내 영상 (웹) — 올해 인증샷을 한 장씩 넘기며 숫자가 올라가는 1080×1920 스토리 영상 (사용자 요청 2026-11-24).
 * 2026-12-04~: 사진을 한 장씩 바로 mp4로 굽는다(WebCodecs, `bake.web.ts`) → 몇 초면 끝나고 화질이 일정하다.
 *   그다음 그 파일을 화면에서 재생하고 바로 저장할 수 있다. 굽기가 안 되는 브라우저만 예전처럼 재생하면서 녹화(MediaRecorder).
 * 구성: 시작(이름) → 사진마다 "했다." + 올해 N/목표 → 끝(누적 큰 숫자 + 했냐? 띠).
 * 주간 영상(kind 'week'): 그 주 사진을 1초씩, 숫자는 그 주 횟수/주간 목표, 끝은 "12월 첫째 주 3번".
 */
import { CLIP, T } from '../copy/cards';
import { paint as color } from '../theme';
import { bakeCaps, bakeVideo } from './bake.web';
import { drawCover, ensureFonts, fitLeft, sticker } from './cards.web';
import { shareImage } from './share';
import type { ClipHandle, ClipInput, ClipSaveResult, ClipEvents } from './clip.types';

export * from './clip.types';

const DISPLAY = "'Black Han Sans'";
const GOTHIC = "'Gothic A1'";
const W = 1080; // 그림은 1080×1920 기준으로 그리고
const H = 1920;
const OUT_W = 720; // 녹화는 720×1280 (휴대폰이 실시간으로 버틸 크기)
const OUT_H = 1280;
const INTRO = 1.4;
const OUTRO = 2.6;
const WEEK_INTRO = 1.2;
const WEEK_PER = 1;
const WEEK_OUTRO = 2.4;
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 사진 한 장 시간: 기본 0.5초, 많으면 줄여서 전체 20초 안팎 (최소 0.2초) */
export const perPhoto = (n: number) => Math.max(0.2, Math.min(0.5, 20 / Math.max(1, n)));
export const clipSeconds = (n: number) => INTRO + n * perPhoto(n) + OUTRO;
/** 장면 시간: [시작, 사진 한 장, 끝] */
const timing = (c: ClipInput): [number, number, number] =>
  c.kind === 'week' ? [WEEK_INTRO, WEEK_PER, WEEK_OUTRO] : [INTRO, perPhoto(c.photos.length), OUTRO];

const dateLabel = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  const wd = DAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
  return `${m}월 ${day}일 ${wd}`;
};

const pickMime = () => {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const t of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return '';
};

/** 사진 파일을 미리 받아 둔다 (그릴 때는 앞쪽 몇 장만 풀어서 메모리를 아낀다) */
async function fetchAll(urls: string[], onProgress: (n: number) => void): Promise<(Blob | null)[]> {
  const out: (Blob | null)[] = new Array(urls.length).fill(null);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < urls.length) {
      const i = next++;
      out[i] = await fetch(urls[i]).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
      onProgress(++done);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out;
}

const decode = async (b: Blob): Promise<ImageBitmap | HTMLImageElement> => {
  if (typeof createImageBitmap === 'function') return createImageBitmap(b);
  const url = URL.createObjectURL(b);
  const img = new Image();
  img.src = url;
  await img.decode();
  URL.revokeObjectURL(url);
  return img;
};

function drawIntro(ctx: CanvasRenderingContext2D, c: ClipInput) {
  ctx.fillStyle = color.cream;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'top';
  ctx.fillStyle = color.black;
  ctx.font = `800 36px ${GOTHIC}`;
  const introLabel = c.kind === 'week' ? c.weekLabel ?? '' : c.kind === 'group' ? CLIP.groupRecord(c.year) : CLIP.myRecord(c.year);
  const introLabelW = ctx.measureText(introLabel).width;
  // 긴 그룹 이름(최대 20자)이 오른쪽 글자와 겹치지 않게 (2026-12-15)
  ctx.fillText(fitLeft(ctx, c.groupName, 36, W - 112 - introLabelW - 32, (px) => `800 ${px}px ${GOTHIC}`), 56, 84);
  ctx.font = `800 36px ${GOTHIC}`;
  ctx.textAlign = 'right';
  ctx.fillText(introLabel, W - 56, 84);
  ctx.textAlign = 'left';
  ctx.fillRect(0, 150, W, 16);
  ctx.font = `${fitSize(ctx, `${c.name}.`, 400, W - 80)}px ${DISPLAY}`;
  ctx.fillText(`${c.name}.`, 40, 300);
  ctx.font = `220px ${DISPLAY}`;
  ctx.fillText(CLIP.introLine1, 48, 820);
  ctx.fillStyle = color.red;
  ctx.fillText(CLIP.introLine2, 48, 1060);
  ctx.fillStyle = color.black;
  ctx.font = `800 44px ${GOTHIC}`;
  const counted = c.total - c.before;
  ctx.fillText(
    c.kind === 'week' ? CLIP.weekIntro(c.weekCount ?? 0) : c.kind === 'group' ? CLIP.groupLine(c.people ?? 0, c.photos.length)
      : c.before > 0 ? CLIP.introSince(counted, c.before) : CLIP.introTotal(c.total),
    56, 1400);
}

function drawPhoto(ctx: CanvasRenderingContext2D, c: ClipInput, i: number, img: ImageBitmap | HTMLImageElement | null) {
  const p = c.photos[i];
  ctx.fillStyle = color.black;
  ctx.fillRect(0, 0, W, H);
  if (img) drawCover(ctx, img, W, H);
  const m = 60;
  const logo = sticker(ctx, { x: m, y: m + 10, font: `64px ${DISPLAY}`, size: 64, bg: color.cream,
    runs: [{ text: T.logo, color: color.black }], rotate: -3, padX: 28, padY: 16 });
  // 긴 그룹 이름(최대 20자)이 왼쪽 로고 스티커와 겹치지 않게 글자를 줄인다 (2026-12-15)
  const tagMax = W - m * 2 - logo.w - 40 - 22 * 2;
  const tagText = fitLeft(ctx, `${c.groupName} · ${i + 1}/${c.photos.length}`, 34, tagMax, (px) => `800 ${px}px ${GOTHIC}`);
  const tagFont = ctx.font;
  sticker(ctx, { x: W - m, y: m + 18, font: tagFont, size: 34, bg: color.black,
    runs: [{ text: tagText, color: color.cream }], padX: 22, padY: 14, anchor: 'right' });
  const didY = H * 0.55;
  const did = sticker(ctx, { x: m, y: didY, font: `210px ${DISPLAY}`, size: 210, bg: color.red,
    runs: [{ text: T.did, color: color.black }], rotate: -5, padX: 44, padY: 14, minWidth: W * 0.62, lineGap: 1.05 });
  const cntY = didY + did.h + 34;
  if (c.kind === 'group') {
    // 그룹 영상: 숫자 대신 올린 사람 이름 (숨긴 사진이 빠져 횟수가 틀리므로)
    sticker(ctx, { x: m, y: cntY, font: `118px ${DISPLAY}`, size: 118, bg: color.black,
      runs: [{ text: p.who ?? '', color: color.cream }], padX: 30, padY: 10, lineGap: 1.05 });
  } else {
    const goal = c.kind === 'week' ? c.weeklyGoal : c.goal;
    const cnt = sticker(ctx, { x: m, y: cntY, font: `118px ${DISPLAY}`, size: 118, bg: color.black,
      runs: [
        { text: `${c.kind === 'week' ? T.countWeek : T.countYear} `, color: color.cream, font: `800 44px ${GOTHIC}` },
        { text: String(p.n), color: color.cream },
        ...(goal ? [{ text: `/${goal}`, color: color.gray }] : []),
      ],
      padX: 30, padY: 10, lineGap: 1.05 });
    sticker(ctx, { x: m + cnt.w + 22, y: cntY + 16, font: `800 38px ${GOTHIC}`, size: 38, bg: color.cream,
      runs: [[{ text: `${c.name},`, color: color.black }], [{ text: !p.counted ? CLIP.extra : c.kind === 'week' ? CLIP.weekNth(p.n) : CLIP.nth(p.n), color: color.black }]],
      rotate: 2, padX: 22, padY: 14, lineGap: 1.3 });
  }
  sticker(ctx, { x: m, y: H - m - 70, font: `800 34px ${GOTHIC}`, size: 34, bg: color.cream,
    runs: [{ text: p.verified ? dateLabel(p.date) : `${dateLabel(p.date)} · ${CLIP.unverified}`, color: color.black }], padX: 22, padY: 14 });
}

function drawOutro(ctx: CanvasRenderingContext2D, c: ClipInput) {
  ctx.fillStyle = color.cream;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'top';
  ctx.fillStyle = color.black;
  ctx.font = `800 36px ${GOTHIC}`;
  ctx.fillText(c.groupName, 56, 84);
  ctx.fillRect(0, 150, W, 16);
  ctx.font = `${fitSize(ctx, `${c.name}.`, 220, W - 80)}px ${DISPLAY}`;
  ctx.fillText(`${c.name}.`, 40, 260);
  const week = c.kind === 'week';
  const group = c.kind === 'group';
  const big = week ? c.weekCount ?? 0 : c.total;
  const goal = week ? c.weeklyGoal : c.goal;
  ctx.font = `${fitSize(ctx, String(big), 420, W - 80)}px ${DISPLAY}`;
  ctx.fillText(String(big), 40, 520);
  if (goal) {
    ctx.fillStyle = color.gray;
    ctx.font = `200px ${DISPLAY}`;
    ctx.fillText(`/${goal}`, 48, 980);
  }
  ctx.fillStyle = color.black;
  ctx.font = `800 48px ${GOTHIC}`;
  const left = goal ? goal - big : 0;
  ctx.fillText(
    week
      ? `${CLIP.weekEnd(c.weekLabel ?? '', big)} ${goal ? (left > 0 ? CLIP.weekShort(left) : CLIP.weekMet) : ''}`
      : group ? CLIP.groupLine(c.people ?? 0, c.photos.length)
      : `${CLIP.endTotal(c.total)} ${goal ? (left > 0 ? CLIP.endLeft(left) : CLIP.endOver) : ''}`,
    56, 1290);
  ctx.fillStyle = color.bodyGray;
  ctx.fillText(CLIP.endAsk, 56, 1360);
  ctx.fillStyle = color.black;
  ctx.fillRect(0, H - 300, W, 300);
  ctx.fillStyle = color.red;
  ctx.font = `110px ${DISPLAY}`;
  ctx.fillText(T.logo, 56, H - 210);
  ctx.fillStyle = color.cream;
  ctx.font = `800 40px ${GOTHIC}`;
  ctx.textAlign = 'right';
  ctx.fillText(T.didInvite, W - 56, H - 168);
  ctx.textAlign = 'left';
}

/** 폭에 맞게 글자 크기 줄이기 (긴 이름) */
function fitSize(ctx: CanvasRenderingContext2D, text: string, size: number, maxW: number) {
  ctx.font = `${size}px ${DISPLAY}`;
  const w = ctx.measureText(text).width;
  return w > maxW ? Math.floor((size * maxW) / w) : size;
}

/**
 * 영상을 el(화면의 빈 상자) 안에 띄우고 재생한다. 첫 재생을 녹화해 events.recorded로 넘긴다.
 * 녹화를 못 하는 브라우저면 recorded(null) — 보기만 된다.
 */
export function mountClip(el: unknown, c: ClipInput, events: ClipEvents): ClipHandle {
  const box = el as HTMLElement;
  const canvas = document.createElement('canvas');
  canvas.width = OUT_W;
  canvas.height = OUT_H;
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' });
  box.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(OUT_W / W, 0, 0, OUT_H / H, 0, 0);

  let alive = true;
  let raf = 0;
  let blobs: (Blob | null)[] = [];
  const bitmaps = new Map<number, ImageBitmap | HTMLImageElement>();
  const pending = new Set<number>();
  const [intro, per, outro] = timing(c);
  const total = intro + c.photos.length * per + outro;
  let recorded = false;

  const ensure = (from: number) => {
    for (let i = from; i < Math.min(c.photos.length, from + 5); i++) {
      if (bitmaps.has(i) || pending.has(i) || !blobs[i]) continue;
      pending.add(i);
      decode(blobs[i]!).then((b) => { pending.delete(i); if (alive) bitmaps.set(i, b); }).catch(() => pending.delete(i));
    }
    for (const k of [...bitmaps.keys()]) {
      if (k < from - 1) {
        const b = bitmaps.get(k);
        if (b && 'close' in b) b.close();
        bitmaps.delete(k);
      }
    }
  };

  let lastPhoto: ImageBitmap | HTMLImageElement | null = null;
  const frame = (t: number) => {
    if (t < intro) {
      drawIntro(ctx, c);
      ensure(0);
    } else if (t < intro + c.photos.length * per) {
      const i = Math.min(c.photos.length - 1, Math.floor((t - intro) / per));
      ensure(i);
      const img = bitmaps.get(i) ?? lastPhoto; // 아직 못 풀었으면 앞 사진 유지
      lastPhoto = img ?? null;
      drawPhoto(ctx, c, i, img ?? null);
    } else drawOutro(ctx, c);
  };

  const play = () => {
    cancelAnimationFrame(raf);
    const mime = recorded ? null : pickMime();
    let rec: MediaRecorder | null = null;
    const chunks: Blob[] = [];
    const stream = mime !== null && 'captureStream' in canvas ? canvas.captureStream(30) : null;
    if (stream) {
      try {
        rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 6_000_000 });
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.onstop = () => {
          stream.getTracks().forEach((tr) => tr.stop());
          if (!alive) return;
          recorded = true;
          events.recorded(chunks.length ? new Blob(chunks, { type: (rec?.mimeType || mime || 'video/mp4').split(';')[0] }) : null);
        };
        rec.start(500);
      } catch {
        rec = null;
      }
    }
    if (!rec && !recorded) {
      recorded = true;
      events.recorded(null);
    }
    events.state('playing');
    lastPhoto = null;
    const t0 = performance.now();
    const tick = () => {
      if (!alive) return;
      const t = (performance.now() - t0) / 1000;
      frame(Math.min(t, total));
      events.time?.(Math.min(1, t / total));
      if (t < total) raf = requestAnimationFrame(tick);
      else {
        // 마지막 장면이 영상에 담기도록 잠깐 기다렸다 멈춘다
        setTimeout(() => rec?.state === 'recording' && rec.stop(), 300);
        events.state('done');
      }
    };
    raf = requestAnimationFrame(tick);
  };

  (async () => {
    events.state('loading');
    events.progress(0, c.photos.length);
    await ensureFonts(`${T.logo}${T.did}${T.didInvite}${T.countWeek}${T.countYear}0123456789/·월화수목금토일 ${c.name}${c.groupName}${Object.values(CLIP).map((v) => (typeof v === 'string' ? v : (v as (...a: unknown[]) => string)(0, 0))).join('')}${c.weekLabel ?? ''}`);
    drawIntro(ctx, c);
    blobs = await fetchAll(c.photos.map((p) => p.url), (n) => alive && events.progress(n, c.photos.length));
    if (!alive) return;
    const baked = await bake().catch(() => null);
    if (!alive) return;
    if (baked) {
      showVideo(baked);
      return;
    }
    ensure(0);
    play();
  })();

  /** 바로 굽기: 장면 = 시작 · 사진들 · 끝. 사진은 그 장면에서만 풀고 바로 닫는다(메모리) */
  async function bake(): Promise<Blob | null> {
    const caps = await bakeCaps();
    if (!caps.codec) return null;
    const n = c.photos.length;
    let last: ImageBitmap | HTMLImageElement | null = null;
    const blob = await bakeVideo({
      codec: caps.codec,
      scenes: n + 2,
      seconds: (i) => (i === 0 ? intro : i <= n ? per : outro),
      draw: async (bctx, i) => {
        bctx.setTransform(OUT_W / W, 0, 0, OUT_H / H, 0, 0);
        if (i === 0) drawIntro(bctx, c);
        else if (i <= n) {
          const b = blobs[i - 1];
          const img = b ? await decode(b).catch(() => null) : null;
          if (img) {
            if (last && 'close' in last) last.close();
            last = img;
          }
          drawPhoto(bctx, c, i - 1, last);
        } else drawOutro(bctx, c);
      },
      onProgress: (d) => alive && events.baking?.(Math.min(d, n), n),
    });
    if (last && 'close' in (last as object)) (last as ImageBitmap).close();
    return blob;
  }

  let video: HTMLVideoElement | null = null;
  function showVideo(blob: Blob) {
    canvas.remove();
    video = document.createElement('video');
    video.src = URL.createObjectURL(blob);
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    Object.assign(video.style, { width: '100%', height: '100%', display: 'block', objectFit: 'contain' });
    video.onended = () => alive && events.state('done');
    video.ontimeupdate = () => video && events.time?.(video.duration ? video.currentTime / video.duration : 0);
    box.appendChild(video);
    recorded = true;
    events.recorded(blob);
    events.state('playing');
    video.play().catch(() => events.state('done')); // 자동 재생이 막히면 버튼(다시 보기)으로
  }

  const replay = () => {
    if (video) {
      video.currentTime = 0;
      events.state('playing');
      video.play().catch(() => events.state('done'));
    } else play();
  };

  return {
    replay,
    destroy: () => {
      alive = false;
      cancelAnimationFrame(raf);
      bitmaps.forEach((b) => 'close' in b && b.close());
      canvas.remove();
      if (video) {
        video.pause();
        URL.revokeObjectURL(video.src);
        video.remove();
      }
    },
  };
}

/** 영상 저장: 공유 시트(아이폰 → "비디오 저장"·인스타) → 안 되면 내려받기 → 카톡 안이면 안내 */
export async function saveClip(blob: Blob, filename: string): Promise<ClipSaveResult> {
  // 공유 창(토스판은 안 되면 토스 SDK로 휴대폰에 저장, src/toss/lib/share.ts)
  const r = await shareImage(blob, filename);
  if (r !== 'manual') return r;
  if (/KAKAOTALK/i.test(navigator.userAgent)) return 'kakao';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return 'downloaded';
}
