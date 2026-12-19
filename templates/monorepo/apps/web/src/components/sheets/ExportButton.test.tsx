import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpError } from '@rawasi/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveFile } from '@/lib/save-file';
import { renderScreen } from '@/test/render';
import { ExportButton } from './ExportButton';

vi.mock('@/lib/save-file', () => ({ saveFile: vi.fn() }));

describe('ExportButton', () => {
  const download = vi.fn();
  const open = async () => {
    renderScreen(<ExportButton name="الفواتير" download={download} />, {
      permissions: ['spreadsheets:export'],
    });
    await userEvent.click(screen.getByRole('button', { name: 'تصدير' }));
  };
  beforeEach(() => vi.clearAllMocks());

  it('asks which kind of file, and saves it under the list’s name', async () => {
    const blob = new Blob(['x']);
    download.mockResolvedValue(blob);
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'ملف CSV' }));
    expect(download).toHaveBeenCalledWith('csv');
    await waitFor(() => expect(saveFile).toHaveBeenCalledWith(blob, 'الفواتير.csv'));
  });

  it('says what went wrong', async () => {
    download.mockRejectedValue(new HttpError({ status: 429, code: 'RATE_LIMITED', message: 'x' }));
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'ملف Excel' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('محاولات كثيرة');
    expect(saveFile).not.toHaveBeenCalled();
  });

  it('shows only to someone who may export', () => {
    renderScreen(<ExportButton name="الفواتير" download={download} />, { permissions: [] });
    expect(screen.queryByRole('button', { name: 'تصدير' })).toBeNull();
  });
});
