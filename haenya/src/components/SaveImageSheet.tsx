import { Image, Modal, StyleSheet, Text, View } from 'react-native';
import { color, radius, space, type } from '../theme';
import { Button } from './Button';
import { T } from '../copy/components';

/** 공유 시트를 못 쓰는 브라우저(카톡 인앱 등)에서: 카드 이미지를 크게 띄우고 길게 눌러 저장하게 안내 */
export function SaveImageSheet({ uri, onClose, text }: { uri: string | null; onClose: () => void; text?: string }) {
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.box}>
          {uri ? <Image source={{ uri }} style={styles.img} resizeMode="contain" /> : null}
          <Text style={[type.sentence, styles.text]}>{text ?? T.saveImage}</Text>
          <Button variant="secondary" label={T.close} arrow={false} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: color.scrim, alignItems: 'center', justifyContent: 'center', padding: space(5) },
  box: { width: '100%', maxWidth: 390, gap: space(4), backgroundColor: color.cream, borderRadius: radius.card, padding: space(5) },
  img: { width: '100%', aspectRatio: 9 / 16, maxHeight: 520 },
  text: { color: color.black },
});
