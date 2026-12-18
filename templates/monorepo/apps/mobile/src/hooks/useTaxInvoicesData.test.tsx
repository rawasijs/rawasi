import type React from 'react';
import { describe, expect, it, jest } from '@jest/globals';
import { Alert, type AlertButton } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { api } from '@/services/api';
import { shareFile } from '@/services/share-file';
import { useTaxInvoiceData, useTaxInvoicesData } from './useTaxInvoicesData';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useFocusEffect: (run: () => void) => {
    const { useEffect } = jest.requireActual<typeof React>('react');
    useEffect(run, [run]);
  },
}));
jest.mock('./useSession', () => ({
  useCan: () => ({ can: (key: string) => key === 'invoicing-invoices:issue' }),
}));
jest.mock('@/services/api', () => ({
  api: {
    invoicing: {
      list: jest.fn(),
      get: jest.fn(),
      issue: jest.fn(),
      pdf: jest.fn(),
      send: jest.fn(),
    },
  },
}));
jest.mock('@/services/share-file', () => ({ shareFile: jest.fn(() => Promise.resolve()) }));
const mockToast = jest.fn();
jest.mock('@/components/common', () => ({ useToast: () => mockToast }));

const draft = { id: 'i1', status: 'draft', number: null, lines: [] };

describe('useTaxInvoicesData', () => {
  it('asks for the drafts only', async () => {
    jest
      .mocked(api.invoicing.list)
      .mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
    const { result } = await renderHook(() => useTaxInvoicesData());
    await act(() => result.current.showStatus('draft'));
    await waitFor(() =>
      expect(api.invoicing.list).toHaveBeenLastCalledWith({ page: 1, limit: 20, status: 'draft' }),
    );
  });
});

describe('useTaxInvoiceData', () => {
  it('issues a draft once the person says so', async () => {
    jest.mocked(api.invoicing.get).mockResolvedValue(draft as never);
    jest
      .mocked(api.invoicing.issue)
      .mockResolvedValue({ ...draft, status: 'issued', number: 'INV-2026-000001' } as never);
    // The phone's alert, answered with its last button (issue).
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _text, buttons?: AlertButton[]) => {
      void buttons?.at(-1)?.onPress?.();
    });
    const { result } = await renderHook(() => useTaxInvoiceData('i1'));
    await waitFor(() => expect(result.current.mayIssue).toBe(true));
    await act(() => {
      result.current.issue();
    });
    await waitFor(() => expect(result.current.invoice?.status).toBe('issued'));
    expect(api.invoicing.issue).toHaveBeenCalledWith('i1');
    expect(result.current.mayIssue).toBe(false);
  });

  it('shares an issued invoice’s PDF, and emails it to the address given', async () => {
    const issued = { ...draft, status: 'issued', number: 'INV-2026-000001' };
    jest.mocked(api.invoicing.get).mockResolvedValue(issued as never);
    const blob = {} as Blob;
    jest.mocked(api.invoicing.pdf).mockResolvedValue(blob);
    jest.mocked(api.invoicing.send).mockResolvedValue({ email: 'buyer@example.com' });
    const { result } = await renderHook(() => useTaxInvoiceData('i1'));
    await waitFor(() => expect(result.current.mayShare).toBe(true));
    expect(result.current.maySend).toBe(true);
    await act(() => result.current.pdf());
    expect(shareFile).toHaveBeenCalledWith(blob, 'INV-2026-000001.pdf', 'application/pdf');
    let sent = false;
    await act(async () => {
      sent = await result.current.send(' buyer@example.com ');
    });
    expect(sent).toBe(true);
    expect(api.invoicing.send).toHaveBeenCalledWith('i1', 'buyer@example.com');
    expect(mockToast).toHaveBeenCalledWith('ستصل إلى buyer@example.com بعد قليل.');
  });

  it('shows why the PDF did not come', async () => {
    jest.mocked(api.invoicing.get).mockResolvedValue({ ...draft, status: 'issued' } as never);
    jest.mocked(api.invoicing.pdf).mockRejectedValue(new Error('no chromium'));
    const { result } = await renderHook(() => useTaxInvoiceData('i1'));
    await waitFor(() => expect(result.current.mayShare).toBe(true));
    await act(() => result.current.pdf());
    expect(result.current.failure).toBeTruthy();
    expect(result.current.busy).toBeNull();
  });
});
