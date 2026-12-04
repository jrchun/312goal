import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Rule } from '../../components/Rule';
import { Screen } from '../../components/Screen';
import { bakeCaps, bakeVideo, BAKE_H, BAKE_W, type BakeCaps } from '../../lib/bake';
import { shareImage } from '../../lib/share';
import { loadMyTab } from '../../lib/tabData';
import { useSession } from '../../lib/session';
import { color, font, paint, space, type } from '../../theme';

/**
 * 진단용 숨은 화면 (/debug/video, 2026-12-04): 사진을 바로 mp4로 굽는 방식(WebCodecs)이
 * 이 브라우저·토스 앱에서 되는지 확인한다. 내 인증샷(없으면 색 칸)으로 시험 영상을 만들고 재생·저장해 본다.
 * 서버에는 아무것도 올리지 않는다.
 */
export default function VideoDebug() {
  const s = useSession();
  const [caps, setCaps] = useState<BakeCaps | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [saved, setSaved] = useState('');

  useEffect(() => {
    if (Platform.OS === 'web') bakeCaps().then(setCaps).catch((e) => setLines([`확인 오류: ${String(e)}`]));
  }, []);

  const run = async (kind: 'photos' | 'long') => {
    if (!caps?.codec) return;
    setBusy(true);
    setSaved('');
    if (url) URL.revokeObjectURL(url);
    setUrl(null);
    const out: string[] = [];
    const log = (l: string) => {
      out.push(l);
      setLines([...out]);
    };
    try {
      let imgs: ImageBitmap[] = [];
      if (kind === 'photos') {
        const gid = s.membership?.group.id;
        const uid = s.session?.user.id;
        if (gid && uid) {
          const t0 = performance.now();
          const tab = await loadMyTab(gid, uid);
          const urls = tab.photos.slice(0, 20).map((p) => tab.urls[p.photo_path]).filter(Boolean);
          const blobs = await Promise.all(urls.map((u) => fetch(u).then((r) => (r.ok ? r.blob() : null)).catch(() => null)));
          imgs = await Promise.all(blobs.filter((b): b is Blob => !!b).map((b) => createImageBitmap(b)));
          log(`내 사진 ${imgs.length}장 받기: ${Math.round(performance.now() - t0)}ms`);
        }
        if (!imgs.length) log('내 사진이 없어서 색 칸 10장으로 만든다.');
      }
      const scenes = kind === 'long' ? 150 : Math.max(imgs.length, 10);
      const seconds = kind === 'long' ? 0.15 : 1;
      const t1 = performance.now();
      const result = await bakeVideo({
        codec: caps.codec,
        scenes: scenes + 1,
        seconds: (i) => (i === scenes ? 2 : seconds),
        draw: (ctx, i) => {
          ctx.fillStyle = paint.cream;
          ctx.fillRect(0, 0, BAKE_W, BAKE_H);
          const img = imgs[i];
          if (img) {
            const r = Math.max(BAKE_W / img.width, BAKE_H / img.height);
            const w = img.width * r;
            const h = img.height * r;
            ctx.drawImage(img, (BAKE_W - w) / 2, (BAKE_H - h) / 2, w, h);
          } else if (i < scenes) {
            ctx.fillStyle = `hsl(${(i * 37) % 360} 60% 55%)`;
            ctx.fillRect(60, 200, BAKE_W - 120, BAKE_H - 400);
          }
          ctx.fillStyle = paint.red;
          ctx.fillRect(40, 60, 300, 110);
          ctx.fillStyle = paint.black;
          ctx.font = 'bold 72px sans-serif';
          ctx.textBaseline = 'top';
          ctx.fillText(i === scenes ? '끝.' : `${i + 1}/${scenes}`, 60, 75);
        },
        onProgress: (d, n) => setLines([...out, `굽는 중 ${d}/${n}`]),
      });
      imgs.forEach((b) => b.close());
      const sec = ((scenes * Math.max(1, Math.round(seconds * 30))) / 30 + 2).toFixed(1);
      log(`굽기 끝: ${Math.round(performance.now() - t1)}ms · 영상 ${sec}초 · ${Math.round(result.size / 1024)}KB`);
      setBlob(result);
      setUrl(URL.createObjectURL(result));
    } catch (e) {
      log(`굽기 실패: ${e instanceof Error ? `${e.name} ${e.message}` : String(e)}`);
    }
    setBusy(false);
  };

  const save = async () => {
    if (!blob) return;
    const r = await shareImage(blob, 'haenya-test.mp4');
    setSaved(r === 'shared' ? '저장·공유 창 열림(또는 저장됨).' : r === 'cancelled' ? '취소함.' : '저장 방법 없음(manual).');
  };

  if (Platform.OS !== 'web') return null;
  return (
    <Screen>
      <Text style={styles.title}>영상 시험.</Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>사진을 바로 영상으로 굽는다. 아무것도 안 올린다.</Text>
      <View style={styles.out}>
        <Text selectable style={styles.line}>VideoEncoder: {caps ? (caps.videoEncoder ? '있음' : '없음') : '확인 중'}</Text>
        <Text selectable style={styles.line}>H.264 설정: {caps ? caps.codec ?? '안 됨' : '확인 중'}</Text>
        <Text selectable style={styles.line}>MediaRecorder: {caps ? caps.mediaRecorder.join(', ') || '없음' : '확인 중'}</Text>
        <Text selectable style={styles.line}>브라우저: {caps?.ua ?? ''}</Text>
      </View>
      <View style={styles.actions}>
        <Button label="내 사진으로 시험 영상" onPress={() => run('photos')} busy={busy} disabled={!caps?.codec} />
        <Button variant="secondary" label="150장 빨리감기 시험" onPress={() => run('long')} disabled={busy || !caps?.codec} />
      </View>
      <View style={styles.out}>
        {lines.map((l, i) => (
          <Text key={i} selectable style={styles.line}>{l}</Text>
        ))}
      </View>
      {url ? (
        <View style={styles.actions}>
          {/* eslint-disable-next-line react-native/no-raw-text */}
          <video src={url} controls playsInline style={{ width: '100%', maxHeight: 480, background: color.black }} />
          <Button variant="secondary" label="저장·공유해 보기" onPress={save} />
          {saved ? <Text style={styles.line}>{saved}</Text> : null}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 56, lineHeight: 60, color: color.black, paddingBottom: space(4) },
  sentence: { color: color.black, paddingTop: space(4) },
  actions: { gap: space(3), paddingTop: space(5) },
  out: { gap: space(1), paddingTop: space(5) },
  line: { ...font.body, fontSize: 12, lineHeight: 17, color: color.black },
});
