const ACCOUNT_REGEX = /^[a-z0-9]{3,24}$/;
const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'Pragma': 'no-cache',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer'
};

function jsonResponse(status, jsonBody) {
  return { status, headers: NO_STORE_HEADERS, jsonBody };
}

function validateCredentials(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errorResponse: jsonResponse(400, { error: 'Request body must be a JSON object.' }) };
  }

  const accountName = (typeof body.accountName === 'string' ? body.accountName : '').trim().toLowerCase();
  const accessKey = (typeof body.accessKey === 'string' ? body.accessKey : '').trim();

  if (!ACCOUNT_REGEX.test(accountName)) {
    return { errorResponse: jsonResponse(400, { error: 'Invalid storage account name (3-24 lowercase letters/numbers).' }) };
  }
  if (!accessKey) {
    return { errorResponse: jsonResponse(400, { error: 'Access key is required.' }) };
  }

  return { accountName, accessKey };
}

function extractTableError(err, fallback) {
  if (!err) return fallback;

  const odataError = err.details && err.details.odataError;
  if (odataError) {
    const code = odataError.code || '';
    const msg = (odataError.message && odataError.message.value) || odataError.message || '';
    if (code && msg) return `${code}: ${msg}`;
    if (code || msg) return code || msg;
  }

  if (typeof err.message === 'string' && err.message.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(err.message);
      const nested = parsed && parsed['odata.error'];
      if (nested) {
        const code = nested.code || '';
        const msg = (nested.message && nested.message.value) || '';
        if (code && msg) return `${code}: ${msg}`;
        if (code || msg) return code || msg;
      }
    } catch {
      // Fall through to standard error fields when message is not valid OData JSON.
    }
  }

  if (err.code && err.code !== 'RestError') {
    return err.message ? `${err.code}: ${err.message}` : err.code;
  }
  return err.message || err.code || fallback;
}

module.exports = {
  ACCOUNT_REGEX,
  NO_STORE_HEADERS,
  jsonResponse,
  validateCredentials,
  extractTableError
};
