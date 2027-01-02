// GlyphBot's study sessions and the owner's controls. The logic and its tests are in base44/shared.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import { createLearnHandler } from '../../shared/glyphbotLearnHandler.js';

Deno.serve(createLearnHandler({ createClientFromRequest }));
