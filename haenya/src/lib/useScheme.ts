import { useColorScheme } from 'react-native';

/** 휴대폰 밝게/어둡게 설정 (웹판은 사용자 요청 2026-11-10대로 따른다). 토스판은 src/toss/lib/useScheme.ts(항상 밝게) */
export function useScheme(): 'light' | 'dark' {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}
