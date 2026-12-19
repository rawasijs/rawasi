import { defineJob } from '@rawasi/nest-jobs';

/** Every night: imports left halfway for two days, and refused rows after a week, removed. */
export const PRUNE_SHEET_IMPORTS = defineJob<Record<string, never>>('prune-sheet-imports');
