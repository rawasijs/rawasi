import { describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { api } from '@/services/api';
import { useAssistantData } from './useAssistantData';

jest.mock('@/services/api', () => ({
  api: {
    assistant: {
      status: jest.fn(() => Promise.resolve({ enabled: true, model: 'm', used: 0, limit: null })),
      ask: jest.fn(),
      confirm: jest.fn(),
      dismiss: jest.fn(() => Promise.resolve()),
    },
  },
}));

const proposal = {
  id: 'p1',
  tool: 'deleteTeam',
  title: 'حذف فريق المبيعات',
  method: 'DELETE',
  path: '/teams/t1',
  input: {},
};

describe('useAssistantData', () => {
  it('asks, keeps the conversation, and runs the proposal only on Yes', async () => {
    jest
      .mocked(api.assistant.ask)
      .mockResolvedValue({ conversationId: 'c1', text: 'أحذفه؟', proposal, refused: false });
    jest.mocked(api.assistant.confirm).mockResolvedValue({ ok: true, status: 204 });
    const { result } = await renderHook(() => useAssistantData());
    await waitFor(() => expect(result.current.status?.enabled).toBe(true));
    await act(() => result.current.ask('احذف فريق المبيعات'));
    expect(result.current.messages.map((m) => m.role)).toEqual(['user', 'assistant']);
    expect(result.current.proposal?.id).toBe('p1');
    await act(() => result.current.ask('ثم ماذا؟'));
    expect(api.assistant.ask).toHaveBeenLastCalledWith('ثم ماذا؟', 'c1');
    await act(() => result.current.decide(true));
    expect(api.assistant.confirm).toHaveBeenCalledWith('c1', 'p1');
    expect(result.current.proposal).toBeNull();
    expect(result.current.notice).toBe('تم التنفيذ.');
  });

  it('sets the proposal aside on No', async () => {
    jest
      .mocked(api.assistant.ask)
      .mockResolvedValue({ conversationId: 'c2', text: 'أحذفه؟', proposal, refused: false });
    const { result } = await renderHook(() => useAssistantData());
    await act(() => result.current.ask('احذف'));
    await act(() => result.current.decide(false));
    expect(api.assistant.dismiss).toHaveBeenCalledWith('c2');
    expect(result.current.notice).toBe('لم يُنفَّذ شيء.');
  });
});
