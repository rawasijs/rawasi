import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderScreen } from '@/test/render';
import { useToast } from './useToast';

const undo = vi.fn();

function Finish() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast('حُفظ.')}>احفظ</button>
      <button onClick={() => toast('تمت.', undo)}>أنهِ</button>
    </>
  );
}

describe('a toast', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    undo.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const wait = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  const press = (name: string) =>
    userEvent
      .setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
      .click(screen.getByRole('button', { name }));

  it('goes away by itself, with nothing to take back', async () => {
    renderScreen(<Finish />);
    await press('احفظ');
    expect(screen.getByText('حُفظ.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تراجع' })).not.toBeInTheDocument();
    wait(4000);
    expect(screen.queryByText('حُفظ.')).not.toBeInTheDocument();
  });

  it('offers to take back what one press did, for long enough to be read', async () => {
    renderScreen(<Finish />);
    await press('أنهِ');
    wait(6000);
    await press('تراجع');
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('تمت.')).not.toBeInTheDocument();
  });
});
