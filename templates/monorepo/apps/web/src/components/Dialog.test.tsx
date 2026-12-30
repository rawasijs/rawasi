import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';

/** A dialog that opens another from its own content, as a form does to pick a link. */
function show() {
  const closeOuter = vi.fn();
  const closeInner = vi.fn();
  render(
    <Dialog open title="Outer" onClose={closeOuter}>
      <Dialog open title="Inner" onClose={closeInner}>
        <p>Pick one</p>
      </Dialog>
    </Dialog>,
  );
  return { closeOuter, closeInner };
}

describe('Dialog', () => {
  it('closes only itself when it was opened from inside another', () => {
    const { closeOuter, closeInner } = show();
    fireEvent(screen.getByRole('dialog', { name: 'Inner' }), new Event('close'));
    expect(closeInner).toHaveBeenCalledOnce();
    expect(closeOuter).not.toHaveBeenCalled();
  });

  it('says when it is closed itself', () => {
    const { closeOuter, closeInner } = show();
    fireEvent(screen.getByRole('dialog', { name: 'Outer' }), new Event('close'));
    expect(closeOuter).toHaveBeenCalledOnce();
    expect(closeInner).not.toHaveBeenCalled();
  });
});
