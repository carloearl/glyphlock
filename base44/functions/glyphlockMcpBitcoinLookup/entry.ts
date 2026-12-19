import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import { workspaceHandler } from '../../shared/mcpWorkspace.js';

Deno.serve(workspaceHandler(createClientFromRequest, 'bitcoinLookup'));
