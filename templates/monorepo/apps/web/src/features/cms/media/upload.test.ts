import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsMedia } from '@starter/api-types';
import { api } from '@/api/client';
import { uploadFile } from './upload';

vi.mock('@/api/client', () => ({ api: { cms: { media: { upload: vi.fn() } } } }));

const film = new File(['…'], 'cups.mp4', { type: 'video/mp4' });

describe('uploadFile', () => {
  beforeEach(() => {
    vi.mocked(api.cms.media.upload)
      .mockReset()
      .mockResolvedValue({ id: 'still' } as CmsMedia);
  });

  it('sends a film after its first moment, which stands in for it', async () => {
    const still = new Blob(['…'], { type: 'image/jpeg' });
    await uploadFile(film, () => Promise.resolve(still));
    expect(vi.mocked(api.cms.media.upload).mock.calls).toEqual([
      [still, { name: 'cups.jpg' }],
      [film, { name: 'cups.mp4', posterId: 'still' }],
    ]);
  });

  it('sends a film alone when the browser cannot play it, and a picture as it is', async () => {
    await uploadFile(film, () => Promise.resolve(null));
    const picture = new File(['…'], 'a.png', { type: 'image/png' });
    await uploadFile(picture);
    expect(vi.mocked(api.cms.media.upload).mock.calls).toEqual([
      [film, { name: 'cups.mp4' }],
      [picture, { name: 'a.png' }],
    ]);
  });
});
