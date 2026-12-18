import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** A blob's bytes as base64 (React Native's Blob has no `arrayBuffer`). */
export function base64Of(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      resolve(url.slice(url.indexOf(',') + 1));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * A file the API sent (a PDF), handed to the phone: kept in the cache, then the share sheet (save
 * to Files, mail, WhatsApp, print). The web preview opens it in a new tab.
 */
export async function shareFile(blob: Blob, name: string, mimeType: string): Promise<void> {
  if (Platform.OS === 'web') {
    window.open(URL.createObjectURL(blob), '_blank');
    return;
  }
  const file = new File(Paths.cache, name);
  await file.write(await base64Of(blob), { encoding: 'base64' });
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}
