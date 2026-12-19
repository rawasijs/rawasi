CSV and Excel files. Never build CSV by joining strings, and never read a whole file into memory.

- **A module's columns are its sheet** (`<module>.sheet.ts`, `make:module` writes it): the export,
  the template and the import follow it. A field added to a module gets its line there; its Arabic
  label is the file's header.
- **Out:** `sheetChunks({ format, name, fields, rows, locale })` over an async generator of rows,
  sent as a stream. Amounts go out in riyals, instants in Riyadh's time, a fixed list by its labels;
  text that looks like a formula cannot run.
- **In:** `readSheet(path, { maxRows })` gives batches with each row's `line` as Excel shows it;
  `matchColumns` finds the columns by name, `readCell(field, cell)` reads one (Arabic digits,
  `15/01/2026`, «نعم», riyals to halalas) or says what is wrong (`CellProblemCode`,
  `cellProblemText`). A bad cell is reported with its line; a bad file is a `SheetFileError`.
- Many rows are checked and saved in batches in a background job, never in the request, with one
  query a batch to find what they point at.
- `toCsv`, `parseCsv`, `validateRows` and `writeXlsx` are for small lists held in memory.
