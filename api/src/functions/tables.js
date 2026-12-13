const { app } = require('@azure/functions');
const { TableServiceClient, AzureNamedKeyCredential } = require('@azure/data-tables');
const { jsonResponse, validateCredentials, extractTableError } = require('../tableHelpers');

app.http('tables', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'tables',
  handler: async (request) => {
    try {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(400, { error: 'Invalid JSON request body.' });
      }

      const creds = validateCredentials(body);
      if (creds.errorResponse) {
        return creds.errorResponse;
      }

      const credential = new AzureNamedKeyCredential(creds.accountName, creds.accessKey);
      const client = new TableServiceClient(`https://${creds.accountName}.table.core.windows.net`, credential);

      const tables = [];
      for await (const table of client.listTables()) {
        if (table && table.name) {
          tables.push(table.name);
        }
      }

      return jsonResponse(200, { tables });
    } catch (err) {
      const status = err && err.statusCode === 403 ? 403 : 400;
      return jsonResponse(status, {
        error: extractTableError(err, 'Failed to connect to Table Storage.')
      });
    }
  }
});
