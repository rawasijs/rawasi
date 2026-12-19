import { Readable } from 'node:stream';
import { applyDecorators, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiProduces } from '@nestjs/swagger';
import { contentDisposition } from '@rawasi/server';
import type { Locale } from '@rawasi/shared';
import { SHEET_FILES, sheetChunks, type SheetField, type SheetFormat } from '@rawasi/spreadsheets';
import { sheetTitle, type Sheet } from './sheet';

/** Downloads a person may start in a minute: each reads a whole list. */
export const EXPORT_RATE_LIMIT = { default: { limit: 10, ttl: 60_000 } };
/** Files a person may upload in a minute: fixing one and sending it again takes a few. */
export const UPLOAD_RATE_LIMIT = { default: { limit: 30, ttl: 60_000 } };

/** Documents a route that answers with a CSV or Excel file. */
export const ApiSheetFile = () =>
  applyDecorators(
    ApiProduces(SHEET_FILES.xlsx.mime, SHEET_FILES.csv.mime),
    ApiOkResponse({ schema: { type: 'string', format: 'binary' } }),
  );

/** A file sent as it is written: nothing of it is kept, and it stops when the download does. */
export function fileResponse(
  chunks: AsyncIterable<string | Uint8Array>,
  name: string,
  format: SheetFormat,
): StreamableFile {
  const { extension, mime } = SHEET_FILES[format];
  return new StreamableFile(Readable.from(chunks, { objectMode: false }), {
    type: mime,
    disposition: contentDisposition(`${name}.${extension}`, 'attachment'),
  });
}

/** When each record was added: the last column of every export (an import leaves it out). */
const ADDED: SheetField = {
  name: 'createdAt',
  kind: 'datetime',
  label: { ar: 'تاريخ الإضافة', en: 'Added' },
};

/** A module's records as a CSV or Excel file, in the person's language, that imports back as it is. */
export function sheetFile(
  sheet: Sheet,
  rows: AsyncIterable<Readonly<Record<string, unknown>>>,
  { format, locale }: { format: SheetFormat; locale: Locale },
): StreamableFile {
  const name = sheetTitle(sheet, locale);
  return fileResponse(
    sheetChunks({ format, name, fields: [...sheet.columns, ADDED], rows, locale }),
    name,
    format,
  );
}
