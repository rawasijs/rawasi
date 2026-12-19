import type { StreamableFile } from '@nestjs/common';
import type { Locale, Paginated } from '@rawasi/shared';
import type {
  CheckSheetImportDto,
  SheetImportDetailDto,
  SheetImportDto,
  SheetImportsQueryDto,
} from '../dto/spreadsheets.dto';
import type { ImportOwner } from './spreadsheets.repository.interface';

export const SPREADSHEETS_SERVICE = Symbol('SPREADSHEETS_SERVICE');

/** A file as multer leaves it on disk (`FileInterceptor`). */
export interface UploadedSheet {
  path: string;
  originalname: string;
  size: number;
}

/** Who is importing, in which language, and the keys they hold. */
export interface SheetCaller extends ImportOwner {
  locale: Locale;
  can: (key: string) => boolean;
}

/** Every import is its person's own, in a module they may add to (`<resource>:create`). */
export interface ISpreadsheetsService {
  /** An empty workbook with the module's columns, to fill in. */
  template(caller: SheetCaller, resource: string): StreamableFile;
  /** Takes the file in and matches its columns by name. The upload is deleted either way. */
  start(
    caller: SheetCaller,
    resource: string,
    file: UploadedSheet | undefined,
  ): Promise<SheetImportDetailDto>;
  list(caller: SheetCaller, q: SheetImportsQueryDto): Promise<Paginated<SheetImportDto>>;
  get(caller: SheetCaller, id: string): Promise<SheetImportDetailDto>;
  /** Checks every row in the background, its columns matched so. */
  check(caller: SheetCaller, id: string, dto: CheckSheetImportDto): Promise<SheetImportDetailDto>;
  /** Saves the rows without problems in the background: all of them or none. */
  confirm(caller: SheetCaller, id: string): Promise<SheetImportDetailDto>;
  /** The refused rows as they were, each with its line and what is wrong: to fix and send again. */
  problems(caller: SheetCaller, id: string): Promise<StreamableFile>;
  discard(caller: SheetCaller, id: string): Promise<void>;
}
