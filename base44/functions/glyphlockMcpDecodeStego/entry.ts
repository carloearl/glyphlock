import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import pngjs from 'npm:pngjs@5.0.0';
import { createMcpQrHandler } from '../../shared/mcpQrRuntime.js';

Deno.serve(createMcpQrHandler({
  operation: 'decode', createClientFromRequest,
  getAppId: () => Deno.env.get('BASE44_APP_ID'),
  PNG: pngjs.PNG,
}));
