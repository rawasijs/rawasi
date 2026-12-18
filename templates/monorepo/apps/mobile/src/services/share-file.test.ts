import { describe, expect, it, jest } from '@jest/globals';
import * as Sharing from 'expo-sharing';
import { base64Of, shareFile } from './share-file';

const mockWrite = jest.fn((_content: string, _options: { encoding: string }) => Promise.resolve());
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: jest.fn((dir: string, name: string) => ({
    uri: `${dir}/${name}`,
    write: (content: string, options: { encoding: string }) => mockWrite(content, options),
  })),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(() => Promise.resolve()) }));

// React Native has a FileReader; jest's environment does not: a stand-in reading as a data URL.
class TestFileReader {
  result: string | null = null;
  error: Error | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readAsDataURL(blob: Blob) {
    void blob.text().then((text) => {
      this.result = `data:${blob.type};base64,${btoa(text)}`;
      this.onload?.();
    });
  }
}
globalThis.FileReader = TestFileReader as unknown as typeof FileReader;

const pdfBlob = () => new Blob(['%PDF-1.7'], { type: 'application/pdf' });

describe('share-file', () => {
  it('reads a blob as base64', async () => {
    expect(await base64Of(pdfBlob())).toBe(btoa('%PDF-1.7'));
  });

  it('keeps the file in the cache and opens the share sheet', async () => {
    await shareFile(pdfBlob(), 'INV-1.pdf', 'application/pdf');
    expect(mockWrite).toHaveBeenCalledWith(btoa('%PDF-1.7'), { encoding: 'base64' });
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/INV-1.pdf', {
      mimeType: 'application/pdf',
      dialogTitle: 'INV-1.pdf',
    });
  });
});
