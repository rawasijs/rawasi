import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePeriod } from './usePeriod';

const open = (search = '') =>
  renderHook(() => ({ period: usePeriod(), search: useLocation().search }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={[`/${search}`]}>{children}</MemoryRouter>
    ),
  }).result;

describe('the days a report covers', () => {
  // Past midnight in Riyadh, still the day before in Greenwich.
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-15T21:30:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  it('are the last 30 until another is chosen, today in Riyadh with them', () => {
    expect(open().current.period).toMatchObject({ from: '2026-11-17', to: '2026-12-16', days: 30 });
    expect(open('?days=7').current.period).toMatchObject({ from: '2026-12-10', days: 7 });
  });

  it('are the usual ones for an address that says nothing they can be', () => {
    for (const search of [
      '?days=12',
      '?from=2026-12-10&to=2026-12-01',
      '?from=yesterday&to=2026-12-01',
      '?from=2024-01-01&to=2026-12-01',
    ])
      expect(open(search).current.period.days).toBe(30);
  });

  it('stay in the address, and begin its lists again', () => {
    const at = open('?channel=x&page=3');
    act(() => at.current.period.pick(90));
    expect(at.current.search).toBe('?channel=x&days=90');
    act(() => at.current.period.setRange({ to: '2026-12-01' }));
    expect(at.current.search).toBe('?channel=x&from=2026-09-18&to=2026-12-01');
    expect(at.current.period.days).toBeNull();
    // The usual ones need no saying.
    act(() => at.current.period.pick(30));
    expect(at.current.search).toBe('?channel=x');
  });

  it('bring their other end along when one is moved past it, or a year from it', () => {
    const at = open('?from=2026-03-01&to=2026-03-10');
    act(() => at.current.period.setRange({ from: '2026-03-20' }));
    expect(at.current.period).toMatchObject({ from: '2026-03-20', to: '2026-03-20' });
    act(() => at.current.period.setRange({ to: '2026-02-01' }));
    expect(at.current.period).toMatchObject({ from: '2026-02-01', to: '2026-02-01' });
    act(() => at.current.period.setRange({ from: '2024-01-01' }));
    expect(at.current.period).toMatchObject({ from: '2024-01-01', to: '2024-12-31' });
    // An emptied field is a day still being typed.
    act(() => at.current.period.setRange({ from: '' }));
    expect(at.current.period.from).toBe('2024-01-01');
  });
});
