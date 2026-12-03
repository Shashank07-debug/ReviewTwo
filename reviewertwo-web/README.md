# ReviewerTwo Frontend

The ReviewerTwo frontend is a single-page academic manuscript evaluation workspace built with **React 19**, **TypeScript**, **Vite 8**, and **React Router 7**. It communicates with the ReviewerTwo Spring Boot API, supports local and Google OAuth sign-in, manages a researcher's paper library, uploads PDFs or accepts pasted manuscript text, starts AI-assisted simulated peer-review jobs, and presents live progress and completed review reports.

**Repository:** [Shashank07-debug/ReviewTwo](https://github.com/Shashank07-debug/ReviewTwo)  
**Frontend directory:** `reviewertwo-web/`  
**Local development URL:** `http://localhost:5173/`  
**Backend local URL used by the current setup:** `http://localhost:8077`  
**Production API:** `https://reviewertwo-api-44836213961.asia-south1.run.app`

> **Research disclaimer:** The application presents AI-simulated manuscript feedback. It is not a replacement for qualified human peer review, editorial assessment, or a publication decision. The report includes the backend disclaimer: `Simulated review. Not a substitute for human peer review.`

---

## Contents

1. [Frontend responsibilities](#1-frontend-responsibilities)
2. [Technology stack](#2-technology-stack)
3. [Application architecture](#3-application-architecture)
4. [Project structure](#4-project-structure)
5. [Routing and page behavior](#5-routing-and-page-behavior)
6. [Authentication and session handling](#6-authentication-and-session-handling)
7. [API client](#7-api-client)
8. [Paper library and manuscript workspace](#8-paper-library-and-manuscript-workspace)
9. [Review lifecycle and live progress](#9-review-lifecycle-and-live-progress)
10. [UI components](#10-ui-components)
11. [Styling and responsive layout](#11-styling-and-responsive-layout)
12. [Environment configuration](#12-environment-configuration)
13. [Local development](#13-local-development)
14. [Build, lint, and preview](#14-build-lint-and-preview)
15. [Backend integration contract](#15-backend-integration-contract)
16. [Deployment and static hosting](#16-deployment-and-static-hosting)
17. [Troubleshooting](#17-troubleshooting)
18. [Security considerations](#18-security-considerations)
19. [Known implementation constraints](#19-known-implementation-constraints)
20. [Potential improvements](#20-potential-improvements)

---

# 1. Frontend responsibilities

The frontend is the presentation and interaction layer of ReviewerTwo. It does not perform manuscript analysis itself. It sends authenticated requests to the backend and renders the backend's persisted paper, section, reviewer, related-work, and meta-review data.

The main user journey is:

1. A researcher opens the application and signs in or creates an account.
2. The frontend stores the issued JWT as `rt_token`.
3. The protected application shell calls `/api/v1/auth/me` to validate the session and load the user profile.
4. The researcher uploads a PDF or pastes manuscript text.
5. The paper appears in the paper library.
6. The researcher opens the manuscript workspace, inspects detected sections, and starts a review.
7. The review page subscribes to the backend's SSE endpoint and displays reviewer progress.
8. When processing finishes, the frontend retrieves the report and related-work data.
9. The researcher inspects scores, strengths, weaknesses, questions, recommendations, related papers, and source passages.

## Main frontend capabilities

| Area | User-facing capability |
|---|---|
| Authentication | Email/password login and signup |
| Google sign-in | Redirect-based OAuth2 flow |
| Session | JWT storage, profile verification, logout |
| Paper library | List and manage the user's papers |
| PDF upload | Upload manuscript PDF with a title |
| Text fallback | Submit pasted manuscript text |
| Manuscript workspace | Inspect extracted sections and source passages |
| Review creation | Start a review for an eligible paper |
| Live progress | Stream reviewer lifecycle events |
| Review report | View reviewer results and consolidated feedback |
| Related work | Inspect claims and related-paper results |
| UI feedback | Loading, empty, error, confirmation, and toast states |

# 2. Technology stack

The following versions are taken from the frontend `package.json`.

| Technology | Version / range | Purpose |
|---|---|---|
| React | `^19.3.1` | Component-based UI |
| React DOM | `^19.3.1` | Browser rendering |
| TypeScript | `~7.0.2` | Static typing |
| Vite | `^8.4.0` | Development server and production bundler |
| React Router DOM | `^7.18.7` | Client-side routing |
| Vite React plugin | `^6.3.0` | React integration in Vite |
| Oxlint | `^1.94.0` | Linting |
| Node.js types | `^26.6.6` | TypeScript Node typings |

The frontend currently uses a small dependency set. The UI is implemented with React components and project-owned CSS rather than a large component framework.

# 3. Application architecture

```mermaid
flowchart TD
    Browser["Browser"]
    Entry["main.tsx"]
    App["App.tsx<br/>BrowserRouter + Routes"]
    AuthPages["LoginPage / SignupPage"]
    OAuth["OAuthCallbackPage"]
    Shell["ProtectedLayout<br/>session + navigation + dialogs"]
    Papers["PapersPage"]
    PaperDetail["PaperDetailPage"]
    Review["ReviewPage"]
    API["api.ts<br/>fetch + JWT"]
    SSE["useReviewStream<br/>fetch-based SSE parser"]
    Lifecycle["useReviewLifecycle"]
    Helpers["utils/*<br/>formatting, parsing, status"]
    Components["components/*"]
    Backend["Spring Boot API"]

    Browser --> Entry --> App
    App --> AuthPages
    App --> OAuth
    App --> Shell
    Shell --> Papers
    Shell --> PaperDetail
    Shell --> Review
    AuthPages --> API
    OAuth --> API
    Papers --> API
    PaperDetail --> API
    Review --> API
    Review --> SSE
    Review --> Lifecycle
    API --> Backend
    SSE --> Backend
    App --> Components
    Papers --> Components
    PaperDetail --> Components
    Review --> Components
    Review --> Helpers
```

## Design principles in the current implementation

- **Single-page application:** React Router handles navigation without full-page reloads for internal routes.
- **Protected workspace:** paper and review pages render inside `ProtectedLayout`.
- **Central API module:** HTTP requests, token attachment, response parsing, and API errors are centralised in `src/api.ts`.
- **Lazy-loaded pages:** route pages are imported with `React.lazy` and rendered inside `Suspense`.
- **Dedicated UI components:** shared navigation, dialogs, status indicators, report sections, and feedback states live under `src/components`.
- **Dedicated hooks:** review streaming and review lifecycle behavior are separated from page rendering.
- **Project-owned styles:** visual design tokens, layouts, and responsive behavior are maintained in `src/styles.css`.

# 4. Project structure

The frontend root is `reviewertwo-web/`.

```text
reviewertwo-web/
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── src/
│   ├── App.tsx
│   ├── api.ts
│   ├── main.tsx
│   ├── styles.css
│   ├── components/
│   │   ├── AppHeader.tsx
│   │   ├── AppSidebar.tsx
│   │   ├── ConfirmationDialog.tsx
│   │   ├── EmptyState.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── ErrorState.tsx
│   │   ├── GoogleAuthButton.tsx
│   │   ├── Icons.tsx
│   │   ├── JsonViewer.tsx
│   │   ├── LoadingState.tsx
│   │   ├── NewReviewDialog.tsx
│   │   ├── PageContainer.tsx
│   │   ├── PaperCard.tsx
│   │   ├── PaperTable.tsx
│   │   ├── PassageViewer.tsx
│   │   ├── PasteTextDialog.tsx
│   │   ├── RelatedPapers.tsx
│   │   ├── ReportSection.tsx
│   │   ├── ReviewStatus.tsx
│   │   ├── ReviewSummary.tsx
│   │   ├── ReviewerTimeline.tsx
│   │   ├── StatCard.tsx
│   │   ├── StatusIndicator.tsx
│   │   ├── Toast.tsx
│   │   └── UploadDialog.tsx
│   ├── hooks/
│   │   ├── useDialogFocus.ts
│   │   ├── useReviewLifecycle.ts
│   │   └── useReviewStream.ts
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── OAuthCallbackPage.tsx
│   │   ├── PaperDetailPage.tsx
│   │   ├── PapersPage.tsx
│   │   ├── ReviewPage.tsx
│   │   └── SignupPage.tsx
│   └── utils/
│       ├── oauthHelpers.ts
│       ├── paperHelpers.ts
│       ├── reviewHelpers.ts
│       ├── reviewStatus.ts
│       ├── shellContext.ts
│       └── toastContext.ts
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
└── .oxlintrc.json
```

## Important source files

| File | Responsibility |
|---|---|
| `main.tsx` | Creates the React root, enables Strict Mode, loads `App` and global CSS |
| `App.tsx` | Router, lazy routes, protected shell, navigation state, dialogs, session profile |
| `api.ts` | API base URL, JWT storage, fetch wrapper, REST functions, SSE stream parser |
| `styles.css` | Global styles, layout, components, responsive rules |
| `vite.config.ts` | Development API proxy and SSE proxy adjustments |
| `oauthHelpers.ts` | Google OAuth URL, callback fragment parsing, return path and auth notices |
| `paperHelpers.ts` | Paper/API value parsing and error-message helpers |
| `reviewHelpers.ts` | Review event parsing and report-related helpers |
| `reviewStatus.ts` | Review and SSE status classification |
| `shellContext.ts` | Shared protected-shell actions and state types |
| `toastContext.ts` | Toast context contract |

# 5. Routing and page behavior

The application uses `BrowserRouter` from React Router DOM. Pages are lazy-loaded from `App.tsx`.

## Route map

| Route | Page | Access |
|---|---|---|
| `/login` | `LoginPage` | Public |
| `/signup` | `SignupPage` | Public |
| `/oauth2/callback` | `OAuthCallbackPage` | Public callback |
| `/papers` | `PapersPage` | Protected |
| `/papers/:paperId` | `PaperDetailPage` | Protected |
| `/reviews/:jobId` | `ReviewPage` | Protected |

Unknown routes are handled by the application's route fallback/redirect behavior in `App.tsx`.

## 5.1 Login page

`LoginPage` provides:

- Email and password fields.
- Password visibility toggle.
- Form validation and loading state.
- Inline error feedback.
- Google sign-in button.
- Link to account creation.
- OAuth failure message parsing from the query string.

On successful local login, the API client stores the returned JWT and the page navigates into the authenticated application.

## 5.2 Signup page

`SignupPage` provides:

- Full name, email, and password inputs.
- Password visibility toggle.
- Client-side name validation.
- Password length validation of 8–72 characters.
- Loading and inline error states.
- Google sign-in option.
- Link back to login.

The backend remains authoritative for duplicate email detection and password policy enforcement.

## 5.3 OAuth callback page

`OAuthCallbackPage` handles the redirect from the backend after Google OAuth2 login.

The callback:

1. Reads the URL fragment once.
2. Parses the `token` or error value.
3. Removes the fragment from the visible browser URL.
4. Stores the JWT using `setToken`.
5. Calls `/api/v1/auth/me` to verify the token.
6. Stores the active-session marker.
7. Navigates to the saved return path or `/papers`.
8. Displays a cold-start hint after three seconds.
9. Stops waiting after a 30-second callback timeout.
10. Allows a retry of profile verification if a token was received but verification failed.

The fragment is used rather than a query parameter so the token is not sent as part of the HTTP request to the frontend server. The frontend should still clear it immediately, as implemented.

## 5.4 Papers page

`PapersPage` is the researcher's library view. It loads papers from the API and renders paper cards or table-oriented presentation using shared components. It supports the empty-library state and provides entry points to upload a manuscript or start a review.

The protected shell can trigger a paper refresh after a successful upload or text-ingestion workflow.

## 5.5 Paper detail page

`PaperDetailPage` is the manuscript workspace for one paper. It uses the paper ID from the route to load paper/version information and sections. It provides navigation into the extracted manuscript structure and source passages and supports the text fallback workflow.

## 5.6 Review page

`ReviewPage` presents the review job. It uses the job ID from the route, loads the current report, connects to the SSE stream, and renders reviewer progress and completed feedback. It also displays related-paper information and source passage references through shared report components.

# 6. Authentication and session handling

## 6.1 Token storage

The API module stores the JWT in browser `localStorage` under:

```text
rt_token
```

The helpers are:

```ts
getToken()
setToken(token)
clearToken()
```

The request wrapper adds:

```http
Authorization: Bearer <token>
```

when a token is available.

## 6.2 Protected application shell

`ProtectedLayout` in `App.tsx` is the authenticated shell. It:

- Checks whether a token exists.
- Redirects unauthenticated users to `/login`.
- Saves the current path as a return path before redirecting.
- Calls `me()` to load the current user.
- Displays the application sidebar and header.
- Manages upload and new-review dialogs.
- Tracks the last review job ID in `sessionStorage`.
- Tracks an active review summary for navigation context.
- Clears session markers and JWT on logout.

The last job ID is stored under:

```text
rt_last_job_id
```

The active-session marker is stored under:

```text
rt_session_active
```

## 6.3 Return path

`oauthHelpers.ts` stores an internal return path under:

```text
rt_return_to
```

Only paths beginning with `/` are accepted, and login/signup/OAuth callback paths are excluded. After successful OAuth verification, the saved path is consumed once; otherwise the user is sent to `/papers`.

## 6.4 Google OAuth2 initiation

`GoogleAuthButton` uses `getGoogleOAuthInitiationUrl()` from `oauthHelpers.ts`.

The frontend navigates the browser directly to:

```text
{VITE_OAUTH_BASE_URL}/oauth2/authorization/google
```

This is a full browser navigation, not a proxied fetch request. The backend handles the provider redirect and callback.

## 6.5 OAuth redirect contract

```mermaid
sequenceDiagram
    actor User
    participant Web as ReviewerTwo Frontend
    participant API as Spring Boot Backend
    participant Google

    User->>Web: Click Continue with Google
    Web->>API: Browser navigation /oauth2/authorization/google
    API->>Google: Redirect to Google sign-in
    Google-->>API: /login/oauth2/code/google
    API-->>Web: Redirect /oauth2/callback#token=JWT
    Web->>Web: Parse fragment and clear URL fragment
    Web->>Web: Store JWT as rt_token
    Web->>API: GET /api/v1/auth/me with Bearer JWT
    API-->>Web: Authenticated user profile
    Web-->>User: Navigate to saved path or /papers
```

### Backend configuration required

The backend must use the correct frontend origin for its OAuth success and failure redirects. The Google OAuth client ID and secret remain backend-only. The registered Google redirect URI must exactly match the backend callback URL.

For Cloud Run behind HTTPS termination, the backend should honor forwarded headers so it generates the correct HTTPS callback URI.

# 7. API client

All API communication is centralised in `src/api.ts`.

## 7.1 Base URL resolution

The API base URL is selected as follows:

1. If `VITE_API_BASE_URL` is present and non-empty, use it after trimming trailing slashes.
2. If the app is running in production and the variable is empty, use the configured production Cloud Run URL.
3. If the app is running in development and the variable is empty, use a relative URL such as `/api/v1/...`; Vite proxies it to the backend.

This allows the same API helper functions to work with a local backend, a proxied production backend during development, or a direct hosted API.

## 7.2 Request wrapper

The internal `request<T>()` function:

- Creates a `Headers` instance.
- Adds the bearer JWT if one exists.
- Serialises JSON request bodies and sets `Content-Type: application/json`.
- Leaves `FormData` content type to the browser so the multipart boundary is correct.
- Executes `fetch`.
- Reads the response as text and attempts JSON parsing.
- Logs request method, path, status, and parsed response in the browser console.
- Clears the token and redirects to login on HTTP 401.
- Throws an `ApiError` for non-success HTTP responses.
- Converts fetch-level `TypeError` failures into a user-readable API connectivity error.

`ApiError` retains the HTTP status and response body.

## 7.3 Exported API functions

| Function | HTTP request | Purpose |
|---|---|---|
| `signup(name, email, password)` | `POST /api/v1/auth/signup` | Create account |
| `login(email, password)` | `POST /api/v1/auth/login` | Authenticate and store JWT |
| `me()` | `GET /api/v1/auth/me` | Load authenticated profile |
| `listPapers()` | `GET /api/v1/papers` | Load paper library |
| `uploadPaper(title, file)` | `POST /api/v1/papers?title=...` | Upload PDF as multipart |
| `pasteText(paperId, text)` | `POST /api/v1/papers/{paperId}/text` | Submit manuscript text |
| `deletePaper(paperId)` | `DELETE /api/v1/papers/{paperId}` | Delete paper |
| `getSections(versionId)` | `GET /api/v1/versions/{versionId}/sections` | Load detected sections |
| `getPassage(versionId, ref)` | `GET /api/v1/passage?...` | Load source passage |
| `startReview(paperId)` | `POST /api/v1/papers/{paperId}/reviews` | Start review job |
| `getReport(jobId)` | `GET /api/v1/reviews/{jobId}` | Load review report |
| `getRelated(jobId)` | `GET /api/v1/reviews/{jobId}/related` | Load related work |
| `streamReview(jobId, onEvent, options)` | `GET /api/v1/reviews/{jobId}/stream` | Read SSE stream |

### Multipart upload detail

`uploadPaper()` appends the file to `FormData` and sends the title as a query parameter:

```ts
const form = new FormData();
form.append("file", file);

request(`/api/v1/papers?title=${encodeURIComponent(title)}`, {
  method: "POST",
  body: form,
});
```

The browser generates the multipart `Content-Type` boundary. Do not manually set that header for this request.

# 8. Paper library and manuscript workspace

## 8.1 Upload dialog

`UploadDialog` is a shared dialog opened from the application shell. It collects the paper title and PDF file and calls `uploadPaper()`.

After a successful upload, the shell:

- Closes the dialog.
- Displays a success toast.
- Triggers the paper list refresh.
- Navigates to `/papers` if the user was on another route.

## 8.2 Pasted-text dialog

`PasteTextDialog` provides the alternate manuscript submission path. It calls `pasteText(paperId, text)` for the selected paper.

This path is useful when a PDF is scanned or has insufficient extractable text. The backend determines whether the content is valid and whether a new version can be marked ready.

## 8.3 Paper list components

The project includes:

- `PaperCard`
- `PaperTable`
- `EmptyState`
- `StatCard`
- `StatusIndicator`

These components provide reusable visual treatment for library entries, metadata, statuses, summary counts, and the no-data state.

## 8.4 Section and passage inspection

`PaperDetailPage` works with `getSections()` and `getPassage()`. The UI components include `PassageViewer` for source text and related manuscript context.

The passage endpoint is useful for grounding review feedback in the original manuscript. The frontend should present passage references as source context, not as proof that the AI's interpretation is correct.

# 9. Review lifecycle and live progress

The review page uses both REST and Server-Sent Events:

- REST is used to start the job and retrieve the authoritative report.
- SSE is used to show progress as reviewer tasks finish.

## 9.1 Start a review

The frontend calls:

```http
POST /api/v1/papers/{paperId}/reviews
Authorization: Bearer <token>
```

The backend responds with `202 Accepted` and a job ID. The frontend navigates to the review route for that job.

## 9.2 Fetch-based SSE

The frontend does not use the browser's native `EventSource` for the authenticated review stream. It uses `fetch` because the stream request must include the bearer `Authorization` header.

`streamReview()`:

1. Sets `Accept: text/event-stream`.
2. Adds the bearer JWT.
3. Adds `Last-Event-ID` when reconnecting.
4. Reads the response body using a stream reader.
5. Decodes chunks with `TextDecoder`.
6. Buffers incomplete chunks until a complete SSE frame is available.
7. Parses `id`, `event`, and `data` fields.
8. Calls the supplied event callback.

## 9.3 Event types

The frontend's event parser and status helpers process backend events including:

| Event | Meaning |
|---|---|
| `reviewer_started` | A reviewer has started |
| `reviewer_done` | A reviewer has finished |
| `related_done` | Related-work discovery has completed |
| `meta_done` | Meta-review stage has completed |
| `failed` | Terminal failure event, where emitted by the backend |

The event payload is parsed by `reviewHelpers.ts` and classified by `reviewStatus.ts`.

## 9.4 Reconnection policy

`useReviewStream.ts` defines:

```text
MAX_STREAM_RETRIES = 5
Retry delays = 2s, 4s, 8s, 15s, 15s
```

The hook tracks:

- Parsed events.
- Seen event keys for deduplication.
- Raw event log.
- Connection state.
- Stream error.
- Retry attempt.
- Reconnect trigger.

On a reconnect, the hook supplies the last known event ID to the backend. A stream interruption is not automatically treated as a failed review; the review job may still be running on the backend.

## 9.5 Review lifecycle hook

`useReviewLifecycle.ts` separates review lifecycle coordination from the view. It works with report state and stream state to determine whether the job is still running, has reached a terminal state, or needs a report refresh.

The report endpoint remains authoritative. The UI should refresh report data after terminal events and should not rely solely on an in-memory event stream for the final report.

## 9.6 Review UI components

| Component | Purpose |
|---|---|
| `ReviewStatus` | Displays review status |
| `ReviewSummary` | Summarises review results |
| `ReviewerTimeline` | Shows reviewer lifecycle/progress |
| `ReportSection` | Renders report sections |
| `RelatedPapers` | Displays related-work results |
| `PassageViewer` | Displays manuscript source passages |
| `JsonViewer` | Displays structured data where useful |
| `LoadingState` | Loading presentation |
| `ErrorState` | Error presentation |

# 10. UI components

The components directory contains shared presentation elements.

| Component | Responsibility |
|---|---|
| `AppHeader` | Page title, breadcrumbs, and header actions |
| `AppSidebar` | Workspace navigation, user information, upload/review actions, logout |
| `ConfirmationDialog` | Confirmation before destructive or sensitive actions |
| `EmptyState` | No-data presentation |
| `ErrorBoundary` | Catches rendering errors in the React component tree |
| `ErrorState` | Reusable error UI |
| `GoogleAuthButton` | Starts Google OAuth browser navigation |
| `Icons` | Project-owned icon components and brand mark |
| `JsonViewer` | Structured JSON display |
| `LoadingState` | Reusable loading indicator |
| `NewReviewDialog` | Review-start interaction |
| `PageContainer` | Shared page layout wrapper |
| `PaperCard` | Paper summary card |
| `PaperTable` | Tabular paper listing |
| `PassageViewer` | Source passage display |
| `PasteTextDialog` | Text-ingestion dialog |
| `RelatedPapers` | Related-paper presentation |
| `ReportSection` | Review report section |
| `ReviewStatus` | Review status display |
| `ReviewSummary` | Summary of a review |
| `ReviewerTimeline` | Reviewer progress timeline |
| `StatCard` | Numeric/summary metric card |
| `StatusIndicator` | Status label and visual tone |
| `Toast` | Toast provider and notification UI |
| `UploadDialog` | PDF upload dialog |

## Dialog focus behavior

`useDialogFocus.ts` provides dialog focus-related behavior. Use the shared dialog patterns when adding new modal interactions so keyboard navigation and focus behavior remain consistent.

## Error handling

The frontend has multiple layers of error handling:

- `ApiError` for HTTP and network failures.
- Inline form errors on authentication pages.
- Dialog-level validation and request errors.
- `ErrorState` for page-level failures.
- `ErrorBoundary` for uncaught rendering errors.
- Toast notifications for transient success or failure feedback.

# 11. Styling and responsive layout

Global styling is located in:

```text
src/styles.css
```

The application uses project-owned CSS classes for:

- Authentication layout and editorial panels.
- Application shell, header, and sidebar.
- Page containers and content spacing.
- Cards, tables, and statistic panels.
- Forms, inputs, buttons, and validation states.
- Dialogs and overlays.
- Review summaries and reviewer timelines.
- Status indicators.
- Loading, empty, and error states.
- Toast notifications.
- Responsive navigation and layouts.

When extending the interface:

1. Prefer existing CSS variables and component patterns.
2. Reuse shared buttons, fields, status indicators, and dialogs.
3. Keep interactive elements keyboard accessible.
4. Include visible focus states.
5. Provide loading, empty, and error states for asynchronous content.
6. Ensure tables and report sections remain usable at smaller viewport widths.
7. Avoid introducing a second styling system without a clear reason.

# 12. Environment configuration

The frontend uses Vite environment variables. Only variables prefixed with `VITE_` are exposed to browser code. **Never place passwords, JWT signing keys, Google OAuth client secrets, database credentials, or AI provider API keys in a `VITE_*` variable.**

## 12.1 Supported modes

The frontend README defines three modes.

| Mode | API base URL | Proxy target | OAuth base URL |
|---|---|---|---|
| Development using Cloud Run backend through Vite proxy | Empty | Production Cloud Run API | Production Cloud Run API |
| Development using local Spring Boot backend through Vite proxy | Empty | `http://localhost:8077` | `http://localhost:8077` |
| Hosted frontend calling backend directly | Production Cloud Run API | Not used | Production Cloud Run API |

### Mode A — local frontend, Cloud Run backend through Vite proxy

The default development setup uses relative `/api/...` requests. Vite proxies them to Cloud Run, avoiding browser CORS for local development.

Example `.env.development`:

```dotenv
VITE_API_BASE_URL=
VITE_PROXY_TARGET=https://reviewertwo-api-44836213961.asia-south1.run.app
VITE_OAUTH_BASE_URL=https://reviewertwo-api-44836213961.asia-south1.run.app
```

### Mode B — local frontend, local Spring Boot backend

Create `.env.development.local` from `.env.local.backend.example` if that example file is present in your local checkout.

Expected values:

```dotenv
VITE_API_BASE_URL=
VITE_PROXY_TARGET=http://localhost:8077
VITE_OAUTH_BASE_URL=http://localhost:8077
```

This uses the Vite proxy for API calls and sends OAuth browser navigation to the local backend.

### Mode C — hosted frontend calling Cloud Run directly

Create `.env.production` from `.env.production.example` if present.

Expected values:

```dotenv
VITE_API_BASE_URL=https://reviewertwo-api-44836213961.asia-south1.run.app
VITE_OAUTH_BASE_URL=https://reviewertwo-api-44836213961.asia-south1.run.app
```

The browser now calls Cloud Run directly. The backend CORS allowlist must include the exact deployed frontend origin.

## 12.2 Environment file rules

- `.env` and local override files should not be committed.
- `.env.production` should not be committed if it contains environment-specific values.
- `.env.local` and `.env.production.local` should not be committed.
- Keep secrets out of frontend environment variables.
- Restart the Vite development server after changing environment files.

# 13. Local development

## Prerequisites

- Node.js version compatible with the installed Vite 8 toolchain.
- npm.
- Git.
- ReviewerTwo backend running locally or accessible through the configured Vite proxy.

## Clone the repository

```bash
git clone https://github.com/Shashank07-debug/ReviewTwo.git
cd ReviewTwo/reviewertwo-web
```

## Install dependencies

```bash
npm install
```

## Configure the backend target

For local Spring Boot backend, create `.env.development.local`:

```dotenv
VITE_API_BASE_URL=
VITE_PROXY_TARGET=http://localhost:8077
VITE_OAUTH_BASE_URL=http://localhost:8077
```

For Cloud Run backend through the proxy:

```dotenv
VITE_API_BASE_URL=
VITE_PROXY_TARGET=https://reviewertwo-api-44836213961.asia-south1.run.app
VITE_OAUTH_BASE_URL=https://reviewertwo-api-44836213961.asia-south1.run.app
```

## Start the frontend

```bash
npm run dev
```

Open:

```text
http://localhost:5173/
```

The Vite development server proxies `/api` to `VITE_PROXY_TARGET`. The backend must be reachable at the configured target.

# 14. Build, lint, and preview

The scripts declared in `package.json` are:

| Command | Script | Purpose |
|---|---|---|
| `npm run dev` | `vite` | Start Vite development server |
| `npm run build` | `tsc -b && vite build` | Type-check/build TypeScript projects, then create production bundle |
| `npm run lint` | `oxlint` | Run Oxlint |
| `npm run preview` | `vite preview` | Preview the production build locally |

## Recommended verification

Run these before deploying:

```bash
npm run lint
npm run build
```

The build command runs TypeScript build checks before Vite generates the production bundle. A successful Vite bundle alone is not sufficient if the TypeScript stage fails.

To preview the generated build:

```bash
npm run preview
```

# 15. Backend integration contract

The frontend is coupled to the backend's current REST and SSE contracts.

## Authentication

| Frontend action | Backend endpoint |
|---|---|
| Signup | `POST /api/v1/auth/signup` |
| Login | `POST /api/v1/auth/login` |
| Profile verification | `GET /api/v1/auth/me` |
| Google OAuth start | `GET /oauth2/authorization/google` |
| Google OAuth callback | `GET /login/oauth2/code/google` |

The login/signup response must contain a token field recognised by the API helper. Login currently checks `token`, `accessToken`, `access_token`, `jwt`, and `data.token`.

## Papers

| Frontend action | Backend endpoint |
|---|---|
| List papers | `GET /api/v1/papers` |
| Upload PDF | `POST /api/v1/papers?title=...` |
| Add text | `POST /api/v1/papers/{paperId}/text` |
| Delete paper | `DELETE /api/v1/papers/{paperId}` |
| List sections | `GET /api/v1/versions/{versionId}/sections` |
| Retrieve passage | `GET /api/v1/passage?versionId=...&ref=...` |

## Reviews

| Frontend action | Backend endpoint |
|---|---|
| Start review | `POST /api/v1/papers/{paperId}/reviews` |
| Get report | `GET /api/v1/reviews/{jobId}` |
| Get related work | `GET /api/v1/reviews/{jobId}/related` |
| Subscribe to progress | `GET /api/v1/reviews/{jobId}/stream` |

## Response and status expectations

- Signup returns `201 Created`.
- Login returns `200 OK`.
- Profile and list/read endpoints return `200 OK`.
- PDF upload returns `201 Created`.
- Review start returns `202 Accepted`.
- Paper delete returns `204 No Content`.
- Invalid/expired JWT returns `401 Unauthorized`.
- Ownership failures should not expose another user's paper or review.

Keep frontend types, helper parsers, and backend DTOs in sync when changing these contracts.

# 16. Deployment and static hosting

The frontend is a Vite-built static single-page application. The build output directory is:

```text
dist/
```

The frontend repository's README specifies:

```text
Build command: npm run build
Output directory: dist
Root directory in monorepo: reviewertwo-web
```

## SPA route fallback

Because the application uses `BrowserRouter`, the hosting platform must serve `index.html` for client-side routes that are not physical files. Configure a static-hosting rewrite:

```text
/* /index.html 200
```

This is needed for direct navigation and refresh on routes such as:

```text
/papers
/papers/{paperId}
/reviews/{jobId}
/oauth2/callback
```

For Cloudflare Pages, the rewrite can be placed in:

```text
public/_redirects
```

For other hosts, configure the equivalent SPA fallback in the hosting dashboard or deployment configuration.

## Hosted frontend and CORS

When the deployed browser directly calls Cloud Run, the backend must allow the exact frontend origin. For example, if the frontend is hosted at `https://your-frontend.example`, configure that exact origin in the backend's allowed-origin settings.

Do not use `*` as a shortcut when requests use bearer tokens or when a trusted-origin allowlist is expected.

## Vite proxy behavior

The Vite proxy in `vite.config.ts` forwards `/api` to `VITE_PROXY_TARGET`. It also makes SSE-specific adjustments:

- Detects requests accepting `text/event-stream`.
- Sets upstream `Accept-Encoding: identity`.
- Adds `Cache-Control: no-cache` and `X-Accel-Buffering: no` to SSE responses.
- Removes content-encoding from SSE responses to reduce buffering/streaming issues.

The Vite proxy is a development-server feature. It is not automatically present in the static production build. A hosted frontend that uses direct API requests needs backend CORS configured correctly.

# 17. Troubleshooting

## 17.1 Frontend cannot reach the backend

Check:

1. Is the backend running?
2. Is the configured `VITE_PROXY_TARGET` correct?
3. Is the backend listening on port `8077` locally?
4. Did you restart Vite after changing environment variables?
5. Is the browser requesting a relative `/api/...` URL or a direct Cloud Run URL as expected?

The API helper converts fetch-level network failures into a message indicating that the API may be unreachable.

## 17.2 CORS error in browser

If the browser calls Cloud Run directly, verify:

- The browser `Origin` is the exact deployed frontend origin.
- Backend `APP_FRONTEND_URL` and extra allowed origins are correct.
- The OPTIONS preflight response includes `Access-Control-Allow-Origin`.
- `Authorization` and `Content-Type` are allowed request headers.
- The backend CORS configuration is actually attached to the active Spring Security filter chain.

An HTTP 200 OPTIONS response without `Access-Control-Allow-Origin` is not a successful CORS preflight.

For local development, prefer the documented Vite proxy mode to avoid unnecessary cross-origin requests.

## 17.3 Google OAuth redirect mismatch

Verify that:

- `VITE_OAUTH_BASE_URL` points to the intended backend.
- The backend OAuth callback URI is registered exactly in Google Cloud Console.
- Backend `APP_FRONTEND_URL` points to the actual frontend origin.
- The frontend `/oauth2/callback` route is available on the deployed static host.
- The backend honors forwarded HTTPS headers behind Cloud Run.

## 17.4 OAuth callback returns to a 404 page

The frontend host must apply the SPA fallback to `/index.html`. Confirm that `/oauth2/callback` works when opened directly or refreshed.

## 17.5 JWT works locally but not against production

Local and production backend environments may use different JWT signing secrets. A token issued by one environment will not validate in another unless the signing configuration is intentionally shared. Sign in again against the target environment.

## 17.6 SSE stream disconnects

The hook retries the stream up to five times with bounded backoff and resumes using the last event ID. A disconnect does not necessarily mean the review failed. Refresh the report endpoint to recover the persisted job state.

## 17.7 TypeScript build error

Run:

```bash
npx tsc -b
```

Resolve missing exports, type mismatches, and invalid imports before relying on a successful Vite output. Then run:

```bash
npm run build
npm run lint
```

# 18. Security considerations

- `localStorage` is accessible to JavaScript executing on the origin. Protect the frontend against cross-site scripting (XSS) and avoid rendering untrusted HTML.
- Never log or display JWT values.
- Never put backend API secrets in Vite environment variables.
- Clear the JWT on logout and when the backend returns 401, as the API helper currently does.
- Continue to enforce ownership and authorization on the backend; hiding UI elements is not authorization.
- Use HTTPS for deployed frontend and API.
- Keep OAuth redirect origins and API origins restricted to known environments.
- Clear the OAuth fragment promptly after reading it.
- Treat uploaded manuscript content and model-generated output as untrusted data.
- Avoid using `dangerouslySetInnerHTML` for manuscript text or LLM output unless it is strictly sanitised.
- Keep detailed server errors out of public-facing UI unless they are safe and useful to expose.

# 19. Known implementation constraints

These describe the inspected frontend implementation and its integration assumptions.

## JWT stored in localStorage

The token is stored in `localStorage` under `rt_token`. This is straightforward for a bearer-token SPA but increases the impact of an XSS vulnerability. An HttpOnly cookie/BFF architecture could reduce JavaScript token exposure but would require coordinated backend changes.

## API base URL fallback

The frontend has a hard-coded production Cloud Run API fallback in `api.ts` and OAuth helper fallback in `oauthHelpers.ts`. Prefer explicit environment configuration for each deployment target to avoid accidentally sending a local build to production.

## SSE is fetch-based

The fetch-based stream is intentional because the request needs an Authorization header. Replacing it with native `EventSource` would require a different authentication design.

## SSE state is not durable frontend storage

The frontend tracks stream events in hook state. The backend's event history is also in memory. The persisted report endpoint should be treated as the authoritative source after reconnects, refreshes, or instance changes.

## Local proxy is not production routing

Vite's proxy only exists while the Vite dev server runs. Static production hosting must use a direct API URL or an explicitly configured hosting-layer proxy.

## Backend is authoritative

The frontend may perform input checks for usability, but backend validation, ownership checks, review eligibility, upload limits, and job state transitions are authoritative.

# 20. Potential improvements

The following are suggested future improvements, not claims that they already exist:

- Add automated component and page tests with React Testing Library.
- Add end-to-end tests for signup, login, upload, review, and OAuth callback.
- Add a shared typed API schema generated from backend OpenAPI.
- Add stronger runtime response validation for API payloads.
- Add accessibility audits for dialogs, tables, status announcements, and keyboard navigation.
- Add explicit retry controls for recoverable API errors.
- Add report export and print-friendly layouts.
- Add pagination, filtering, and sorting for larger paper libraries.
- Add review history and comparison across manuscript versions.
- Add a robust frontend telemetry strategy that excludes tokens and manuscript contents.
- Consider a backend-for-frontend or HttpOnly-cookie session design if the threat model requires it.

---

## Related links

- [ReviewTwo repository](https://github.com/Shashank07-debug/ReviewTwo)
- [Frontend source directory](https://github.com/Shashank07-debug/ReviewTwo/tree/main/reviewertwo-web)
- [Backend source directory](https://github.com/Shashank07-debug/ReviewTwo/tree/main/reviewertwo-api)
- [Production API](https://reviewertwo-api-44836213961.asia-south1.run.app)
- [React documentation](https://react.dev/)
- [TypeScript documentation](https://www.typescriptlang.org/docs/)
- [Vite documentation](https://vite.dev/guide/)
- [React Router documentation](https://reactrouter.com/)
- [MDN Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API)
- [MDN Server-Sent Events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)

---

## License

Refer to the root repository's license, if present, for redistribution and reuse terms.
