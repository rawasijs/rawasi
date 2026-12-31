import type React from 'react';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { api } from '@/services/api';
import { useApprovalsStore } from '@/store';
import { useApprovalData, useApprovalsData, useNewApprovalData } from './useApprovalsData';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useFocusEffect: (run: () => void) => {
    const { useEffect } = jest.requireActual<typeof React>('react');
    useEffect(run, [run]);
  },
}));
jest.mock('./useSession', () => ({ useCan: () => ({ can: () => true }) }));
const mockToast = jest.fn();
jest.mock('@/components/common', () => ({ useToast: () => mockToast }));
jest.mock('@/services/api', () => ({
  api: {
    approvals: {
      ...{ list: jest.fn(), get: jest.fn(), decide: jest.fn(), create: jest.fn() },
      types: { list: jest.fn() },
    },
  },
}));

const approvals = jest.mocked(api.approvals);
const request = { id: 'r1', title: 'طابعة', status: 'pending', canDecide: true, steps: [] };
beforeEach(() => {
  jest.clearAllMocks();
});

describe('approvals on the phone', () => {
  it('opens on what waits for me, then what I asked for', async () => {
    approvals.list.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    const { result } = await renderHook(() => useApprovalsData());
    await waitFor(() =>
      expect(approvals.list).toHaveBeenLastCalledWith({ scope: 'waiting', page: 1, limit: 20 }),
    );
    await act(() => result.current.show('mine'));
    await waitFor(() =>
      expect(approvals.list).toHaveBeenLastCalledWith({ scope: 'mine', page: 1, limit: 20 }),
    );
  });

  it('refuses only with a reason, and shows what the API answers', async () => {
    approvals.get.mockResolvedValue(request as never);
    approvals.decide.mockResolvedValue({ ...request, status: 'rejected' } as never);
    const { result } = await renderHook(() => useApprovalData('r1'));
    await waitFor(() => expect(result.current.request).toBeTruthy());
    await act(() => result.current.decide('reject'));
    expect(approvals.decide).not.toHaveBeenCalled();
    expect(result.current.commentError).toBeTruthy();
    await act(() => result.current.setComment(' غالية '));
    await act(() => result.current.decide('reject'));
    expect(approvals.decide).toHaveBeenCalledWith('r1', { decision: 'reject', comment: 'غالية' });
    expect(result.current.request?.status).toBe('rejected');
    expect(useApprovalsStore.getState().stale).toBe(true);
  });

  it('asks for the amount where the kind does, then opens what was asked', async () => {
    approvals.types.list.mockResolvedValue({
      data: [{ id: 't1', name: 'طلب شراء', asksAmount: true }],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    } as never);
    approvals.create.mockResolvedValue(request as never);
    const { result } = await renderHook(() => useNewApprovalData());
    await waitFor(() => expect(result.current.types).toHaveLength(1));
    await act(() => {
      result.current.set('typeId', 't1');
      result.current.set('title', 'طابعة');
    });
    await act(() => result.current.send());
    expect(approvals.create).not.toHaveBeenCalled();
    expect(result.current.errorOf('amount')).toBeTruthy();
    await act(() => result.current.set('amount', '900'));
    await act(() => result.current.send());
    expect(approvals.create).toHaveBeenCalledWith({
      ...{ typeId: 't1', title: 'طابعة', details: null, amount: 90_000 },
    });
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/approvals/[id]',
      params: { id: 'r1' },
    });
  });
});
