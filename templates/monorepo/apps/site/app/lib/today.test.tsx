import { cleanup, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MadeOn, useToday } from './today';

const Day = () => <p>{useToday()}</p>;
const page = (
  <MadeOn value="2026-12-24">
    <Day />
  </MadeOn>
);

beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-12-24T22:00:00Z') }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('is the day the page was made on, then the visitor’s own: the page may be yesterday’s copy', () => {
  expect(renderToString(page)).toContain('2026-12-24');
  // One in the morning in Riyadh.
  render(page);
  expect(screen.getByText('2026-12-25')).toBeInTheDocument();
});
