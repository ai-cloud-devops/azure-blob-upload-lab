# Azure Storage Access Key Lab

Stateless Azure Static Web Apps lab (Frontend + Managed Azure Functions) that lets students connect to their Azure Storage Account using an Access Key, list/refresh containers, and upload blobs (up to 5 MB) without CORS setup or storing credentials.

## Deploy on Azure Static Web Apps (Free)

1. Push the contents of this folder (`frontend/`, `api/`, `.gitignore`, `README.md`) to the root of a GitHub repository.
2. In **Azure Portal** -> **Create a resource** -> **Static Web App**:
   - **Plan type:** Free
   - **Deployment source:** GitHub (select your repository and branch)
   - **Build Presets:** Custom
   - **App location:** `/frontend`
   - **Api location:** `/api`
   - **Output location:** *(leave blank)*
3. Click **Review + create**. GitHub Actions will automatically build the `/api` dependencies and publish the site.

## Notes
- Access keys are never persisted on the client or server; they are used only for the duration of each request.
- If a student gets a `403` error, check that **Allow storage account key access** and **Public network access** are enabled on their Storage Account.
