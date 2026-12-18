import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import { createInteractiveImage, runMediaHandler } from '../../shared/mcpMediaService.js';

Deno.serve((req) => runMediaHandler(req, createClientFromRequest, createInteractiveImage, Deno.env.get('BASE44_APP_ID')));
