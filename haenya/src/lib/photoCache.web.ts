/**
 * 받은 사진을 브라우저 저장소(Cache Storage)에 두고 다음 방문 때 다시 받지 않는다 (2026-12-16).
 * 사진 주소(서명 URL)는 열 때마다 열쇠(?token=)가 바뀌어서 브라우저가 같은 사진을 새 사진으로 알고 다시 받았다.
 * 그래서 열쇠를 뗀 경로로 저장한다. 사진 파일은 한 번 올리면 바뀌지 않는다(경로가 매번 새로 생김).
 * 권한: 꺼내는 건 서버가 방금 서명해 준 주소가 있을 때만이라, 볼 권한이 없어진 사진은 화면에 안 나온다.
 * 로그아웃하면 통째로 지운다(photos.ts clearSignedUrls).
 */
const NAME = 'haenya-photos-v1';

const keyOf = (url: string) => {
  const u = new URL(url);
  return u.origin + u.pathname;
};

export async function cachedPhotoUrl(url: string): Promise<string> {
  if (typeof caches === 'undefined' || !/^https:/.test(url)) return url;
  try {
    const key = keyOf(url);
    const box = await caches.open(NAME);
    const hit = await box.match(key);
    if (hit) return URL.createObjectURL(await hit.blob());
    const r = await fetch(url);
    if (!r.ok) return url;
    const blob = await r.blob();
    box.put(key, new Response(blob, { headers: { 'Content-Type': blob.type || 'image/jpeg' } })).catch(() => undefined);
    return URL.createObjectURL(blob);
  } catch {
    return url; // 저장소를 못 쓰는 브라우저(사생활 보호 창 등)는 그냥 주소로
  }
}

export async function clearPhotoCache(): Promise<void> {
  if (typeof caches === 'undefined') return;
  await caches.delete(NAME).catch(() => undefined);
}
