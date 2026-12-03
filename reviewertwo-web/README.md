# ReviewerTwo Web

Editorial academic research and simulated peer-review frontend built with React, TypeScript, Vite, and React Router.

## Local Development

```bash
npm install
npm run dev
```

Local frontend URL: `http://localhost:5173/`

Local environment settings live in `.env.development`:
- `VITE_API_BASE_URL=` (empty so `/api/...` routes through the Vite proxy to `http://localhost:8077`)
- `VITE_OAUTH_BASE_URL=http://localhost:8077`

## Production Build & Environment

Production environment settings live in `.env.production`:
- `VITE_API_BASE_URL=https://reviewertwo-api-44836213961.asia-south1.run.app`
- `VITE_OAUTH_BASE_URL=https://reviewertwo-api-44836213961.asia-south1.run.app`

```bash
npm run build
npm run lint
```

### Static Hosting SPA Fallback

All routes (`/login`, `/signup`, `/papers`, `/papers/:paperId`, `/reviews/:jobId`) are client-side React Router routes. Configure your static host to rewrite unknown paths to `/index.html` (`200`) so browser refreshes on deep links do not return `404`.

## Diagnostics (PowerShell)

Verify whether a local backend is accepting TCP connections on port 8077:

```powershell
Test-NetConnection localhost -Port 8077
Invoke-WebRequest http://localhost:8077/v3/api-docs
```
