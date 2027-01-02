// GlyphBot's brain on GlyphLock's own AI keys. The logic and its tests are in base44/shared.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import { waitUntil } from 'base44:runtime';
import { createBrainHandler } from '../../shared/glyphbotBrainHandler.js';

Deno.serve(createBrainHandler({ createClientFromRequest, waitUntil }));
