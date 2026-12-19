import { tmpdir } from 'node:os';
import { Global, Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { ENV, type Env } from '../../config/env';
import { SPREADSHEETS_REPOSITORY } from './interfaces/spreadsheets.repository.interface';
import { SPREADSHEETS_SERVICE } from './interfaces/spreadsheets.service.interface';
import { CheckSheetImportHandler } from './jobs/check-sheet-import.handler';
import { PruneSheetImportsHandler } from './jobs/prune-sheet-imports.handler';
import { SaveSheetImportHandler } from './jobs/save-sheet-import.handler';
import { SheetRegistry } from './sheet';
import { SpreadsheetsController } from './spreadsheets.controller';
import { SpreadsheetsRepository } from './spreadsheets.repository';
import { SpreadsheetsService } from './spreadsheets.service';

/**
 * Lists in and out as CSV and Excel files. Global: a module takes files by putting its sheet in
 * its providers (`sheetProvider(INVOICES_SHEET)`; `pnpm rawasi make:module` does).
 */
@Global()
@Module({
  imports: [
    // Uploads go to disk, never to memory; one bigger than IMPORT_MAX_MB is a 413.
    MulterModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        dest: tmpdir(),
        limits: { fileSize: env.IMPORT_MAX_MB * 1024 * 1024, files: 1, fields: 10 },
      }),
    }),
  ],
  controllers: [SpreadsheetsController],
  providers: [
    SheetRegistry,
    { provide: SPREADSHEETS_REPOSITORY, useClass: SpreadsheetsRepository },
    { provide: SPREADSHEETS_SERVICE, useClass: SpreadsheetsService },
    CheckSheetImportHandler,
    SaveSheetImportHandler,
    PruneSheetImportsHandler,
  ],
  exports: [SheetRegistry],
})
export class SpreadsheetsModule {}
