/** The endpoint is supplied by the authenticated service, never guessed in the UI. */
export function validateMcpEndpoint(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const endpoint = value.trim();
  if (/[\u0000-\u0020\u007f\\]/.test(endpoint)) return null;

  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

function statusError(code) {
  const error = new Error('The GlyphLock connection status could not be verified.');
  error.code = code;
  return error;
}

export function normalizeMcpStatus(response) {
  const data = response?.data ?? response;
  if (!data || data.ok !== true) throw statusError('invalid_status');
  if (data.authenticated !== true) throw statusError('auth_required');
  if (data.version !== '1' || data.transport !== 'streamable-http' || data.authentication !== 'oauth') {
    throw statusError('unsupported_status');
  }

  const validEndpoint = validateMcpEndpoint(data.endpoint);
  const configured = data.release_status === 'configured' && data.setup_required === false
    && data.oauth_discovery_verified === true && Boolean(validEndpoint);
  const capabilities = Array.isArray(data.capabilities)
    ? data.capabilities.filter(capability => (
      capability && typeof capability.name === 'string' && capability.name.trim()
      && typeof capability.title === 'string' && capability.title.trim()
      && typeof capability.description === 'string'
    )).map(({ name, title, description }) => ({ name, title, description }))
    : [];
  const uploadBytes = data.limits?.upload_bytes;
  const qrSafetyScore = data.limits?.qr_min_safety_score;

  return {
    endpoint: validEndpoint,
    configured,
    capabilities,
    limits: {
      uploadBytes: Number.isSafeInteger(uploadBytes) && uploadBytes > 0 ? uploadBytes : null,
      qrSafetyScore: Number.isFinite(qrSafetyScore) && qrSafetyScore >= 0 && qrSafetyScore <= 100
        ? qrSafetyScore : null,
    },
  };
}

export function getMcpStatusError(error) {
  const status = error?.response?.status ?? error?.status;
  if (error?.code === 'auth_required' || status === 401) {
    return { code: 'auth_required', message: 'Your GlyphLock session needs a fresh sign-in. Sign in, then check the service again.' };
  }
  if (status === 403) {
    return { code: 'access_denied', message: 'This account cannot access the connection service. Use an account with access or contact the app owner.' };
  }
  if (status === 404) {
    return { code: 'unavailable', message: 'The connection service is not available in this deployment yet. The app owner needs to finish setup.' };
  }
  if (error?.code === 'invalid_status' || error?.code === 'unsupported_status') {
    return { code: 'invalid_status', message: 'The service returned an unsupported status. Its connection settings could not be verified.' };
  }
  return { code: 'unavailable', message: 'The service could not be checked. Check your connection and try again.' };
}

export function createCursorMcpConfig(endpoint) {
  const url = validateMcpEndpoint(endpoint);
  if (!url) return null;
  return JSON.stringify({ mcpServers: { glyphlock: { url } } }, null, 2);
}

export function formatUploadLimit(bytes) {
  if (!Number.isSafeInteger(bytes) || bytes <= 0) return null;
  const mib = bytes / (1024 * 1024);
  return mib >= 1 ? `${Number(mib.toFixed(2))} MiB` : `${Math.ceil(bytes / 1024)} KiB`;
}
