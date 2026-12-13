const { app } = require('@azure/functions');
const { TableClient, AzureNamedKeyCredential } = require('@azure/data-tables');
const { jsonResponse, validateCredentials, extractTableError } = require('../tableHelpers');

const TABLE_NAME_REGEX = /^[A-Za-z][A-Za-z0-9]{2,62}$/;
const INVALID_KEY_CHARS_REGEX = /[\/\\#?]/;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F-\u009F]/;
const MAX_ENTITIES = 50;
const MAX_PAYLOAD_BYTES = 256 * 1024;
const VALID_MODES = new Set(['Merge', 'Replace']);
const RESERVED_KEYS = new Set([
  'partitionKey',
  'PartitionKey',
  'rowKey',
  'RowKey',
  'odata.etag',
  'etag',
  'timestamp',
  'Timestamp',
  '__proto__',
  'constructor',
  'prototype'
]);

function normalizeKeyValue(raw, lowerName, pascalName, label, index) {
  const hasLower = Object.prototype.hasOwnProperty.call(raw, lowerName);
  const hasPascal = Object.prototype.hasOwnProperty.call(raw, pascalName);
  const lowerVal = hasLower ? raw[lowerName] : undefined;
  const pascalVal = hasPascal ? raw[pascalName] : undefined;

  const val = lowerVal !== undefined && lowerVal !== null && lowerVal !== ''
    ? lowerVal
    : pascalVal;

  if (val === undefined || val === null || val === '') {
    return { error: `Row ${index + 1} is missing ${label}.` };
  }
  if (typeof val === 'object') {
    return { error: `Row ${index + 1} has an invalid ${label} (must be a string or number).` };
  }

  const str = String(val);
  if (!str) {
    return { error: `Row ${index + 1} is missing ${label}.` };
  }
  if (INVALID_KEY_CHARS_REGEX.test(str) || CONTROL_CHARS_REGEX.test(str)) {
    return { error: `Row ${index + 1} has disallowed characters in ${label} (/, \\, #, ?, or control characters).` };
  }

  return { value: str };
}

function normalizeEntity(raw, index) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { error: `Row ${index + 1} must be a JSON object.` };
  }

  const pk = normalizeKeyValue(raw, 'partitionKey', 'PartitionKey', 'partitionKey', index);
  if (pk.error) return pk;

  const rk = normalizeKeyValue(raw, 'rowKey', 'RowKey', 'rowKey', index);
  if (rk.error) return rk;

  const entity = {
    partitionKey: pk.value,
    rowKey: rk.value
  };

  for (const [key, value] of Object.entries(raw)) {
    if (RESERVED_KEYS.has(key) || value === undefined || value === null) {
      continue;
    }
    if (typeof value === 'object') {
      return { error: `Row ${index + 1} property "${key}" cannot be an object or array.` };
    }
    if (typeof value === 'number' && !Number.isFinite(value)) {
      return { error: `Row ${index + 1} property "${key}" must be a finite number.` };
    }
    entity[key] = value;
  }

  return { entity };
}

function resolveErrorStatus(err) {
  if (!err || !err.statusCode) return 400;
  if (err.statusCode === 403 || err.statusCode === 404 || err.statusCode === 413) {
    return err.statusCode;
  }
  return 400;
}

app.http('tableUpsert', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'tables/upsert',
  handler: async (request) => {
    try {
      const contentLength = Number(request.headers.get('content-length'));
      if (Number.isFinite(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
        return jsonResponse(413, { error: 'Request payload exceeds the 256 KB limit.' });
      }

      const rawText = await request.text();
      if (Buffer.byteLength(rawText, 'utf8') > MAX_PAYLOAD_BYTES) {
        return jsonResponse(413, { error: 'Request payload exceeds the 256 KB limit.' });
      }

      let body;
      try {
        body = JSON.parse(rawText);
      } catch {
        return jsonResponse(400, { error: 'Invalid JSON request body.' });
      }

      const creds = validateCredentials(body);
      if (creds.errorResponse) {
        return creds.errorResponse;
      }

      const tableName = (typeof body.tableName === 'string' ? body.tableName : '').trim();
      if (!TABLE_NAME_REGEX.test(tableName) || tableName.toLowerCase() === 'tables') {
        return jsonResponse(400, {
          error: 'Invalid table name (3-63 alphanumeric chars starting with a letter; "tables" is reserved).'
        });
      }

      const mode = body.mode === undefined || body.mode === null || body.mode === '' ? 'Merge' : body.mode;
      if (typeof mode !== 'string' || !VALID_MODES.has(mode)) {
        return jsonResponse(400, { error: 'Mode must be "Merge" or "Replace".' });
      }

      if (!Array.isArray(body.entities) || body.entities.length === 0) {
        return jsonResponse(400, { error: 'Entities must be a non-empty array.' });
      }
      if (body.entities.length > MAX_ENTITIES) {
        return jsonResponse(400, { error: `At most ${MAX_ENTITIES} entities can be upserted per request.` });
      }

      const normalized = [];
      for (let i = 0; i < body.entities.length; i += 1) {
        const result = normalizeEntity(body.entities[i], i);
        if (result.error) {
          return jsonResponse(400, { error: result.error });
        }
        normalized.push(result.entity);
      }

      const credential = new AzureNamedKeyCredential(creds.accountName, creds.accessKey);
      const tableClient = new TableClient(
        `https://${creds.accountName}.table.core.windows.net`,
        tableName,
        credential
      );

      for (let i = 0; i < normalized.length; i += 1) {
        try {
          await tableClient.upsertEntity(normalized[i], mode);
        } catch (err) {
          const detail = extractTableError(err, 'Upsert failed.');
          const prefix = normalized.length > 1 ? `Row ${i + 1} failed (${i} succeeded): ` : '';
          return jsonResponse(resolveErrorStatus(err), { error: `${prefix}${detail}` });
        }
      }

      const count = normalized.length;
      return jsonResponse(200, {
        message: `Upserted ${count} entit${count === 1 ? 'y' : 'ies'} into "${tableName}" (${mode} mode).`,
        count,
        tableName
      });
    } catch (err) {
      return jsonResponse(resolveErrorStatus(err), {
        error: extractTableError(err, 'Table upsert failed.')
      });
    }
  }
});
