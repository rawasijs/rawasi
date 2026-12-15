import { create } from 'zustand';

export interface HomeState {
  /** How many people and roles there are (null: not loaded, or not allowed to see). */
  people: number | null;
  roles: number | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  stale: boolean;
  setStatus: (status: HomeState['status']) => void;
  setCounts: (counts: { people: number | null; roles: number | null }) => void;
  setError: (error: string) => void;
  markStale: () => void;
}

/** The home tab's figures. */
export const useHomeStore = create<HomeState>()((set) => ({
  people: null,
  roles: null,
  status: 'idle',
  error: null,
  stale: false,
  setStatus: (status) => set({ status }),
  setCounts: (counts) => set({ ...counts, status: 'ready', error: null, stale: false }),
  setError: (error) => set({ status: 'error', error }),
  markStale: () => set({ stale: true }),
}));
