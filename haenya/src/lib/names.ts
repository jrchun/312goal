/**
 * 이름 한 칸 → 성/이름 나누기 (사용자 결정 2026-12-19: 가입 이름은 한 칸).
 * 한글 2~5자면 첫 글자가 성(두 글자 성 남궁·제갈 등은 4자 이상일 때 두 글자). 그 밖(외자 1자·외국 이름)은 null → 성/이름 두 칸으로.
 * DB 규칙과 같은 길이: 성 1~5자, 이름 1~10자.
 */
const TWO = ['남궁', '제갈', '선우', '황보', '독고', '사공', '서문', '동방', '어금', '망절', '탁정'];

export function splitName(full: string): { family: string; given: string } | null {
  const t = full.replace(/\s+/g, '');
  if (!/^[가-힣]{2,5}$/.test(t)) return null;
  const n = t.length >= 4 && TWO.includes(t.slice(0, 2)) ? 2 : 1;
  return { family: t.slice(0, n), given: t.slice(n) };
}

/** 성/이름이 저장 가능한 길이인지 */
export function nameOk(n: { family: string; given: string } | null): n is { family: string; given: string } {
  return !!n && n.family.length >= 1 && n.family.length <= 5 && n.given.length >= 1 && n.given.length <= 10;
}
