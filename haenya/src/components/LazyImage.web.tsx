import { useEffect, useRef, useState } from 'react';
import { cachedPhotoUrl } from '../lib/photoCache';

/**
 * 격자용 사진 (웹): 화면에 가까워질 때만 내려받는다.
 * 작은 사진(src)이 없거나 깨지면 큰 사진(fallback)으로 바꾼다. 사진이 수백 장이어도 탭이 느려지지 않게.
 * 한 번 받은 사진은 브라우저 저장소에 두고 다음 방문 때 다시 받지 않는다(src/lib/photoCache.web.ts).
 */
export function LazyImage({ src, fallback }: { src?: string; fallback?: string }) {
  const [broken, setBroken] = useState(false);
  const url = !broken && src ? src : fallback;
  const box = useRef<HTMLDivElement | null>(null);
  // IntersectionObserver가 없는 오래된 브라우저는 바로 받는다
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  const [shown, setShown] = useState<string | null>(null);

  // 화면 가까이(위아래 한 화면) 오면 받기 시작
  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '100% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near || !url) return;
    let alive = true;
    let local: string | null = null;
    cachedPhotoUrl(url).then((u) => {
      if (!alive) {
        if (u.startsWith('blob:')) URL.revokeObjectURL(u);
        return;
      }
      if (u.startsWith('blob:')) local = u;
      setShown(u);
    });
    return () => {
      alive = false;
      if (local) URL.revokeObjectURL(local);
      setShown(null);
    };
  }, [near, url]);

  if (!url) return null;
  return (
    <div ref={box} style={{ position: 'absolute', inset: 0 }}>
      {shown ? (
        <img
          src={shown}
          alt=""
          decoding="async"
          draggable={false}
          onError={() => setBroken(true)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : null}
    </div>
  );
}
