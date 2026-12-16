/// <reference path="./buildGlobals.d.ts" />
// Production embeds separate build and content fingerprints. Base44's editor
// starts its own Vite config and can reload these modules without rebuilding.
export const BUILD_ID = typeof __ECLIPSE_BUILD__ === 'string' ? __ECLIPSE_BUILD__ : 'editor-preview';
export const CONTENT_ID = typeof __ECLIPSE_CONTENT__ === 'string' ? __ECLIPSE_CONTENT__ : 'titan-drop-1';
