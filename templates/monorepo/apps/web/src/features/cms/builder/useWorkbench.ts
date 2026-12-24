import { useState } from 'react';
import { useEscape } from '@/lib/useEscape';

/** On a phone, the tools or the page: one at a time. */
export const VIEWS = ['edit', 'preview'] as const;

/** How a workbench is looked at: the tools beside the page, or the page by itself. */
export function useWorkbench(
  /** What Escape does while the tools are in sight. */
  onEscape?: () => void,
) {
  const [view, setView] = useState<(typeof VIEWS)[number]>('edit');
  const [full, setFull] = useState(false);
  const close = () => (full ? setFull(false) : onEscape?.());
  useEscape(close);
  return {
    view,
    setView,
    /** The page takes the whole window, its tools put away. */
    full,
    setFull,
    /** The page is by itself: the whole window for it, or a phone's «المعاينة». */
    alone: full || view === 'preview',
    showTools: () => {
      setView('edit');
      setFull(false);
    },
    /** Escape, pressed on the page in the frame. */
    close,
  };
}
export type WorkbenchState = ReturnType<typeof useWorkbench>;
