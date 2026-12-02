const { app } = require('@azure/functions');
const { BlobServiceClient, StorageSharedKeyCredential } = require('@azure/storage-blob');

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

app.http('containers', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'containers',
  handler: async (request) => {
    try {
      const body = await request.json();
      const accountName = (body.accountName || '').trim().toLowerCase();
      const accessKey = (body.accessKey || '').trim();

      if (!ACCOUNT_REGEX.test(accountName)) {
        return jsonResponse(400, { error: 'Invalid storage account name (3-24 lowercase letters/numbers).' });
      }
      if (!accessKey) {
        return jsonResponse(400, { error: 'Access key is required.' });
      }

      const credential = new StorageSharedKeyCredential(accountName, accessKey);
      const client = new BlobServiceClient(`https://${accountName}.blob.core.windows.net`, credential);

      const containers = [];
      for await (const container of client.listContainers()) {
        containers.push(container.name);
      }

      return jsonResponse(200, { containers });
    } catch (err) {
      const status = err.statusCode === 403 ? 403 : 400;
      return jsonResponse(status, {
        error: err.code || err.message || 'Failed to connect to storage account.'
      });
    }
  }
});
