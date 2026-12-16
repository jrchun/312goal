/**
 * 홍보 페이지 이탈 기록 (사용자 요청 2026-12-16). 웹만, 토스판은 아무것도 안 한다.
 * 홍보 페이지(/2027)나 첫 화면(/, 페이지 이름 'home')에 들어오면 이 기기에 무작위 번호(vid)를 만들고, 그 뒤 단계(시작 버튼 → 이름 화면 → 가입 끝)를 DB log_funnel()에 남긴다.
 * 이름·IP는 남기지 않는다. 운영자는 /admin 에서 admin_funnel()로 본다. 기록이 실패해도 화면 동작에는 영향 없음.
 * 가입한 뒤 첫 인증은 DB가 그 계정의 인증으로 센다(여기서 안 보냄).
 */
import { supabase } from './supabase';
import { IS_TOSS } from './target';

export type FunnelStep = 'view' | 'start' | 'restore' | 'login' | 'signup';
const KEY = 'funnel';
/** 홍보 페이지를 본 뒤 이 기간 안에 가입하면 그 페이지 덕으로 센다 */
const KEEP_MS = 7 * 24 * 3600 * 1000;

type Saved = { vid: string; page: string; src: string; at: number };

function read(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    return v && Date.now() - v.at < KEEP_MS ? v : null;
  } catch {
    return null;
  }
}

/** 앱 안 브라우저로 열었으면 그 앱(쓰레드·인스타는 링크를 눌러도 들어오기 전 주소를 안 넘기는 때가 많다).
 *  쓰레드 앱 브라우저는 이름에 'Barcelona'(쓰레드의 내부 이름)가 들어간다. */
function inApp(): string | null {
  const ua = navigator.userAgent;
  if (/Barcelona|Threads/i.test(ua)) return 'threads';
  if (/Instagram/i.test(ua)) return 'instagram';
  if (/KAKAOTALK/i.test(ua)) return 'kakao';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'facebook';
  // 이름을 안 밝히는 앱 안 브라우저(2026-12-16 실제 기록이 다 direct로 나와서): 아이폰은 'Safari' 글자가 없고
  // 홈 화면에 추가한 했냐(standalone)도 아닐 때, 안드로이드는 '; wv)'가 붙을 때. 어느 앱인지는 모른다
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (/iPhone|iPad/.test(ua) && !/Safari/.test(ua) && !standalone) return 'inapp';
  if (/Android/.test(ua) && /; wv\)/.test(ua)) return 'inapp';
  return null;
}

/** 어디서 왔나: 주소 ?from= 값 → 앱 안 브라우저 → 들어오기 전 사이트 → direct */
function source(): string {
  const from = new URLSearchParams(location.search).get('from');
  if (from) return from.slice(0, 20);
  const app = inApp();
  if (app) return app;
  const ref = document.referrer;
  if (!ref) return 'direct';
  try {
    const h = new URL(ref).hostname;
    if (h === location.hostname) return 'direct';
    if (h.includes('threads')) return 'threads';
    if (h.includes('instagram')) return 'instagram';
    if (h.includes('kakao')) return 'kakao';
    return h.replace(/^www\./, '').slice(0, 20);
  } catch {
    return 'direct';
  }
}

/**
 * 자동 테스트 브라우저(Playwright 등, navigator.webdriver)와 테스트 표시가 있는 기기는 남기지 않는다(2026-12-17 사용자 요청:
 * 작업 뒤 테스트가 새 유저처럼 보이지 않게). 사람이 직접 테스트할 땐 주소에 ?test=1 을 한 번 붙이면 그 기기는 계속 빠진다.
 * 테스트 계정(성 '테')으로 가입을 끝내면 DB가 그 기기 기록을 지운다.
 */
function isTest(): boolean {
  try {
    if (new URLSearchParams(location.search).get('test') === '1') localStorage.setItem('haenya-test', '1');
    if (localStorage.getItem('haenya-test') === '1') return true;
  } catch {}
  return navigator.webdriver === true || /HeadlessChrome/.test(navigator.userAgent);
}

function send(s: Saved, step: FunnelStep) {
  if (isTest()) return;
  supabase.rpc('log_funnel', { p_vid: s.vid, p_page: s.page, p_step: step, p_src: s.src }).then(
    () => {},
    () => {},
  );
}

/** 홍보 페이지가 뜰 때 한 번(화면이 뜬 뒤에). 이미 본 기기는 같은 번호·처음 출처를 쓴다 */
export function funnelView(page: string) {
  if (IS_TOSS || typeof window === 'undefined') return;
  let s = read();
  const now = source();
  // 같은 기기가 처음엔 그냥(direct) 왔다가 나중에 출처가 보이는 링크로 오면 그 출처로 바꾼다(DB도 direct일 때만 바꿈)
  if (s && s.page === page && s.src === 'direct' && now !== 'direct') {
    s = { ...s, src: now };
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {}
  }
  if (!s || s.page !== page) {
    const vid = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, '').slice(0, 32);
    s = { vid, page, src: now, at: Date.now() };
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {}
  }
  send(s, 'view');
}

/** 그 뒤 단계. 홍보 페이지를 거쳐 온 기기만 남긴다 */
export function funnelStep(step: Exclude<FunnelStep, 'view'>) {
  if (IS_TOSS || typeof window === 'undefined') return;
  const s = read();
  if (s) send(s, step);
}
