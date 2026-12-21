import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useHistory } from './history';

describe('useHistory', () => {
  it('goes back and forth, typing in one field being one step', () => {
    const { result } = renderHook(() => useHistory(() => 'a'));
    act(() => result.current.change(() => 'ab', 'title'));
    act(() => result.current.change(() => 'abc', 'title'));
    act(() => result.current.change(() => 'x'));
    act(() => result.current.undo());
    expect(result.current.value).toBe('abc');
    act(() => result.current.undo());
    expect(result.current.value).toBe('a');
    expect(result.current.canUndo).toBe(false);
    act(() => result.current.redo());
    expect(result.current.value).toBe('abc');
  });

  it('forgets the way forward after a new change, and everything on a reset', () => {
    const { result } = renderHook(() => useHistory(() => 1));
    act(() => result.current.change((n) => n + 1));
    act(() => result.current.undo());
    act(() => result.current.change(() => 9));
    expect(result.current.canRedo).toBe(false);
    act(() => result.current.reset(5));
    expect([result.current.value, result.current.canUndo]).toEqual([5, false]);
  });
});
