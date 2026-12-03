# ReviewerTwo Web

Editorial academic research and simulated peer-review frontend built with React, TypeScript, Vite, and React Router.

## Quick Start

```bash
npm install
npm run dev
```

Local frontend URL: `http://localhost:5173/`

## Environment Modes

| Mode | File | `VITE_API_BASE_URL` | `VITE_PROXY_TARGET` | `VITE_OAUTH_BASE_URL` | Notes |
| --- | --- | --- | --- | --- | --- |
| Cloud Run backend via Vite proxy (default dev) | `.env.development` | _(empty)_ | `https://reviewertwo-api-44836213961.asia-south1.run.app` | `https://reviewertwo-api-44836213961.asia-south1.run.app` | Relative `/api/...` calls go to Vite proxy; zero browser CORS needed locally |
| Local Spring Boot backend via Vite proxy | `.env.local.backend.example` (copy to `.env.development.local`) | _(empty)_ | `http://localhost:8077` | `http://localhost:8077` | Forwards `/api/...` to local backend on port 8077 |
| Hosted frontend direct | `.env.production.example` (copy to `.env.production`) | `https://reviewertwo-api-44836213961.asia-south1.run.app` | _(unused)_ | `https://reviewertwo-api-44836213961.asia-south1.run.app` | Browser calls Cloud Run directly; backend CORS must allow the hosted origin |

> Never commit `.env`, `.env.local`, `.env.production`, or `.env.production.local`. Never place secrets in `VITE_*` variables.

## Google OAuth Contract & Flow

```text
User clicks "Continue with Google" (/login or /signup)
  │
  ▼  Browser navigation (absolute URL, never proxied)
GET {VITE_OAUTH_BASE_URL}/oauth2/authorization/google
  │
  ▼  302 to accounts.google.com (PKCE + state cookie on backend origin)
Google Sign-In & Consent
  │
  ▼  Registered callback on backend
GET {backend}/login/oauth2/code/google
  │
  ├── Success ─▶ 302 to {APP_FRONTEND_URL}/oauth2/callback#token=<JWT>
  │                 └─ OAuthCallbackPage clears fragment, stores rt_token, calls me() -> /papers
  │
  └── Failure ─▶ 302 to {APP_FRONTEND_URL}/login?error=<oauth_error_code>
```

### Required Backend Environment Variables

- `APP_FRONTEND_URL` (e.g. `http://localhost:5173` for local dev, or your hosted frontend origin)
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `SERVER_FORWARD_HEADERS_STRATEGY=framework` (required behind Cloud Run HTTPS termination so Spring Security builds `https://` redirect URIs)

### Registered Google Cloud Console Redirect URIs

- Cloud Run: `https://reviewertwo-api-44836213961.asia-south1.run.app/login/oauth2/code/google`
- Local backend: `http://localhost:8077/login/oauth2/code/google`

### Troubleshooting

- **`redirect_uri_mismatch`**: Verify the exact callback URI above is listed in Google Cloud Console under Authorized redirect URIs.
- **`redirect_uri` built as `http://` instead of `https://` on Cloud Run**: Set `SERVER_FORWARD_HEADERS_STRATEGY=framework` on the Spring Boot backend so `X-Forwarded-Proto: https` is honored.
- **Whitelabel 404 after login**: Confirm `APP_FRONTEND_URL` points to the active frontend origin (`http://localhost:5173`) and `/oauth2/callback` is served by the SPA.
- **Token valid on one backend but `401` on another**: Local and Cloud Run backends use different JWT signing secrets; do not reuse a token minted by one against the other.
- **Cloud Run cold start delay**: First `me()` or API call after idle may take several seconds; the UI displays `"Waking up the server…"` after 3 seconds.
- **SSE stream cut at ~300s (Cloud Run request timeout)**: `useReviewStream` automatically reconnects with `Last-Event-ID` using bounded exponential backoff without marking the review failed.

## Build, Lint & Static Hosting

```bash
npm run build
npm run lint
```

Configure static hosting to rewrite all unknown routes to `/index.html` (`200`) so deep links (`/papers/:paperId`, `/reviews/:jobId`, `/oauth2/callback`) work on browser refresh.
