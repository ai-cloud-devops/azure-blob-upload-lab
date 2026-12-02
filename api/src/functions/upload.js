const { app } = require('@azure/functions');
const { BlobServiceClient, StorageSharedKeyCredential } = require('@azure/storage-blob');

const ACCOUNT_REGEX = /^[a-z0-9]{3,24}$/;
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'Pragma': 'no-cache',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer'
};

function jsonResponse(status, jsonBody) {
  return { status, headers: NO_STORE_HEADERS, jsonBody };
}

app.http('upload', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'upload',
  handler: async (request) => {
    try {
      const formData = await request.formData();
      const accountName = (formData.get('accountName') || '').toString().trim().toLowerCase();
      const accessKey = (formData.get('accessKey') || '').toString().trim();
      const containerName = (formData.get('containerName') || '').toString().trim();
      const file = formData.get('file');

      if (!ACCOUNT_REGEX.test(accountName)) {
        return jsonResponse(400, { error: 'Invalid storage account name.' });
      }
      if (!accessKey || !containerName) {
        return jsonResponse(400, { error: 'Access key and container name are required.' });
      }
      if (!file || typeof file === 'string') {
        return jsonResponse(400, { error: 'No file selected.' });
      }
      if (file.size > MAX_BYTES) {
        return jsonResponse(413, { error: 'File exceeds the 5 MB lab limit.' });
      }

      const credential = new StorageSharedKeyCredential(accountName, accessKey);
      const serviceClient = new BlobServiceClient(`https://${accountName}.blob.core.windows.net`, credential);
      const containerClient = serviceClient.getContainerClient(containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(file.name);

      const buffer = Buffer.from(await file.arrayBuffer());
      await blockBlobClient.uploadData(buffer, {
        blobHTTPHeaders: {
          blobContentType: file.type || 'application/octet-stream'
        }
      });

      return jsonResponse(200, {
        message: `Uploaded "${file.name}" to "${containerName}".`,
        blobName: file.name,
        size: file.size
      });
    } catch (err) {
      const status = err.statusCode === 403 ? 403 : 400;
      return jsonResponse(status, {
        error: err.code || err.message || 'Upload failed.'
      });
    }
  }
});
