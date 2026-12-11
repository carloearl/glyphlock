import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import { StegoError, readForm, readImage, encodeMessage, writeImage, resultMetadata } from './stego.js';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'POST' } });
  }
  try {
    const base44 = createClientFromRequest(req);
    let user;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { imageFile, message, password } = await readForm(req, true);
    const image = await readImage(imageFile, true);
    const envelope = await encodeMessage(image, message, password);
    const png = writeImage(image);
    // All validation, capacity, encryption and output-size checks precede upload.
    const file = new File([png], 'glyphlock-stego-v2.png', { type: 'image/png' });
    // The pinned SDK exposes app integrations dynamically; keep this boundary typed.
    const integrations = base44.integrations as unknown as {
      Core: { UploadFile(input: { file: File }): Promise<{ file_url?: string }> };
    };
    const uploaded = await integrations.Core.UploadFile({ file });
    if (!uploaded?.file_url) throw new Error('Upload returned no URL');

    return Response.json({
      success: true,
      operation_id: `stego_${crypto.randomUUID()}`,
      encoded_image_url: uploaded.file_url,
      message: 'Message encoded in PNG RGB pixels',
      encryption: envelope.encrypted ? 'AES-256-GCM' : 'none',
      bits_used: envelope.bits,
      ...resultMetadata(envelope.encrypted),
    });
  } catch (error) {
    if (error instanceof StegoError) {
      return Response.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return Response.json({ error: 'Image encoding failed', code: 'ENCODE_FAILED' }, { status: 500 });
  }
});
