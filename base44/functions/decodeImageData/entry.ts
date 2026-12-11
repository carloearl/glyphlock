import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import { StegoError, readForm, readImage, decodeMessage, resultMetadata } from './stego.js';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'POST' } });
  }
  try {
    const base44 = createClientFromRequest(req);
    let user;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { imageFile, password } = await readForm(req, false);
    const image = await readImage(imageFile, false);
    const decoded = await decodeMessage(image, password);
    return Response.json({
      success: true,
      decoded_message: decoded.message,
      decryption: decoded.encrypted ? 'AES-256-GCM' : 'none',
      method: 'PNG RGB LSB extraction',
      bits_extracted: decoded.bits,
      ...resultMetadata(decoded.encrypted),
    });
  } catch (error) {
    if (error instanceof StegoError) {
      return Response.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return Response.json({ error: 'Image decoding failed', code: 'DECODE_FAILED' }, { status: 500 });
  }
});
