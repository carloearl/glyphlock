import { McpQrError, fetchTrustedArtwork } from './mcpQrPolicy.js';

// The governed writer calls this on its own freshly loaded record. Checking
// only in the calling tool would leave a time-of-check/time-of-use gap.
export async function fetchMcpFinalizationArtwork(fileUrl, expectedFileUrl, appId, fetchImpl = fetch) {
  if (typeof expectedFileUrl !== 'string' || fileUrl !== expectedFileUrl) {
    throw new McpQrError(409, 'IMAGE_CHANGED', 'The artwork changed while publishing. Reload the image before trying again.');
  }
  return fetchTrustedArtwork(fileUrl, appId, 8 * 1024 * 1024, fetchImpl);
}
