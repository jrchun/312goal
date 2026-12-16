/** 앱(native)은 이미지 부품이 알아서 저장한다. 웹은 photoCache.web.ts */
export const cachedPhotoUrl = async (url: string): Promise<string> => url;
export const clearPhotoCache = async (): Promise<void> => undefined;
