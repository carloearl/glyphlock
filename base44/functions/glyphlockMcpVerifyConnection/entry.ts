import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import { createConnectionHandler } from '../../shared/mcpConnectionService.js';

Deno.serve(createConnectionHandler({ createClientFromRequest, verify: true }));
