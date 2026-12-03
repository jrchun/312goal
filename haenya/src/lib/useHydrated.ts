import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

let hydrated = false;

/**
 * 웹에서 화면이 처음 뜬 뒤(정적 HTML을 이어받은 뒤)면 true.
 * 미리 만들어 둔 HTML에는 주소 뒤 `?first=1` 같은 값이 없다. 그 값으로 첫 글자를 바꾸면 HTML과 첫 화면이 달라져
 * React 오류(#418)가 나고 화면을 통째로 다시 그린다(2026-12-03 /mochi?first=1 에서 발견).
 * → 주소 값에 따라 달라지는 글자는 `useHydrated()`가 true일 때만 쓴다. 한 번 뜬 뒤 옮겨 간 화면은 처음부터 true.
 */
export function useHydrated(): boolean {
  const [ready, setReady] = useState(() => hydrated || Platform.OS !== 'web');
  useEffect(() => {
    hydrated = true;
    setReady(true);
  }, []);
  return ready;
}
