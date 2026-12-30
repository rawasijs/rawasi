import { useQuery } from '@tanstack/react-query';
import type { ProgramsKind } from './kinds';

/** What a program is given to connect, and what this person may allow one. */
export const useConnectInfo = (kind: ProgramsKind) =>
  useQuery({ queryKey: [...kind.queryKey, 'info'], queryFn: kind.api.info, staleTime: 60_000 });
