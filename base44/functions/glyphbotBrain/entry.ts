import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import { createBrainHandler } from '../../shared/glyphbotBrainHandler.js';

Deno.serve(createBrainHandler({ createClientFromRequest }));
