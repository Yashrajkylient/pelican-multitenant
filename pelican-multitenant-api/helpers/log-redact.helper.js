/**
 * Redact sensitive query parameters from URLs/paths before logging.
 * Prevents API keys, tokens, and similar from appearing in logs.
 */
const SENSITIVE_PARAMS = new Set([
  'key', 'token', 'apiKey', 'api_key', 'apikey', 'secret', 'authorization',
  'auth', 'password', 'access_token', 'refresh_token', 'session'
]);

/**
 * Redact sensitive query parameters from a URL or path string for safe logging.
 * @param {string} urlOrPath - Full URL or path (e.g. req.originalUrl, or a URL string)
 * @returns {string} - Path/URL with sensitive query values replaced by '[REDACTED]'
 */
function redactUrlForLog(urlOrPath) {
  if (!urlOrPath || typeof urlOrPath !== 'string') return '[unknown]';
  try {
    const hasProtocol = /^https?:\/\//i.test(urlOrPath);
    const url = hasProtocol ? urlOrPath : `http://x${urlOrPath}`;
    const u = new URL(url);
    const redacted = new URLSearchParams();
    u.searchParams.forEach((value, key) => {
      const lower = key.toLowerCase();
      redacted.set(key, SENSITIVE_PARAMS.has(lower) ? '[REDACTED]' : value);
    });
    const qs = redacted.toString();
    const pathPart = hasProtocol ? u.pathname : urlOrPath.split('?')[0];
    return qs ? `${pathPart}?${qs}` : pathPart;
  } catch {
    return urlOrPath.split('?')[0] || '[invalid]';
  }
}

module.exports = { redactUrlForLog, SENSITIVE_PARAMS };
