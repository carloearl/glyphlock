import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import QRCode from 'npm:qrcode@1.5.4';
import pngjs from 'npm:pngjs@5.0.0';
import jsQR from 'npm:jsqr@1.4.0';
import { createMcpQrHandler } from '../../shared/mcpQrRuntime.js';

Deno.serve(createMcpQrHandler({
  operation: 'generate', createClientFromRequest,
  getAppId: () => Deno.env.get('BASE44_APP_ID'),
  QRCode, PNG: pngjs.PNG, jsQR,
}));
