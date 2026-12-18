import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import { createInteractiveShareHandler } from '../../shared/mcpShareResolver.js';

Deno.serve(createInteractiveShareHandler({
  createClientFromRequest,
  getAppId: () => Deno.env.get('BASE44_APP_ID'),
}));
