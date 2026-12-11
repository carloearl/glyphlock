import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_BASE64_CHARS = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
const MAX_REQUEST_BYTES = MAX_BASE64_CHARS + 4096;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;

type ImageHashLogRecord = {
  id: string;
  imageId?: string;
  hash?: unknown;
  imageFileHash?: unknown;
  hotspotsSnapshot?: unknown;
  created_date?: string;
};
type ImageRecord = { name?: string; fileUrl?: string };
type ImageEntityReaders = {
  ImageHashLog: { filter(query: { id: string }): Promise<ImageHashLogRecord[]> };
  InteractiveImage: { filter(query: { id: string }): Promise<ImageRecord[]> };
};

function requestError(message: string, status = 400) {
  return Object.assign(new Error(message), { status });
}

// Bound the request before JSON parsing, including requests without Content-Length.
async function readJsonBody(req: Request): Promise<Record<string, unknown>> {
  const contentType = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    throw requestError('Content-Type must be application/json', 415);
  }
  const declaredLength = req.headers.get('content-length');
  if (declaredLength && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > MAX_REQUEST_BYTES)) {
    throw requestError('Verification request is too large', 413);
  }
  if (!req.body) throw requestError('JSON request body is required');
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_REQUEST_BYTES) {
        await reader.cancel().catch(() => {});
        throw requestError('Verification request is too large', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw requestError('A valid JSON object is required');
  }
}

function decodeSubmittedFile(encoded: unknown) {
  if (typeof encoded !== 'string' || encoded.length === 0) {
    throw requestError('imageBase64 must contain a non-empty file');
  }
  if (encoded.length > MAX_BASE64_CHARS) {
    throw requestError('The selected file exceeds the 10 MB limit', 413);
  }
  if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw requestError('imageBase64 must be canonical base64');
  }
  let binary;
  try {
    binary = atob(encoded);
    if (btoa(binary) !== encoded) throw new Error();
  } catch {
    throw requestError('imageBase64 must be canonical base64');
  }
  if (binary.length === 0) throw requestError('The selected file is empty');
  if (binary.length > MAX_IMAGE_BYTES) {
    throw requestError('The selected file exceeds the 10 MB limit', 413);
  }
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function parseSnapshot(value: unknown): unknown[] | null {
  try {
    const snapshot = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(snapshot) ? snapshot : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (req.method !== 'GET' && req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'GET, POST' } });
    }

    const body: Record<string, unknown> = req.method === 'POST' ? await readJsonBody(req) : {};
    const queryId = new URL(req.url).searchParams.get('logId');
    if (body.logId !== undefined && typeof body.logId !== 'string') {
      throw requestError('logId must be a string');
    }
    const bodyId = typeof body.logId === 'string' ? body.logId.trim() : undefined;
    if (queryId && bodyId && queryId.trim() !== bodyId) {
      throw requestError('Query and body logId must match');
    }
    const logId = (bodyId || queryId || '').trim();
    if (!logId || logId.length > 200) throw requestError('A valid logId is required');

    // Keep reads on the requesting user's SDK client; never bypass entity RLS.
    const entities = base44.entities as unknown as ImageEntityReaders;
    const logs = await entities.ImageHashLog.filter({ id: logId });
    if (logs.length === 0) return Response.json({ error: 'Log not found' }, { status: 404 });
    const log = logs[0];
    const images = typeof log.imageId === 'string' && log.imageId.length > 0
      ? await entities.InteractiveImage.filter({ id: log.imageId }) : [];
    const image = images[0] || null;
    const snapshot = parseSnapshot(log.hotspotsSnapshot);

    const expectedHash = typeof log.imageFileHash === 'string' && HASH_PATTERN.test(log.imageFileHash)
      ? log.imageFileHash.toLowerCase()
      : null;
    const verification = {
      status: 'unverifiable',
      verified: false,
      scope: 'submitted_file_bytes',
      algorithm: 'SHA-256',
      reason: 'NO_FILE_SUBMITTED',
      expectedHash,
      actualHash: null as string | null,
      fileSize: null as number | null,
    };

    if (body.imageBase64 !== undefined) {
      const bytes = decodeSubmittedFile(body.imageBase64);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const actualHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
      verification.actualHash = actualHash;
      verification.fileSize = bytes.byteLength;
      if (!expectedHash) {
        verification.reason = 'STORED_FILE_HASH_UNAVAILABLE';
      } else {
        verification.verified = actualHash === expectedHash;
        verification.status = verification.verified ? 'match' : 'mismatch';
        verification.reason = verification.verified ? 'FILE_BYTES_MATCH' : 'FILE_BYTES_DIFFER';
      }
    }

    return Response.json({
      success: true,
      verification,
      log: {
        id: log.id,
        imageId: log.imageId,
        hash: typeof log.hash === 'string' ? log.hash : null,
        imageFileHash: typeof log.imageFileHash === 'string' ? log.imageFileHash : null,
        hotspotsSnapshot: snapshot || [],
        snapshotAvailable: snapshot !== null,
        createdAt: log.created_date,
        imageName: image?.name,
        imageUrl: image?.fileUrl,
      },
    });
  } catch (error) {
    const status = error instanceof Error && 'status' in error && typeof error.status === 'number'
      && Number.isInteger(error.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
    const message = error instanceof Error ? error.message : 'Invalid request';
    return Response.json({ error: status < 500 ? message : 'Unable to read or verify the image record' }, { status });
  }
});
