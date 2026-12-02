import { useColorScheme } from 'react-native';
import { IS_TOSS } from './target';

/**
 * 휴대폰 밝게/어둡게 설정. 토스판은 앱인토스 규칙(라이트 모드만)이라 항상 'light'.
 * (웹은 사용자 요청 2026-11-10대로 휴대폰 설정을 따른다)
 */
export function useScheme(): 'light' | 'dark' {
  const s = useColorScheme();
  if (IS_TOSS) return 'light';
  return s === 'dark' ? 'dark' : 'light';
}
