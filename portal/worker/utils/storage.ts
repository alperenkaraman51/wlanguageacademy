import { EnvBindings } from '../types';
import { base64ToUint8, uint8ToBase64 } from './crypto';

export async function saveDocumentBinary(
  env: EnvBindings,
  storageKey: string,
  bytes: Uint8Array,
  mimeType: string
): Promise<'R2' | 'D1'> {
  if (env.DOCS_BUCKET) {
    await env.DOCS_BUCKET.put(storageKey, bytes, {
      httpMetadata: { contentType: mimeType }
    });
    return 'R2';
  }
  const b64 = uint8ToBase64(bytes);
  await env.DB.prepare(
    `INSERT INTO document_blobs (storage_key, data_base64) VALUES (?, ?)
     ON CONFLICT(storage_key) DO UPDATE SET data_base64 = excluded.data_base64`
  )
    .bind(storageKey, b64)
    .run();
  return 'D1';
}

export async function readDocumentBinary(
  env: EnvBindings,
  backend: 'R2' | 'D1',
  storageKey: string
): Promise<Uint8Array | null> {
  if (backend === 'R2' && env.DOCS_BUCKET) {
    const obj = await env.DOCS_BUCKET.get(storageKey);
    if (!obj) return null;
    return new Uint8Array(await obj.arrayBuffer());
  }
  const row = await env.DB.prepare('SELECT data_base64 FROM document_blobs WHERE storage_key = ?')
    .bind(storageKey)
    .first<{ data_base64: string }>();
  if (!row) return null;
  return base64ToUint8(row.data_base64);
}
