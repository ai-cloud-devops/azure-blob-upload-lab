const { app } = require('@azure/functions');
const { BlobServiceClient, StorageSharedKeyCredential } = require('@azure/storage-blob');

const ACCOUNT_REGEX = /^[a-z0-9]{3,24}$/;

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
        return { status: 400, jsonBody: { error: 'Invalid storage account name (3-24 lowercase letters/numbers).' } };
      }
      if (!accessKey) {
        return { status: 400, jsonBody: { error: 'Access key is required.' } };
      }

      const credential = new StorageSharedKeyCredential(accountName, accessKey);
      const client = new BlobServiceClient(`https://${accountName}.blob.core.windows.net`, credential);

      const containers = [];
      for await (const container of client.listContainers()) {
        containers.push(container.name);
      }

      return { status: 200, jsonBody: { containers } };
    } catch (err) {
      const status = err.statusCode === 403 ? 403 : 400;
      return {
        status,
        jsonBody: {
          error: err.code || err.message || 'Failed to connect to storage account.'
        }
      };
    }
  }
});
