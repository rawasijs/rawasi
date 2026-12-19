import { defineJob } from '@rawasi/nest-jobs';

/** Checks every row of an import, its columns matched. Two at once, so a big file holds up no one. */
export const CHECK_SHEET_IMPORT = defineJob<{ importId: string }>('check-sheet-import', {
  concurrency: 2,
});

/** Saves an import's checked rows, all at once. */
export const SAVE_SHEET_IMPORT = defineJob<{ importId: string }>('save-sheet-import', {
  concurrency: 2,
});
