# ReviewerTwo API — Backend

> **ReviewerTwo** is an AI-assisted academic manuscript evaluation backend. It accepts research-paper PDFs or pasted text, extracts and structures manuscript content, starts asynchronous simulated peer-review jobs, evaluates the manuscript through specialised reviewer roles, retrieves related scholarly work, produces a consolidated meta-review, and streams progress to authenticated clients.

**Repository:** [Shashank07-debug/ReviewTwo](https://github.com/Shashank07-debug/ReviewTwo)  
**Backend directory:** `reviewertwo-api/`  
**Backend framework:** Spring Boot 4.0.0  
**Java:** 21  
**Local API port used by the current setup:** `8077`

> **Important research disclaimer:** ReviewerTwo produces an AI-simulated review to help authors inspect and improve a manuscript. It is not a substitute for qualified human peer review, editorial assessment, or a publication decision. The API report includes the disclaimer: `Simulated review. Not a substitute for human peer review.`

---

## Table of contents

1. [What the backend does](#1-what-the-backend-does)
2. [Feature overview](#2-feature-overview)
3. [Technology stack](#3-technology-stack)
4. [System architecture](#4-system-architecture)
5. [Backend package structure](#5-backend-package-structure)
6. [Core workflows](#6-core-workflows)
7. [Authentication and authorization](#7-authentication-and-authorization)
8. [Paper ingestion and PDF processing](#8-paper-ingestion-and-pdf-processing)
9. [Review orchestration and reviewer pipeline](#9-review-orchestration-and-reviewer-pipeline)
10. [Related-work discovery and novelty support](#10-related-work-discovery-and-novelty-support)
11. [Meta-review and report generation](#11-meta-review-and-report-generation)
12. [Real-time progress with Server-Sent Events](#12-real-time-progress-with-server-sent-events)
13. [REST API reference](#13-rest-api-reference)
14. [Data model](#14-data-model)
15. [Configuration](#15-configuration)
16. [Run locally](#16-run-locally)
17. [Build and test](#17-build-and-test)
18. [Postman testing workflow](#18-postman-testing-workflow)
19. [Deployment notes](#19-deployment-notes)
20. [Operational considerations and limitations](#20-operational-considerations-and-limitations)
21. [Security considerations](#21-security-considerations)
22. [Roadmap ideas](#22-roadmap-ideas)

---

# 1. What the backend does

The backend is the application and domain layer behind the ReviewerTwo web client. It exposes versioned REST endpoints under `/api/v1`, authenticates users with JWT bearer tokens, manages paper ownership and manuscript versions, extracts content from PDFs, and coordinates review jobs.

A typical user journey is:

1. A researcher signs up or logs in.
2. The backend issues a signed JWT and returns the user's profile.
3. The client uploads a PDF or submits manuscript text.
4. The backend extracts page text, detects manuscript sections, and persists the paper version and extracted content.
5. The researcher starts a review for a paper whose latest version is ready.
6. The API returns `202 Accepted` with a review `jobId`.
7. Three reviewer roles execute asynchronously: `METHODS`, `NOVELTY`, and `WRITING`.
8. Related-work discovery runs alongside reviewer execution. The novelty reviewer waits for this context for a bounded period.
9. A meta-review aggregates the reviewer results and produces an overall verdict and prioritised fixes.
10. The client receives progress through an authenticated Server-Sent Events stream and can retrieve the completed report through REST.

The backend owns authentication, persistence, validation, document processing, AI calls, scholarly search integration, review lifecycle management, and event publication. The frontend is responsible for rendering the returned data and managing the user experience.

# 2. Feature overview

| Capability | Backend behavior |
|---|---|
| Local authentication | Signup, login, BCrypt password hashing, JWT issuance |
| Google OAuth2 | Spring Security OAuth2 login and frontend redirect with JWT |
| User profile | Resolve authenticated user from JWT subject |
| Paper library | Create, list, and delete papers belonging to a user |
| Paper versions | Maintain version history for a paper |
| PDF ingestion | Validate PDF upload and extract text page by page |
| Text ingestion | Add pasted manuscript text as a new version |
| Section detection | Detect headings and split extracted text into ordered sections |
| Passage lookup | Return source text for a section reference and version |
| Review jobs | Create a job and initialise reviewer records |
| Specialised review | Methods, novelty, and writing evaluations |
| Related work | Search Semantic Scholar and associate candidate papers with extracted claims |
| Meta-review | Consolidate reviewer results, verdict, notes, and fixes |
| Live progress | Publish named SSE events with event IDs and replay support |
| API documentation | Springdoc OpenAPI dependency is included |
| Health/metrics | Spring Boot Actuator and Prometheus registry dependencies are included |

## Review roles

The active reviewer set is declared in `ReviewJobService`:

| Reviewer | Primary focus |
|---|---|
| `METHODS` | Research methodology, technical design, experimental setup, reproducibility, and methodological clarity |
| `NOVELTY` | Research claims, contribution differentiation, and related-work context |
| `WRITING` | Manuscript structure, clarity, presentation, and academic writing quality |

The detailed evaluation criteria and prompts are maintained in `RubricPrompts`. Reviewer outputs include a score, strengths, weaknesses, and questions. The novelty reviewer can also receive claim and related-paper context and may attach a confidence note if related-work discovery is unavailable.

# 3. Technology stack

The following technologies are confirmed by the backend Maven project and source files.

| Layer | Technology | Purpose |
|---|---|---|
| Language | Java 21 | Backend implementation |
| Framework | Spring Boot 4.0.0 | Application runtime and dependency management |
| Build | Apache Maven + Maven Wrapper | Build and dependency management |
| Web | Spring MVC (`spring-boot-starter-webmvc`) | REST controllers and multipart requests |
| Security | Spring Security | Authentication and endpoint protection |
| Token security | Spring Security OAuth2 Resource Server + Nimbus JOSE JWT | JWT bearer validation and signing |
| OAuth | Spring Security OAuth2 Client | Google OAuth2 login |
| Persistence | Spring Data JPA / Hibernate | Relational persistence |
| Database driver | PostgreSQL JDBC | PostgreSQL connectivity |
| Schema migrations | Flyway + PostgreSQL Flyway module | Database migration management |
| PDF processing | Apache PDFBox 3.0.5 | PDF text extraction |
| AI integration | Spring AI 2.0.3 | Google GenAI chat integration |
| Scholarly search | Semantic Scholar Graph API | Related-paper discovery |
| Streaming | Spring MVC `SseEmitter` | Server-Sent Events |
| Cache / data integration | Spring Data Redis dependency | Redis integration support |
| Messaging integration | Spring Kafka dependency | Kafka integration support |
| Observability | Spring Boot Actuator, Micrometer Prometheus registry | Health and metrics endpoints |
| API docs | Springdoc OpenAPI WebMVC UI | API documentation UI |
| Container | Docker, Eclipse Temurin 21 JRE | Containerised runtime |

### Important implementation detail: current review execution

The project includes Spring Kafka dependencies, but the current `ReviewRunner` source explicitly describes itself as an **in-process stand-in for Kafka consumers**. It uses `Executors.newVirtualThreadPerTaskExecutor()` to submit review and related-work tasks. Do not assume that review jobs are currently consumed from Kafka merely because the Kafka dependency exists.

# 4. System architecture

```mermaid
flowchart TB
    Client["React / TypeScript frontend or API client"]
    Security["Spring Security filter chain<br/>JWT validation and OAuth2"]
    Controllers["REST controllers<br/>/api/v1"]
    Auth["AuthService + JwtService"]
    Paper["PaperService"]
    Extract["PdfTextExtractor<br/>PDFBox"]
    Sections["SectionDetector"]
    Runner["ReviewRunner<br/>Virtual-thread executor"]
    Job["ReviewJobService"]
    Reviewer["ReviewerService<br/>METHODS / NOVELTY / WRITING"]
    Related["RelatedWorkService"]
    Scholar["SemanticScholarClient"]
    LLM["LlmGateway<br/>Spring AI ChatClient"]
    Meta["MetaReviewService"]
    Publisher["ProgressPublisher<br/>SSE + event replay"]
    DB[("PostgreSQL<br/>JPA entities and repositories")]
    Files[("LocalFileStore<br/>filesystem")]
    Browser["SSE client"]

    Client --> Security --> Controllers
    Controllers --> Auth
    Controllers --> Paper
    Paper --> Extract --> Sections
    Paper --> DB
    Paper --> Files
    Auth --> DB
    Auth --> LLM
    Controllers --> Job
    Job --> DB
    Controllers --> Runner
    Runner --> Reviewer
    Runner --> Related
    Reviewer --> LLM
    Reviewer --> DB
    Reviewer --> Meta
    Related --> Scholar
    Related --> LLM
    Related --> DB
    Meta --> LLM
    Meta --> DB
    Reviewer --> Publisher
    Related --> Publisher
    Meta --> Publisher
    Publisher --> Browser
    Controllers --> Publisher
```

## Main architectural responsibilities

- **Controllers** expose HTTP routes and bind authenticated principals, path variables, query parameters, and request bodies.
- **Services** implement domain operations and coordinate repository, AI, document, and external API calls.
- **Repositories** provide persistence operations for JPA entities.
- **Entities** represent users, papers, versions, pages, sections, review jobs, reviewer results, claims, related papers, and meta-review records.
- **DTOs** define the request and response shapes exposed by the API.
- **Security configuration** handles JWT verification, public endpoints, protected routes, OAuth2 login, and CORS.
- **ProgressPublisher** maintains per-job SSE channels and event history for connected clients.

# 5. Backend package structure

The backend source root is:

`src/main/java/com/reviewertwo/reviewertwo_api/`

```text
reviewertwo-api/
├── .mvn/
├── src/
│   ├── main/
│   │   └── java/com/reviewertwo/reviewertwo_api/
│   │       ├── config/
│   │       │   ├── SchedulingConfig.java
│   │       │   ├── SecurityBeansConfig.java
│   │       │   ├── SecurityConfig.java
│   │       │   └── SseAuthConfig.java
│   │       ├── controller/
│   │       │   ├── AuthController.java
│   │       │   ├── PaperController.java
│   │       │   ├── ReviewController.java
│   │       │   └── SseController.java
│   │       ├── dto/
│   │       │   ├── request/
│   │       │   └── response/
│   │       ├── entity/
│   │       ├── enums/
│   │       ├── exception/
│   │       │   └── GlobalExceptionHandler.java
│   │       ├── repository/
│   │       ├── security/
│   │       │   └── OAuth2LoginSuccessHandler.java
│   │       ├── service/
│   │       │   ├── AuthService.java
│   │       │   ├── FileStore.java
│   │       │   ├── JwtService.java
│   │       │   ├── LlmGateway.java
│   │       │   ├── LocalFileStore.java
│   │       │   ├── MetaReviewService.java
│   │       │   ├── PaperService.java
│   │       │   ├── PdfTextExtractor.java
│   │       │   ├── ProgressPublisher.java
│   │       │   ├── RelatedWorkService.java
│   │       │   ├── ReviewJobService.java
│   │       │   ├── ReviewRunner.java
│   │       │   ├── ReviewerService.java
│   │       │   ├── RubricPrompts.java
│   │       │   ├── SectionDetector.java
│   │       │   ├── SemanticScholarClient.java
│   │       │   ├── TimeoutSweeper.java
│   │       │   └── WeaknessValidator.java
│   │       └── ReviewertwoApiApplication.java
│   └── test/
├── Dockerfile
├── mvnw
├── mvnw.cmd
└── pom.xml
```

The exact list of request/response DTOs, entities, enums, and repositories is available in their corresponding package directories. The key classes are described below.

| Class | Responsibility |
|---|---|
| `AuthController` | Signup, login, and current-user profile routes |
| `PaperController` | PDF upload, pasted text, paper listing, section listing, passage lookup, deletion |
| `ReviewController` | Start a review, retrieve a report, retrieve related-work data |
| `SseController` | Subscribe to a review job's event stream |
| `AuthService` | User registration, login, OAuth user association, profile lookup |
| `JwtService` | Issue signed JWTs with issuer, subject, email, issued-at, and expiry claims |
| `PaperService` | Validate uploads, persist versions, ingest pages and sections, enforce ownership |
| `PdfTextExtractor` | Extract text from PDFs page by page using PDFBox |
| `SectionDetector` | Detect manuscript headings and create ordered sections |
| `ReviewJobService` | Validate review eligibility, create job, initialise reviewer records, assemble report |
| `ReviewRunner` | Execute reviewer and related-work tasks asynchronously in-process |
| `ReviewerService` | Execute role-specific AI review, validate output, persist results |
| `RelatedWorkService` | Extract claims, search related papers, persist claim-to-paper associations |
| `SemanticScholarClient` | Call Semantic Scholar search API with retry and circuit-breaker behavior |
| `MetaReviewService` | Aggregate reviewer outputs and produce a verdict and fixes |
| `LlmGateway` | Central Spring AI `ChatClient` abstraction |
| `ProgressPublisher` | Publish, replay, and heartbeat SSE events |
| `WeaknessValidator` | Validate and normalise reviewer weakness records |
| `LocalFileStore` | Save, read, and delete uploaded files on the local filesystem |

# 6. Core workflows

## 6.1 User signup and login

1. The client sends user details to the public auth endpoint.
2. `AuthService` normalises the email address.
3. Signup checks whether the email already exists.
4. Passwords are encoded with Spring Security's BCrypt password encoder.
5. `JwtService` creates a signed JWT.
6. The API returns the token, expiry timestamp, and public user profile.

## 6.2 Upload and ingestion

1. The authenticated client submits `title` and `file` as multipart form data.
2. `PaperService` validates that the file exists and is not empty.
3. The backend enforces a 20 MiB application-level upload limit and checks the `%PDF-` file signature.
4. `PdfTextExtractor` opens the document with PDFBox and extracts text one page at a time.
5. `SectionDetector` scans extracted lines for likely manuscript headings.
6. The backend persists the paper, version, page text, and detected sections.
7. The version is marked `READY` if useful text and sections are available.
8. The upload response returns paper ID, version ID, status, and section count.

### Pasted-text fallback

If the PDF contains too little extractable text, the upload response can indicate a failed version with `NO_TEXT`. The paper is retained so that the user can submit text through:

`POST /api/v1/papers/{paperId}/text`

The pasted text becomes a new paper version and goes through the section-ingestion pipeline.

## 6.3 Start a review

1. The client submits a review-start request for a paper.
2. `ReviewJobService` verifies paper ownership.
3. It loads the latest version and checks that its status is `READY`.
4. It enforces the configured daily review cap (default in the service constructor: 10 jobs per user per 24-hour lookback).
5. It creates a review job and initial reviewer records for `METHODS`, `NOVELTY`, and `WRITING`.
6. The controller schedules related-work discovery and reviewer execution using `ReviewRunner`.
7. The API immediately returns `202 Accepted` with `jobId` and `REVIEWING`.

The request does not wait for the full AI review to finish.

# 7. Authentication and authorization

## 7.1 Local authentication

The local account flow uses:

- Email/password signup.
- Email/password login.
- BCrypt password hashing.
- Signed JWT bearer tokens.
- Authenticated profile lookup.

The email is trimmed and normalised to lowercase before lookup and persistence. Duplicate registration returns HTTP `409 Conflict`. Invalid login credentials return HTTP `401 Unauthorized` with a generic invalid-credentials message.

### Signup

`POST /api/v1/auth/signup`

Request:

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "replace-with-a-strong-password"
}
```

Response (`201 Created`):

```json
{
  "token": "<jwt>",
  "expiresAt": "2026-12-03T19:20:35.105829200Z",
  "user": {
    "id": "<uuid>",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "provider": "LOCAL"
  }
}
```

### Login

`POST /api/v1/auth/login`

Request:

```json
{
  "email": "jane@example.com",
  "password": "replace-with-a-strong-password"
}
```

Response (`200 OK`) uses the same response shape as signup.

### Current user

`GET /api/v1/auth/me`

Header:

```http
Authorization: Bearer <jwt>
```

Response:

```json
{
  "id": "<uuid>",
  "name": "Jane Doe",
  "email": "jane@example.com",
  "provider": "LOCAL"
}
```

## 7.2 JWT implementation

The current implementation uses HS256.

The JWT contains:

| Claim | Meaning |
|---|---|
| `iss` | `reviewertwo` |
| `sub` | User UUID |
| `iat` | Issued-at timestamp |
| `exp` | Expiry timestamp |
| `email` | User email |

The default token lifetime in `JwtService` is 12 hours, configurable with `app.security.jwt.ttl-hours`.

The signing secret is read from `app.security.jwt.secret`. `SecurityBeansConfig` rejects secrets shorter than 32 UTF-8 bytes. The same secret must be configured consistently across backend instances that need to validate one another's tokens.

## 7.3 Protected endpoints

The security filter chain permits the local signup and login routes, OAuth routes, health endpoints, and the configured evaluation path. Other routes require authentication. Controllers obtain the authenticated JWT principal and use its `sub` claim as the user UUID.

Paper and review service methods perform ownership-scoped lookups. A valid token alone does not grant access to another user's paper or review.

## 7.4 Google OAuth2

The backend includes Spring Security OAuth2 Client support and an `OAuth2LoginSuccessHandler`.

High-level flow:

1. Browser navigates to `/oauth2/authorization/google`.
2. Spring Security redirects to Google.
3. Google returns to the backend callback `/login/oauth2/code/google`.
4. The success handler resolves/creates the application user and issues the application's JWT.
5. The backend redirects to the frontend callback with the JWT in the URL fragment:

```text
{APP_FRONTEND_URL}/oauth2/callback#token=<JWT>
```

The frontend must read the fragment, remove it from the visible URL, store the token under its expected session key, and call `/api/v1/auth/me`.

The Google provider callback URI must be registered exactly in Google Cloud Console. Keep the Google client secret and JWT signing secret on the backend only.

# 8. Paper ingestion and PDF processing

## 8.1 Upload contract

`POST /api/v1/papers`

Content type: `multipart/form-data`

| Form field | Type | Required | Description |
|---|---|---:|---|
| `title` | Text | Yes | Paper display title |
| `file` | File | Yes | Manuscript PDF |

Successful response (`201 Created`):

```json
{
  "paperId": "<paper-uuid>",
  "versionId": "<version-uuid>",
  "status": "READY",
  "sections": 29,
  "errorCode": null,
  "message": null
}
```

The section count depends on the submitted manuscript; `29` is an observed sample, not a fixed value.

## 8.2 Validation and extraction limits

The current `PaperService` and `PdfTextExtractor` enforce these defaults:

| Constraint | Current value |
|---|---:|
| Maximum PDF upload size in `PaperService` | 20 MiB |
| Maximum number of pages | 100 |
| Maximum extracted characters | 550,000 |
| Minimum extracted text before `NO_TEXT` fallback | 500 characters |
| Maximum section body chunk | 12,000 characters (section detector split limit) |

The page and character limits are configurable through `app.ingest.max-pages` and `app.ingest.max-chars`, with defaults of 100 and 550000 respectively.

The PDF extractor uses PDFBox's `PDFTextStripper` with positional sorting enabled. This is text extraction, not OCR. Image-only or scanned PDFs may therefore produce little or no extractable text and may require the pasted-text fallback or a future OCR integration.

## 8.3 Section detection

`SectionDetector` scans the extracted page text line by line. It recognises common academic headings, including:

- Abstract
- Introduction
- Related Work(s)
- Background
- Preliminaries
- Methods / Methodology
- Approach
- Experiments / Experimental Setup
- Evaluation
- Results / Results and Discussion
- Discussion
- Limitations
- Conclusion / Future Work
- References / Bibliography

The detector tracks each section's reference, heading, starting page, and text. It also has logic for numbered headings, list-item rejection, duplicate section references, and splitting long sections.

If no headings are detected, the detector falls back to a single `Body` section containing the extracted paper text.

## 8.4 Section response

`GET /api/v1/versions/{versionId}/sections`

Example:

```json
[
  {
    "ord": 1,
    "ref": "Abstract",
    "heading": "Abstract",
    "pageStart": 1,
    "chars": 1800
  },
  {
    "ord": 2,
    "ref": "1",
    "heading": "Introduction",
    "pageStart": 1,
    "chars": 3540
  }
]
```

The values above are illustrative observed output. The actual section count, headings, pages, and character lengths depend on the uploaded manuscript.

## 8.5 Passage evidence lookup

`GET /api/v1/passage?versionId={versionId}&ref={ref}`

Example:

```json
{
  "heading": "Overall Result Interpretation",
  "page": 16,
  "text": "However, to make it viable for deployment, extensive evaluations are still necessary..."
}
```

The passage endpoint returns extracted source text for the requested section reference and version. This gives the frontend a way to display manuscript context alongside review feedback.

# 9. Review orchestration and reviewer pipeline

## 9.1 Job creation

`ReviewJobService.start(...)` performs the following checks before creating a job:

- The paper exists and belongs to the authenticated user.
- The paper has a latest version.
- The latest version is `READY`.
- The user has not exceeded the daily review cap.

The active reviewer records are created for:

```text
METHODS
NOVELTY
WRITING
```

The controller returns a `202 Accepted` response:

```json
{
  "jobId": "<job-uuid>",
  "status": "REVIEWING"
}
```

## 9.2 Asynchronous execution

`ReviewRunner` uses a virtual-thread-per-task executor. It submits:

- One related-work task for the job.
- One independent task for each reviewer record.

The LLM calls are not held inside a long-running database transaction. Reviewer execution claims a pending reviewer record by transitioning it to running, loads the manuscript context, builds the role-specific prompt, calls the LLM gateway, validates the result, and persists the output.

## 9.3 Reviewer output

A reviewer result contains the reviewer type, status, score, strengths, weaknesses, questions, and optional confidence/error information.

Observed report structure:

```json
{
  "reviewer": "METHODS",
  "status": "DONE",
  "score": 4,
  "strengths": [
    "Clear specification of the research design.",
    "Reproducibility considerations are described."
  ],
  "weaknesses": [],
  "questions": []
}
```

The score range and exact weakness object schema should be taken from `ReviewSchemas` and the DTO definitions in the current source tree. Do not infer a score scale from one sample response.

## 9.4 Validation and retry

Reviewer output is parsed against structured schemas in `ReviewSchemas`. The service has retry behavior for malformed model output and uses `WeaknessValidator` to validate/normalise weakness entries before persistence.

The novelty reviewer waits for related-work discovery for a bounded period. The default wait in `ReviewerService` is 45 seconds, configurable through `app.review.novelty-wait-seconds`. If related-work discovery is unavailable or times out, the novelty result receives a lower-confidence note rather than pretending the related-work evidence was successfully checked.

## 9.5 Job completion

The job lifecycle is coordinated as reviewer tasks finish. Once the reviewer work is settled, the meta-review stage runs and the job transitions to a terminal state. The report endpoint is the source of truth for the current job status and persisted results.

# 10. Related-work discovery and novelty support

The backend includes `RelatedWorkService` and `SemanticScholarClient`.

The Semantic Scholar client uses the Graph API search route:

```text
GET https://api.semanticscholar.org/graph/v1/paper/search
```

The client requests paper fields including:

- `paperId`
- `title`
- `year`
- `venue`
- `url`
- `citationCount`
- `abstract`

The implementation requests up to eight candidates per search query. The related-work service limits processing to a maximum of five extracted claims and up to three related-paper candidates per claim (as declared in its current source).

## Resilience behavior

`SemanticScholarClient` currently includes:

- Connection timeout: 5 seconds.
- Read timeout: 10 seconds.
- Up to three attempts.
- Backoff between attempts.
- A simple circuit-breaker behavior that opens after three consecutive failures for 60 seconds.
- Optional API key via `app.semantic-scholar.api-key`.
- Configurable base URL via `app.semantic-scholar.base-url`.

When related-work discovery fails, the system can still produce reviewer feedback, but the novelty assessment must communicate reduced confidence. The service should not claim that novelty has been independently verified if the external search source was unavailable.

## Claim-to-paper mapping

The related-work output contains a status and a list of claims. Each claim includes an identifier, claim text, and associated paper references.

Example shape:

```json
{
  "status": "DONE",
  "claims": [
    {
      "claimId": "c1",
      "claim": "We present a privacy-aware hybrid architecture...",
      "papers": [
        { "id": "P1" }
      ]
    }
  ]
}
```

The full response also contains related-paper metadata defined by `ClaimDto`, `RelatedPaperDto`, and related DTO classes. Use the DTO definitions as the canonical schema.

# 11. Meta-review and report generation

`MetaReviewService` consolidates completed reviewer results. It prepares a structured view of reviewer scores, strengths, and weaknesses, identifies missing or failed reviewers, and asks the LLM gateway for a final meta-review.

The meta-review contains an overall verdict, a note, and prioritised fixes. Weakness identifiers are used to connect the consolidated recommendations to the underlying reviewer findings. If the LLM output cannot be parsed or validated, the service has a fallback path based on the available reviewer results.

The final report is retrieved through:

`GET /api/v1/reviews/{jobId}`

Example (abridged):

```json
{
  "jobId": "<job-uuid>",
  "status": "COMPLETED",
  "version": 1,
  "disclaimer": "Simulated review. Not a substitute for human peer review.",
  "reviewers": [
    {
      "reviewer": "METHODS",
      "status": "DONE",
      "score": 4,
      "strengths": [],
      "weaknesses": [],
      "questions": []
    }
  ]
}
```

The actual report includes the complete reviewer outputs and the meta-review/related-work information represented by `ReportResponse` and its nested DTOs. The abridged example is not a complete schema.

# 12. Real-time progress with Server-Sent Events

The backend streams review progress using Spring MVC `SseEmitter`.

## 12.1 Stream endpoint

`GET /api/v1/reviews/{jobId}/stream`

Headers:

```http
Authorization: Bearer <jwt>
Accept: text/event-stream
Last-Event-ID: 12
```

`Last-Event-ID` is optional. The stream endpoint verifies that the requested job belongs to the authenticated user before subscribing.

## 12.2 Event types

| Event name | Observed payload fields | Meaning |
|---|---|---|
| `reviewer_started` | `jobId`, `reviewer` | A reviewer has started |
| `reviewer_done` | `jobId`, `reviewer`, `score`, `status` | A reviewer has completed or failed |
| `related_done` | `jobId`, `count`, `status` | Related-work discovery has finished |
| `meta_done` | `jobId`, `verdict` | Meta-review stage has reached its terminal event |

Example SSE frame:

```text
id: 12
event: reviewer_done
data: {"jobId":"<job-uuid>","reviewer":"METHODS","score":4,"status":"DONE"}

```

## 12.3 Replay, heartbeat, and cleanup

`ProgressPublisher` maintains a channel per job with:

- Monotonically increasing event IDs.
- An in-memory event history capped at 100 events.
- A set of active `SseEmitter` subscribers.
- Replay of events whose IDs are greater than the supplied `Last-Event-ID`.
- Heartbeat events scheduled every 15 seconds.
- A 30-minute emitter timeout.
- Removal of completed, timed-out, or failed emitters.
- Delayed cleanup of terminal channels.

The replay history is held in application memory. It is not a durable distributed event log. A process restart or a request routed to a different instance may not have the previous instance's in-memory event history. The report endpoint should therefore be used to recover the authoritative persisted review state.

## 12.4 Client reconnection

The frontend can reconnect using the most recently received event ID in `Last-Event-ID`. If the stream is interrupted, it should reconnect with bounded retry/backoff and then refresh the report endpoint when a terminal event is received or when the job may already have completed.

# 13. REST API reference

**Local base URL:** `http://localhost:8077`  
**API prefix:** `/api/v1`

All routes below are implemented by the current controllers. Unless stated otherwise, endpoints require:

```http
Authorization: Bearer <jwt>
```

## 13.1 Authentication

| Method | Endpoint | Auth required | Success |
|---|---|---:|---|
| `POST` | `/api/v1/auth/signup` | No | `201 Created` |
| `POST` | `/api/v1/auth/login` | No | `200 OK` |
| `GET` | `/api/v1/auth/me` | Yes | `200 OK` |

## 13.2 Papers and manuscript content

| Method | Endpoint | Auth required | Purpose |
|---|---|---:|---|
| `POST` | `/api/v1/papers` | Yes | Upload PDF using multipart fields `title` and `file` |
| `POST` | `/api/v1/papers/{paperId}/text` | Yes | Add pasted text as a new version |
| `GET` | `/api/v1/papers` | Yes | List the authenticated user's papers |
| `GET` | `/api/v1/versions/{versionId}/sections` | Yes | List parsed sections for a version |
| `GET` | `/api/v1/passage?versionId={uuid}&ref={sectionRef}` | Yes | Retrieve extracted source passage |
| `DELETE` | `/api/v1/papers/{paperId}` | Yes | Delete a paper (`204 No Content`) |

### Add pasted text

`POST /api/v1/papers/{paperId}/text`

Content type: `application/json`

```json
{
  "text": "Paste the full manuscript text here..."
}
```

The request creates a new version for the owned paper and runs the normal ingestion/section-detection path.

## 13.3 Reviews

| Method | Endpoint | Auth required | Purpose |
|---|---|---:|---|
| `POST` | `/api/v1/papers/{paperId}/reviews` | Yes | Create a review job and start asynchronous work |
| `GET` | `/api/v1/reviews/{jobId}` | Yes | Retrieve the report and current job state |
| `GET` | `/api/v1/reviews/{jobId}/related` | Yes | Retrieve related-work/claim results |
| `GET` | `/api/v1/reviews/{jobId}/stream` | Yes | Subscribe to SSE progress |

### Start a review

`POST /api/v1/papers/{paperId}/reviews`

No request body is required in the current controller.

Response (`202 Accepted`):

```json
{
  "jobId": "<job-uuid>",
  "status": "REVIEWING"
}
```

### Retrieve report

`GET /api/v1/reviews/{jobId}`

Returns the report DTO with job status, reviewer results, disclaimer, and meta-review/claim information.

### Retrieve related-work results

`GET /api/v1/reviews/{jobId}/related`

Returns the `RelatedResponse` DTO for the requested job. Access is scoped to the authenticated user.

## 13.4 OAuth2 browser routes

These are Spring Security routes rather than `/api/v1` REST controller endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/oauth2/authorization/google` | Start Google OAuth2 login |
| `GET` | `/login/oauth2/code/google` | Google provider callback |

## 13.5 Health and observability

Spring Boot Actuator is included in the Maven dependencies. Health and metrics exposure depends on the active application configuration and deployment settings. The security configuration explicitly permits `/actuator/health/**`.

Do not expose all actuator endpoints publicly without reviewing their information disclosure and operational impact.

# 14. Data model

The following entity classes are present in the backend source. The diagram shows the main domain relationships; exact foreign-key constraints and column definitions are determined by the entity mappings and database migrations.

```mermaid
erDiagram
    USER ||--o{ PAPER : owns
    PAPER ||--o{ PAPER_VERSION : has
    PAPER_VERSION ||--o{ PAPER_PAGE : contains
    PAPER_VERSION ||--o{ PAPER_SECTION : contains
    PAPER_VERSION ||--o{ REVIEW_JOB : evaluated_in
    REVIEW_JOB ||--o{ REVIEW : has
    REVIEW_JOB ||--o{ CLAIM : extracts
    REVIEW_JOB ||--o{ RELATED_PAPER : discovers
    REVIEW_JOB ||--o| META_REVIEW : summarises

    USER {
        uuid id
        string name
        string email
        string password_hash
        string provider
    }
    PAPER {
        uuid id
        uuid user_id
        string title
        timestamp created_at
    }
    PAPER_VERSION {
        uuid id
        uuid paper_id
        int version_no
        string status
        string content_hash
        string storage_key
        string source_type
    }
    PAPER_PAGE {
        uuid id
        uuid version_id
        int page_no
        text content
    }
    PAPER_SECTION {
        uuid id
        uuid version_id
        int ord
        string ref
        string heading
        int page_start
        text content
    }
    REVIEW_JOB {
        uuid id
        uuid user_id
        uuid version_id
        string status
        int prompt_version
    }
    REVIEW {
        uuid id
        uuid job_id
        string reviewer_type
        string status
        int score
        json strengths
        json weaknesses
        json questions
    }
    CLAIM {
        uuid id
        uuid job_id
        string claim_id
        text claim
    }
    RELATED_PAPER {
        uuid id
        uuid job_id
        string external_paper_id
        string title
        string url
    }
    META_REVIEW {
        uuid id
        uuid job_id
        string verdict
        text note
        json fixes
    }
```

## Entity inventory

- `UserEntity`
- `PaperEntity`
- `PaperVersionEntity`
- `PaperPageEntity`
- `PaperSectionEntity`
- `ReviewJobEntity`
- `ReviewEntity`
- `ClaimEntity`
- `RelatedPaperEntity`
- `MetaReviewEntity`

## Enumerations

The source includes these domain enums:

- `AuthProvider`
- `VersionStatus`
- `JobStatus`
- `ReviewStatus`
- `ReviewerType`
- `RelatedStatus`

The enum values in the deployed database should be checked against the current enum definitions and migrations before writing data manually.

# 15. Configuration

The backend uses Spring property placeholders in its source. Configure actual values through environment variables or an external secret manager in deployed environments.

## 15.1 Properties explicitly referenced in source

| Spring property | Default / behavior | Purpose |
|---|---|---|
| `app.security.jwt.secret` | Required; minimum 32 UTF-8 bytes | HS256 JWT signing and verification secret |
| `app.security.jwt.ttl-hours` | `12` | JWT lifetime |
| `app.frontend-url` | Must be supplied for security redirect/CORS configuration | Frontend origin used by OAuth redirect and CORS allowlist |
| `app.cors.extra-origins` | Empty | Comma-separated additional CORS origins |
| `app.storage.local-dir` | `./data` | Root directory for `LocalFileStore` |
| `app.ingest.max-pages` | `100` | Maximum PDF page count |
| `app.ingest.max-chars` | `550000` | Maximum extracted text character count |
| `app.review.daily-cap` | `10` | Maximum review jobs per user in the preceding day |
| `app.review.novelty-wait-seconds` | `45` | Maximum wait for related-work status in novelty reviewer |
| `app.semantic-scholar.base-url` | `https://api.semanticscholar.org/graph/v1` | Semantic Scholar API base URL |
| `app.semantic-scholar.api-key` | Empty | Optional Semantic Scholar API key |

Spring's relaxed binding maps environment variables using uppercase underscore names. For example:

```text
app.security.jwt.secret       -> APP_SECURITY_JWT_SECRET
app.security.jwt.ttl-hours    -> APP_SECURITY_JWT_TTL_HOURS
app.frontend-url              -> APP_FRONTEND_URL
app.cors.extra-origins        -> APP_CORS_EXTRA_ORIGINS
app.storage.local-dir         -> APP_STORAGE_LOCAL_DIR
app.ingest.max-pages          -> APP_INGEST_MAX_PAGES
app.ingest.max-chars          -> APP_INGEST_MAX_CHARS
app.review.daily-cap          -> APP_REVIEW_DAILY_CAP
app.review.novelty-wait-seconds -> APP_REVIEW_NOVELTY_WAIT_SECONDS
app.semantic-scholar.base-url -> APP_SEMANTIC_SCHOLAR_BASE_URL
app.semantic-scholar.api-key  -> APP_SEMANTIC_SCHOLAR_API_KEY
```

## 15.2 Database configuration

The project includes Spring Data JPA, PostgreSQL JDBC, Flyway, and the Google Cloud SQL PostgreSQL socket factory. Supply the datasource URL, username, and password using the Spring Boot datasource properties appropriate to your environment.

Typical Spring Boot property names are:

```text
spring.datasource.url
spring.datasource.username
spring.datasource.password
```

The repository snapshot inspected for this README did not contain an `application.properties`, `application.yml`, or migration directory under `src/main/resources`. Therefore, do not treat any specific database URL, schema, migration naming convention, or production datasource variable name as confirmed by this README. Add the exact values from the deployment configuration before using this document as an operations runbook.

## 15.3 Google GenAI / Spring AI

The Maven project includes:

- `spring-ai-starter-model-google-genai`
- `spring-ai-starter-model-google-genai-embedding`

`LlmGateway` builds a Spring AI `ChatClient` and uses it for system/user prompt completions. The exact Google GenAI API-key and model property values should match the active Spring AI configuration in the deployment environment. The inspected source snapshot does not include an application properties file, so this README intentionally does not invent a model identifier or secret variable name.

Keep the provider key in a backend secret manager or backend-only environment variable. Never expose it through frontend `VITE_*` configuration.

# 16. Run locally

## Prerequisites

- Java 21 JDK.
- Git.
- Maven (optional when using the included Maven Wrapper).
- A PostgreSQL database configured for the application.
- Google GenAI credentials and model configuration for AI review calls.
- Network access to Semantic Scholar for related-work lookup.

Redis and Kafka dependencies are present in the Maven project. The current review runner uses in-process virtual threads rather than Kafka consumers. Whether Redis is required for a particular runtime profile depends on the active application configuration and code paths.

## Clone the repository

```bash
git clone https://github.com/Shashank07-debug/ReviewTwo.git
cd ReviewTwo/reviewertwo-api
```

## Configure runtime properties

Supply the required datasource, JWT, frontend-origin, and AI provider configuration using your local environment or an untracked local configuration file.

At minimum, the source requires a JWT secret and frontend URL. The database and Spring AI provider must also be configured for their respective functionality.

Example PowerShell environment setup (replace placeholder values locally; do not commit secrets):

```powershell
$env:APP_SECURITY_JWT_SECRET = "replace-with-at-least-32-random-bytes"
$env:APP_FRONTEND_URL = "http://localhost:5173"
$env:APP_CORS_EXTRA_ORIGINS = "http://localhost:5173"
$env:APP_STORAGE_LOCAL_DIR = "./data"
```

Set the datasource and Spring AI provider settings according to your local database and installed Spring AI configuration. Do not paste credentials into source control.

## Run with Maven Wrapper

Windows PowerShell:

```powershell
.\mvnw.cmd spring-boot:run
```

macOS / Linux:

```bash
chmod +x ./mvnw
./mvnw spring-boot:run
```

Or, if Maven is installed:

```bash
mvn spring-boot:run
```

The current local development setup uses:

```text
http://localhost:8077
```

If the server starts on a different port, inspect the configured `server.port` value and update the client accordingly.

# 17. Build and test

Run commands from `reviewertwo-api/`.

## Compile and package

Windows:

```powershell
.\mvnw.cmd clean package
```

macOS / Linux:

```bash
./mvnw clean package
```

Skip tests only when intentionally producing a quick local artifact:

```bash
./mvnw clean package -DskipTests
```

## Run tests

```bash
./mvnw test
```

The repository contains a test source tree and Testcontainers-related test dependencies for PostgreSQL and Kafka. Actual test coverage and external-service requirements should be checked in the test classes before running the suite in CI.

## Run the packaged JAR

```bash
java -jar target/reviewertwo-api-0.0.1-SNAPSHOT.jar
```

The exact JAR name follows the Maven artifact version.

# 18. Postman testing workflow

The following sequence mirrors the successful local API checks shown in the supplied Postman screenshots.

Set a Postman collection variable:

```text
baseUrl = http://localhost:8077
```

After login, store the returned `token` as a collection variable such as `token`, then set collection-level Bearer Token authorization to `{{token}}`.

## Recommended request sequence

| Step | Request | Expected result |
|---:|---|---|
| 1 | `POST {{baseUrl}}/api/v1/auth/signup` | `201 Created` for a new user |
| 2 | `POST {{baseUrl}}/api/v1/auth/login` | `200 OK`, JWT and user profile |
| 3 | `GET {{baseUrl}}/api/v1/auth/me` | `200 OK`, current profile |
| 4 | `POST {{baseUrl}}/api/v1/papers` | `201 Created`, paper and version IDs |
| 5 | `GET {{baseUrl}}/api/v1/papers` | `200 OK`, user's paper list |
| 6 | `GET {{baseUrl}}/api/v1/versions/{{versionId}}/sections` | `200 OK`, parsed sections |
| 7 | `POST {{baseUrl}}/api/v1/papers/{{paperId}}/reviews` | `202 Accepted`, job ID |
| 8 | `GET {{baseUrl}}/api/v1/reviews/{{jobId}}/stream` | SSE progress stream |
| 9 | `GET {{baseUrl}}/api/v1/reviews/{{jobId}}` | `200 OK`, report |
| 10 | `GET {{baseUrl}}/api/v1/reviews/{{jobId}}/related` | `200 OK`, related work |
| 11 | `GET {{baseUrl}}/api/v1/passage?versionId={{versionId}}&ref=Abstract` | `200 OK`, source passage |
| 12 | `DELETE {{baseUrl}}/api/v1/papers/{{paperId}}` | `204 No Content` |

## Signup body

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "use-a-strong-test-password"
}
```

## Login body

```json
{
  "email": "jane@example.com",
  "password": "use-the-same-test-password"
}
```

## Upload request

Use `form-data`:

| Key | Type | Value |
|---|---|---|
| `title` | Text | `Example Research Paper` |
| `file` | File | Select a valid PDF |

Do not manually set the multipart `Content-Type` header in Postman; allow Postman to generate the boundary.

## Start review

```http
POST {{baseUrl}}/api/v1/papers/{{paperId}}/reviews
Authorization: Bearer {{token}}
```

No body is required by the current controller.

## Retrieve a passage

```http
GET {{baseUrl}}/api/v1/passage?versionId={{versionId}}&ref=Abstract
Authorization: Bearer {{token}}
```

Use a section `ref` returned by the sections endpoint.

# 19. Deployment notes

## Docker

The backend includes a multi-stage Dockerfile:

1. Build stage uses Maven 3.9 with Eclipse Temurin 21.
2. Dependencies are downloaded and the application is packaged.
3. Runtime stage uses Eclipse Temurin 21 JRE.
4. The application runs as a non-root `appuser`.
5. The container exposes port `8080`.
6. `JAVA_TOOL_OPTIONS` sets `-XX:MaxRAMPercentage=75`.

Build the image from the backend directory:

```bash
docker build -t reviewertwo-api:local .
```

Run it with the required runtime environment and port mapping:

```bash
docker run --rm -p 8077:8080 \
  -e APP_FRONTEND_URL="http://localhost:5173" \
  -e APP_SECURITY_JWT_SECRET="replace-with-a-secure-secret-of-32-bytes-or-more" \
  reviewertwo-api:local
```

The datasource and Spring AI provider configuration must also be supplied before the application can perform database-backed and AI-backed operations.

## Cloud Run

The backend has been deployed as a Google Cloud Run service in the `asia-south1` region in the current project setup.

Production service URL:

```text
https://reviewertwo-api-44836213961.asia-south1.run.app
```

The current OAuth callback URI is:

```text
https://reviewertwo-api-44836213961.asia-south1.run.app/login/oauth2/code/google
```

Deployment considerations:

- Keep JWT signing secrets, database passwords, Google OAuth client secrets, and AI provider credentials in Secret Manager or another secure backend secret store.
- Set `APP_FRONTEND_URL` to the exact deployed frontend origin.
- Set `APP_CORS_EXTRA_ORIGINS` only for additional trusted origins.
- Configure forwarded-header handling correctly behind Cloud Run's HTTPS termination.
- Configure persistent storage for uploaded PDFs. `LocalFileStore` writes to the container filesystem and is not durable shared object storage.
- If using a temporary writable directory such as `/tmp`, understand that it is ephemeral and local to an instance.
- Review job execution currently runs in-process. Instance restarts or scale-to-zero can interrupt active work; multiple instances do not share in-memory SSE history.
- Set Cloud Run request timeout and instance/concurrency settings with SSE and long-running review workloads in mind.
- Confirm health checks and database connectivity after each deployment.

## CORS

The current `SecurityConfig` builds a `CorsConfigurationSource` using:

- `app.frontend-url`
- Comma-separated `app.cors.extra-origins`

It allows the API methods `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, and `OPTIONS`, and headers including `Authorization`, `Content-Type`, `Accept`, and `Last-Event-ID`. Cross-origin credentials are disabled because API authentication uses bearer tokens.

The browser origin must match exactly, including scheme and hostname. For example:

```text
http://localhost:5173
https://reviewtwo.shashank07-dev.workers.dev
```

A successful OPTIONS response should include `Access-Control-Allow-Origin` for the requesting origin. An HTTP 200 OPTIONS response without the CORS response headers is not sufficient.

# 20. Operational considerations and limitations

## Local file storage

`LocalFileStore` is a filesystem implementation. It validates that resolved storage paths remain under the configured root, and supports save, read, and delete operations.

It is suitable for local development, but it is not a production-grade durable object store. For production, use shared persistent object storage and ensure the storage implementation is compatible with multi-instance deployments.

## In-process asynchronous execution

`ReviewRunner` currently submits tasks to a local executor. This means:

- Tasks execute within the backend process.
- There is no durable external work queue in this implementation.
- A container restart can interrupt work.
- Separate Cloud Run instances do not share the executor or its in-memory state.

Kafka is included as a dependency, but the current runner comment explicitly identifies this executor as a stand-in for Kafka consumers.

## SSE event history is in memory

`ProgressPublisher` stores event history in process memory and caps it at 100 events per job. This supports reconnection to the same running instance, but it is not a durable event store. Use persisted report data to recover the final state.

## PDF extraction is not OCR

PDFBox extracts embedded text. Scanned documents that contain only images need OCR support or a text-based fallback.

## External scholarly search availability

Semantic Scholar requests can fail because of rate limits, network errors, or provider availability. The client retries and temporarily opens a circuit after repeated failures. When related work cannot be retrieved, novelty confidence is reduced.

## AI-generated assessment

LLM output can be incomplete, inconsistent, or factually wrong. Structured parsing and validation reduce malformed output, but they do not establish that a scientific claim or citation is correct. Researchers should independently verify all suggestions and sources.

# 21. Security considerations

- Use HTTPS for deployed frontend and backend traffic.
- Keep `APP_SECURITY_JWT_SECRET` private and sufficiently random (at least 32 UTF-8 bytes according to the current validation).
- Do not commit secrets, OAuth credentials, database passwords, or provider API keys.
- Do not place backend secrets in frontend environment variables or browser bundles.
- Use a separate secret for each environment where appropriate, and ensure all instances of the same environment share the signing key.
- Use BCrypt for password hashing; never store plaintext passwords.
- Keep ownership checks in service/repository queries; do not rely on frontend route protection.
- Protect the SSE endpoint with bearer authentication and verify job ownership before subscribing.
- Restrict CORS to known frontend origins rather than using a wildcard.
- Keep actuator endpoints appropriately restricted.
- Validate uploads by size and content signature; consider malware scanning and stronger content validation for public deployments.
- Avoid logging JWTs, passwords, OAuth codes, or API keys.
- Treat PDF content and LLM output as untrusted input. Validate structured model output before persistence or rendering.

# 22. Roadmap ideas

These are potential engineering improvements, not claims about already implemented functionality.

- Replace the in-process `ReviewRunner` with durable Kafka-backed workers or another persistent queue.
- Replace `LocalFileStore` with durable object storage such as Google Cloud Storage.
- Persist SSE events or publish them through a shared broker so clients can reconnect across instances.
- Add OCR for scanned PDFs.
- Add integration tests for authentication, ingestion, ownership, reviewer failure, and SSE reconnection.
- Add explicit API schema examples and OpenAPI response documentation for all endpoints.
- Add rate limiting and abuse protection for signup, login, upload, and review creation.
- Add review cancellation and controlled retry operations.
- Add report export formats such as PDF and DOCX.
- Add observability dashboards for job duration, reviewer failure rates, LLM latency, external search failures, and token usage.
- Add citation verification and stronger evidence provenance for related-work claims.

---

## Screenshots and API verification

The accompanying Postman screenshots supplied with this documentation demonstrate the following successful local checks:

- Local login returns `200 OK` with a JWT and user profile.
- `/api/v1/auth/me` returns the authenticated user's profile.
- Signup returns `201 Created`.
- PDF upload returns `201 Created` with `READY` status and a section count.
- Paper listing returns the user's papers and latest version metadata.
- Starting a review returns `202 Accepted` with `REVIEWING`.
- Review retrieval returns `200 OK` with a `COMPLETED` status and reviewer data.
- The SSE request displays lifecycle events such as `reviewer_started`, `reviewer_done`, `related_done`, and `meta_done`.
- Section and passage endpoints return extracted manuscript structure and source text.
- Paper deletion returns `204 No Content`.

These screenshots are request/response evidence from a local Postman session; they do not by themselves prove that every optional integration or production deployment configuration is active.

---

## Related resources

- [ReviewTwo monorepo](https://github.com/Shashank07-debug/ReviewTwo)
- [Backend source folder](https://github.com/Shashank07-debug/ReviewTwo/tree/main/reviewertwo-api)
- [Frontend source folder](https://github.com/Shashank07-debug/ReviewTwo/tree/main/reviewertwo-web)
- [Production API](https://reviewertwo-api-44836213961.asia-south1.run.app)
- [Spring Boot documentation](https://docs.spring.io/spring-boot/)
- [Spring Security documentation](https://docs.spring.io/spring-security/reference/)
- [Spring AI documentation](https://docs.spring.io/spring-ai/reference/)
- [Apache PDFBox documentation](https://pdfbox.apache.org/)
- [Semantic Scholar API](https://api.semanticscholar.org/)
- [Google Cloud Run documentation](https://cloud.google.com/run/docs)

---

## License

Check the repository's root-level license before redistributing or reusing this code. No separate backend license file was identified in the backend directory when this README was prepared.
