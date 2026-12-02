const { app } = require('@azure/functions');
const { BlobServiceClient, StorageSharedKeyCredential } = require('@azure/storage-blob');

const ACCOUNT_REGEX = /^[a-z0-9]{3,24}$/;
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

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
        return { status: 400, jsonBody: { error: 'Invalid storage account name.' } };
      }
      if (!accessKey || !containerName) {
        return { status: 400, jsonBody: { error: 'Access key and container name are required.' } };
      }
      if (!file || typeof file === 'string') {
        return { status: 400, jsonBody: { error: 'No file selected.' } };
      }
      if (file.size > MAX_BYTES) {
        return { status: 413, jsonBody: { error: 'File exceeds the 5 MB lab limit.' } };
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

      return {
        status: 200,
        jsonBody: {
          message: `Uploaded "${file.name}" to "${containerName}".`,
          blobName: file.name,
          size: file.size
        }
      };
    } catch (err) {
      const status = err.statusCode === 403 ? 403 : 400;
      return {
        status,
        jsonBody: {
          error: err.code || err.message || 'Upload failed.'
        }
      };
    }
  }
});
