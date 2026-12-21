# @rawasi/storage

Local/S3 file storage, signed URLs, upload checks.

```bash
pnpm add @rawasi/storage
```

```ts
const driver = new S3StorageDriver({ client: new S3Client({}), bucket, prefix: 'acme' }); // '@rawasi/storage/s3'
const file = await storeUpload(driver, {
  body,
  allowedTypes: IMAGE_TYPES,
  maxBytes: 5_000_000,
  keyPrefix: `children/${id}`,
});
const url = await driver.signedUrl(file.key, { expiresInSeconds: 300, downloadName: 'تقرير.pdf' });
```

`LocalDiskDriver` (with `verifySignedUrl` for the serving route) and `MemoryStorageDriver` for tests.

A browser asks for a film in parts. `getRange` reads one without the rest (both ends included):

```ts
const part = await driver.getRange?.(file.key, 0, 1_048_575); // the first megabyte, or null
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
