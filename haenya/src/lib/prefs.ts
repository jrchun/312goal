/**
 * 이 기기에만 기억하는 작은 설정 (웹: localStorage). 못 쓰는 환경(사생활 보호 창 등)이면 그냥 기본값.
 * 예: 인증할 때 마지막으로 고른 "사진도 보여주기" 선택.
 */
const mem = new Map<string, string>();

export function getPref(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage.getItem(`haenya:${key}`);
  } catch {
    // 저장소를 못 쓰면 메모리로
  }
  return mem.get(key) ?? null;
}

export function setPref(key: string, value: string) {
  mem.set(key, value);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(`haenya:${key}`, value);
  } catch {
    // 무시
  }
}
