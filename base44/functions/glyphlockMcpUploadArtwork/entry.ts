import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import { PNG } from 'npm:pngjs@5.0.0';
import { uploadArtwork, runMediaHandler } from '../../shared/mcpMediaService.js';

Deno.serve((req) => runMediaHandler(req, createClientFromRequest, uploadArtwork, Deno.env.get('BASE44_APP_ID'), { PNG }));
