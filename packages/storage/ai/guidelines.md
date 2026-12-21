Files people upload.

- Behind `StorageDriver`: `LocalDiskDriver` (development, one server with a volume), S3 from
  `@rawasi/storage/s3` (AWS, R2, MinIO), `MemoryStorageDriver` (tests only).
- Take uploads only through `storeUpload(driver, { body, allowedTypes, maxBytes, keyPrefix, now })`:
  the type is read from the bytes (`DOCUMENT_TYPES`, `IMAGE_TYPES` from `@rawasi/server`), never
  from the name or the browser; it throws `UploadRejectedError` (`FILE_TOO_LARGE`,
  `FILE_TYPE_NOT_ALLOWED`).
- Keep the key in a row; when the row cannot be written, delete the file: nothing stays in storage
  the app does not know.
- A film is sought by the browser: answer its `Range` with `driver.getRange(key, start, end)` (both
  ends included; optional on a driver of your own), never the whole file.
- Serve with `contentDisposition(name, 'attachment')` and a sandboxing CSP: an upload is never run
  as a page.
