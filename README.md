<div align="center">

# 🧐 ReviewerTwo

### Meet Reviewer #2 before the journal does.

**An AI-assisted academic manuscript review board that challenges your research with structured feedback, evidence-linked findings, and real related-work discovery — before formal submission.**

[![Java](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.0-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Gemini](https://img.shields.io/badge/AI-Google%20Gemini-4285F4?logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

[**Live Application**](https://reviewtwo.shashank07-dev.workers.dev) · [**Backend API**](https://reviewertwo-api-44836213961.asia-south1.run.app) · [**Repository**](https://github.com/Shashank07-debug/ReviewTwo)

<br/>

**The central idea:** three specialised AI reviewers examine a manuscript in parallel. A fourth role synthesises their findings. Gemini powers the AI review generation; Server-Sent Events (SSE) streams review progress to the React interface in real time.

</div>

---

## 📚 Table of contents

- [Why ReviewerTwo?](#-why-reviewertwo)
- [What the platform does](#-what-the-platform-does)
- [The review board](#-the-review-board)
- [A researcher’s workflow](#-a-researchers-workflow)
- [How the review pipeline works](#-how-the-review-pipeline-works)
- [Gemini AI and real-time SSE](#-gemini-ai-and-real-time-sse)
- [System architecture](#-system-architecture)
- [Backend design](#-backend-design)
- [Frontend design](#-frontend-design)
- [Manuscript ingestion](#-manuscript-ingestion)
- [Related-work discovery and novelty assessment](#-related-work-discovery-and-novelty-assessment)
- [Review state machine and resilience](#-review-state-machine-and-resilience)
- [Data model](#-data-model)
- [API reference](#-api-reference)
- [Security, privacy and responsible AI](#-security-privacy-and-responsible-ai)
- [Technology stack](#-technology-stack)
- [Repository structure](#-repository-structure)
- [Run locally](#-run-locally)
- [Configuration reference](#-configuration-reference)
- [Deployment](#-deployment)
- [Engineering decisions and current limitations](#-engineering-decisions-and-current-limitations)
- [Roadmap](#-roadmap)
- [Frontend development with Antigravity](#-frontend-development-with-antigravity)
- [Project impact](#-project-impact)
- [Contributing](#-contributing)
- [License](#-license)
- [Acknowledgements](#-acknowledgements)

---

## 😱 Why ReviewerTwo?

A researcher can spend months designing an experiment, collecting data, analysing results, and writing a manuscript — only to receive feedback that could have been discovered much earlier.

Common issues include:

- A research question that is not clearly distinguished from prior work.
- A methodology that omits important experimental details.
- Claims that are stronger than the evidence presented.
- Results that are difficult to reproduce or interpret.
- An abstract that does not communicate the paper’s contribution.
- Writing and structure that make a technically sound idea difficult to follow.

These problems are especially difficult for students, early-career researchers, independent researchers, and authors without consistent access to experienced mentors.

Traditional peer review is essential, but it is not an always-available drafting tool. ReviewerTwo is designed to provide an additional pre-submission feedback loop.

> “Reviewer #2 has opinions. Reviewer #2 always has opinions.”

ReviewerTwo brings that critical perspective forward — while the manuscript is still being revised.

## 💡 What the platform does

ReviewerTwo is an AI-assisted manuscript evaluation platform. A researcher uploads a PDF or submits manuscript text, starts an evaluation, and receives structured feedback from a virtual review board.

| Capability | What it means |
|---|---|
| Multi-reviewer evaluation | Methods, Novelty, and Writing reviewers analyse different dimensions of the manuscript |
| Parallel execution | Specialised reviewer tasks run concurrently using Java virtual threads |
| Gemini-powered analysis | Google Gemini, accessed through Spring AI, generates structured reviewer feedback |
| Evidence-linked findings | Weaknesses can reference passages in the submitted manuscript |
| Related-work discovery | Research claims are compared with papers retrieved through Semantic Scholar |
| Meta-review | An Area Chair role synthesises reviewer outputs into an overall assessment and prioritised fixes |
| Live progress | The frontend receives reviewer lifecycle events through authenticated SSE |
| Structured reports | Scores, strengths, weaknesses, questions, verdicts, and recommendations are returned as structured data |
| Uncertainty signalling | Novelty assessment communicates reduced confidence when external literature retrieval is unavailable |

### Important distinction: Gemini and SSE

**Gemini is the AI model used to analyse the manuscript and generate reviewer outputs. SSE is the real-time delivery mechanism used to communicate progress from the backend to the frontend.**

The backend invokes Gemini through Spring AI as part of the review workflow. As reviewer stages start and complete, the backend publishes progress events. The browser consumes those events through a fetch-based SSE connection.

SSE does not itself run Gemini or generate the review. It transports the progress events produced by the backend review pipeline.

---

## 🧑‍⚖️ The review board

ReviewerTwo separates manuscript evaluation into three specialised reviewer roles and one synthesis role.

| Role | Focus | Key responsibility |
|---|---|---|
| 🔬 **The Methodologist** (`METHODS`) | Research design, experimental setup, reproducibility, technical clarity | Identifies methodological gaps and missing experimental detail |
| 🧭 **The Novelty Hunter** (`NOVELTY`) | Research claims and prior literature | Compares manuscript claims against papers actually retrieved from Semantic Scholar |
| ✍️ **The Wordsmith** (`WRITING`) | Structure, flow, clarity, academic style | Identifies unclear arguments, weak transitions, and presentation issues |
| 🏛️ **The Area Chair** (meta-review) | All reviewer outputs | Synthesises the reviews into a verdict, explanatory note, and prioritised fixes |

Each specialised reviewer is expected to return structured fields:

- Reviewer identity and status.
- Score.
- Strengths.
- Weaknesses.
- Questions for the authors.
- Evidence references where applicable.

The backend validates and normalises model output before it is persisted. Malformed structured output can be retried; the final result must conform to the application's expected schema.

### Why separate reviewers?

A single generic prompt can mix distinct evaluation criteria. Separate reviewer roles make the evaluation easier to inspect:

1. Each reviewer receives a focused task and rubric.
2. Reviewer results remain separately identifiable.
3. The meta-review can compare the different perspectives.
4. The author can see which reviewer raised a particular concern.
5. The final report can preserve the relationship between findings and manuscript evidence.

---

## 🎬 A researcher’s workflow

```mermaid
flowchart TD
    A["Create account / Sign in"] --> B["Open research workspace"]
    B --> C["Upload PDF manuscript"]
    C --> D["Extract text and detect sections"]
    D --> E{"Usable text extracted?"}
    E -- "No" --> F["Paste manuscript text"]
    F --> G["Create a ready manuscript version"]
    E -- "Yes" --> G
    G --> H["Start review"]
    H --> I["Methods reviewer"]
    H --> J["Novelty reviewer"]
    H --> K["Writing reviewer"]
    I --> L["Meta-review"]
    J --> L
    K --> L
    L --> M["Persist final report"]
    M --> N["Inspect scores, evidence and fixes"]
    N --> O["Revise manuscript before submission"]
```

### The experience in six steps

1. **Sign in** using email/password or Google OAuth2.
2. **Submit a manuscript** by uploading a PDF or using the text fallback.
3. **Inspect the manuscript** after extraction and section detection.
4. **Start the review** and follow the progress of the review board.
5. **Read the report** with reviewer scores, strengths, weaknesses, questions, and meta-review.
6. **Improve the manuscript** using the prioritised feedback, then verify every suggestion independently.

---

## ⚙️ How the review pipeline works

The review lifecycle is asynchronous. The API accepts a review request, creates a job, and allows the frontend to follow its progress without holding the initial HTTP request open.

```mermaid
flowchart TD
    U["Researcher"] --> UP["Upload PDF / Paste text"]
    UP --> ING["Manuscript ingestion"]
    ING --> EXT["PDF text extraction"]
    EXT --> SEC["Section detection and chunking"]
    SEC --> READY["Version marked READY"]
    READY --> START["POST review request"]
    START --> JOB["Create review job and reviewer records"]

    JOB --> M["METHODS reviewer"]
    JOB --> W["WRITING reviewer"]
    JOB --> R["Related-work discovery"]

    R --> CLAIMS["Extract up to five core claims"]
    CLAIMS --> SEARCH["Search Semantic Scholar"]
    SEARCH --> NOV["NOVELTY reviewer"]
    M --> RESULTS["Persist validated reviewer results"]
    W --> RESULTS
    NOV --> RESULTS

    RESULTS --> META["Area Chair meta-review"]
    META --> REPORT["Persist verdict and prioritised fixes"]
    REPORT --> API["GET full report"]
    API --> VIEW["Researcher reviews findings"]
```

### Lifecycle sequence

The following sequence shows the major interactions. Exact execution timing depends on model response time and external literature-search availability.

```mermaid
sequenceDiagram
    actor Researcher
    participant UI as React Frontend
    participant API as Spring Boot API
    participant DB as PostgreSQL
    participant Gemini as Gemini via Spring AI
    participant Scholar as Semantic Scholar

    Researcher->>UI: Upload manuscript
    UI->>API: POST /api/v1/papers
    API->>DB: Save paper, version, pages and sections
    API-->>UI: 201 Created

    Researcher->>UI: Start review
    UI->>API: POST /api/v1/papers/{id}/reviews
    API->>DB: Create job and reviewer records
    API-->>UI: 202 Accepted + jobId

    UI->>API: GET /api/v1/reviews/{jobId}/stream
    API-->>UI: SSE connection established

    par Methods analysis
        API->>Gemini: Methods reviewer prompt
        Gemini-->>API: Structured methods review
    and Writing analysis
        API->>Gemini: Writing reviewer prompt
        Gemini-->>API: Structured writing review
    and Related-work discovery
        API->>Gemini: Extract research claims
        Gemini-->>API: Claim candidates
        API->>Scholar: Search claim queries
        Scholar-->>API: Retrieved papers
        API->>Gemini: Novelty reviewer prompt + retrieved literature
        Gemini-->>API: Structured novelty review
    end

    API-->>UI: reviewer_started / reviewer_done events
    API->>Gemini: Meta-review prompt
    Gemini-->>API: Verdict and prioritised fixes
    API->>DB: Persist final report
    API-->>UI: meta_done event

    UI->>API: GET /api/v1/reviews/{jobId}
    API-->>UI: Authoritative report
    UI-->>Researcher: Display scores and evidence
```

---

## 🧠 Gemini AI and real-time SSE

This is one of the central technical aspects of ReviewerTwo.

### 1. Gemini is the review-generation model

The backend uses **Google Gemini through Spring AI** for model-assisted tasks in the review pipeline. A central `LlmGateway` provides a consistent integration point for model calls.

Gemini is used for tasks such as:

- Extracting candidate research claims for related-work discovery.
- Evaluating manuscript methodology.
- Assessing novelty against retrieved literature.
- Reviewing academic writing and presentation.
- Synthesising reviewer outputs into a meta-review.

The application uses role-specific prompts and structured output expectations rather than asking one generic model prompt to produce an entire review.

> The exact model identifier is configuration-dependent. Set `LLM_CHAT_MODEL` to the Gemini model supported by the configured Spring AI Google GenAI integration. Do not assume a model name in this README is the deployed runtime value.

### 2. SSE streams progress to the browser

A long-running review should not require the user to refresh the page repeatedly. ReviewerTwo uses Server-Sent Events to deliver progress updates over an HTTP connection.

Typical event names include:

| Event | Meaning |
|---|---|
| `reviewer_started` | A reviewer stage has begun |
| `reviewer_done` | A reviewer stage has completed |
| `related_done` | Related-work discovery has completed |
| `meta_done` | Meta-review has completed |
| `failed` | A terminal failure was published, where applicable |

The event payload contains job and stage information. The frontend updates the timeline and status indicators as events arrive.

### 3. Why fetch-based SSE?

The browser's native `EventSource` interface does not provide a general way to attach an arbitrary bearer `Authorization` header. ReviewerTwo therefore uses a fetch-based stream client.

The client:

1. Sends `Accept: text/event-stream`.
2. Adds the user's bearer JWT.
3. Includes `Last-Event-ID` when reconnecting.
4. Reads the response body as a stream.
5. Parses SSE frames from potentially incomplete network chunks.
6. De-duplicates events.
7. Reconnects with bounded exponential backoff when needed.

### 4. Progress is not the final report

The event stream is a progress channel. The persisted report endpoint is authoritative.

After a terminal event, the frontend fetches the full report from:

```http
GET /api/v1/reviews/{jobId}
```

This means a browser refresh or temporary stream interruption does not automatically invalidate a review that is still running or already completed.

### 5. SSE resilience

The current frontend retry policy is bounded:

| Attempt | Delay |
|---:|---:|
| 1 | 2 seconds |
| 2 | 4 seconds |
| 3 | 8 seconds |
| 4 | 15 seconds |
| 5 | 15 seconds |

The backend implementation described by this project uses per-job event channels, monotonic event IDs, a bounded replay buffer, heartbeats, and delayed cleanup. Event history is currently in-memory and per instance; see [Engineering decisions and current limitations](#-engineering-decisions-and-current-limitations).

---

## 🏗️ System architecture

```mermaid
flowchart TB
    subgraph Client["🌐 Client"]
        USER["Researcher"]
        WEB["React 19 + TypeScript SPA<br/>Vite 8 · React Router 7"]
        SSECLIENT["Fetch-based SSE client<br/>Bearer JWT · Last-Event-ID"]
        USER --> WEB
        WEB --> SSECLIENT
    end

    subgraph Cloud["☁️ Google Cloud"]
        RUN["Cloud Run<br/>Spring Boot 4 · Java 21"]
        SEC["Spring Security<br/>JWT · Google OAuth2 · CORS"]
        CTRL["REST Controllers<br/>Auth · Paper · Review · SSE"]
        SERVICES["Application Services<br/>Ingestion · Review · Related Work · Meta-review"]
        EXEC["Virtual-thread review executor"]
        DB[("Cloud SQL<br/>PostgreSQL")]
        FILES[("File storage<br/>Current local filesystem implementation")]
        SECRETS["Secret Manager"]
        RUN --> SEC --> CTRL --> SERVICES
        SERVICES --> EXEC
        SERVICES --> DB
        SERVICES --> FILES
        SECRETS -. runtime secrets .-> RUN
    end

    subgraph External["🔌 External services"]
        GEM["Google Gemini<br/>via Spring AI"]
        SCHOLAR["Semantic Scholar<br/>Graph API"]
        GOOGLE["Google OAuth2"]
    end

    WEB -- "HTTPS REST" --> RUN
    SSECLIENT -- "Authenticated text/event-stream" --> RUN
    EXEC -- "Model requests" --> GEM
    SERVICES -- "Literature search" --> SCHOLAR
    SEC -- "OAuth2 login" --> GOOGLE
```

### Deployment topology

```mermaid
flowchart LR
    DEV["Developer"] --> GIT["GitHub repository"]
    GIT --> BUILD["Google Cloud Build"]
    BUILD --> AR["Artifact Registry<br/>asia-south1"]
    AR --> CR["Cloud Run<br/>reviewertwo-api"]
    CR --> SQL[("Cloud SQL<br/>PostgreSQL")]
    CR --> SM["Secret Manager"]
    CR --> GEN["Google Gemini API"]
    CR --> SS["Semantic Scholar API"]

    WEBREPO["reviewertwo-web"] --> VITE["Vite production build"]
    VITE --> CF["Cloudflare Workers<br/>Static frontend"]
    RESEARCHER["Researcher browser"] --> CF
    CF -->|"HTTPS REST + SSE"| CR
```

### Main architectural boundaries

- **Frontend:** user interaction, navigation, forms, progress display, report presentation.
- **Controllers:** HTTP contract and request/response handling.
- **Services:** manuscript ingestion, review orchestration, literature discovery, validation, and report generation.
- **Review executor:** concurrent reviewer execution using Java virtual threads.
- **LLM gateway:** central integration with Gemini through Spring AI.
- **Persistence:** PostgreSQL stores users, papers, versions, jobs, reviewer outputs, claims, related papers, and meta-review data.
- **Progress publisher:** publishes review lifecycle events for SSE clients.
- **External research service:** Semantic Scholar provides retrieved literature metadata.

---

## ☕ Backend design

The backend is built with Java 21 and Spring Boot 4.0. It exposes REST endpoints, coordinates long-running review jobs, persists results, and streams progress.

### Main backend responsibilities

| Area | Responsibility |
|---|---|
| Authentication | Signup, login, JWT validation, Google OAuth2 |
| Paper management | Upload, versioning, listing, deletion |
| Ingestion | PDF extraction, text validation, section detection |
| Review orchestration | Create jobs and schedule reviewer work |
| Reviewer execution | Run specialised reviewer tasks concurrently |
| AI integration | Send prompts to Gemini through Spring AI |
| Related work | Extract claims and search Semantic Scholar |
| Output validation | Validate and normalise model-generated structured output |
| Meta-review | Synthesise reviewer results and prioritise fixes |
| SSE | Publish progress events and replay available event history |
| Persistence | Store manuscript and review data in PostgreSQL |

### Virtual threads

Reviewer tasks are executed using Java virtual threads. This helps the application manage concurrent I/O-heavy work such as model calls and external API requests without requiring one platform thread per task.

Virtual threads do not make external services faster and do not remove the need for rate limits, timeouts, retries, or concurrency controls.

### LLM gateway

The LLM gateway centralises model integration. It reduces coupling between review services and a specific model API, and provides one place to configure model behavior and structured-output handling.

---

## 🖥️ Frontend design

The frontend is a React single-page application built with TypeScript, Vite, and React Router.

### Main screens

| Screen | Purpose |
|---|---|
| Login | Email/password authentication and Google sign-in |
| Signup | Create a researcher account |
| OAuth callback | Read the backend-issued JWT and verify the session |
| Papers | Researcher's manuscript library |
| Paper detail | Inspect manuscript versions and extracted sections |
| Review | Follow live review progress and inspect the completed report |

### Frontend engineering

- Route-level lazy loading.
- A central API client for REST requests.
- Bearer-token attachment for authenticated API calls.
- Fetch-based SSE parsing for authenticated progress streaming.
- Shared dialogs, status indicators, report sections, and loading/error states.
- Responsive layouts and project-owned CSS.
- SPA route fallback required for static hosting.

### Frontend development disclosure

The frontend was built with assistance from **Google Antigravity**, an AI-assisted development environment. The resulting React and TypeScript application is part of this repository. Antigravity was used as a development aid; the frontend architecture, source code, API integration, testing, and deployment still require engineering review and validation.

---

## 📄 Manuscript ingestion

A useful review depends on extracting enough meaningful text from a manuscript. ReviewerTwo validates uploaded files and creates versioned manuscript records.

### PDF ingestion flow

```mermaid
flowchart TD
    A["Upload file"] --> B{"PDF signature valid?"}
    B -- "No" --> X["Reject unsupported file"]
    B -- "Yes" --> C{"File below 20 MiB?"}
    C -- "No" --> Y["Reject oversized file"]
    C -- "Yes" --> D["Extract text with Apache PDFBox"]
    D --> E{"Within page and character limits?"}
    E -- "No" --> Z["Reject or mark ingestion failure"]
    E -- "Yes" --> F{"At least 500 characters?"}
    F -- "No" --> G["Mark version NO_TEXT / FAILED"]
    G --> H["Offer pasted-text fallback"]
    F -- "Yes" --> I["Detect manuscript sections"]
    I --> J["Split long sections into chunks"]
    J --> K["Mark version READY"]
```

### Current ingestion constraints

| Constraint | Current configured/default value described by the project |
|---|---:|
| Maximum PDF upload size | 20 MiB |
| Maximum pages | 100 |
| Maximum extracted characters | 550,000 |
| Minimum extracted text | 500 characters |
| Maximum section chunk size | 12,000 characters |

The values are configurable through application properties/environment variables where supported. Confirm the deployed runtime configuration before treating a default as the active production limit.

### Section detection

The `SectionDetector` recognises common manuscript sections, including:

- Abstract
- Introduction
- Related Work
- Methods
- Experiments
- Results
- Discussion
- Limitations
- Conclusion
- References

It handles numbered and plain-text headings, avoids treating ordinary list items as headings, and de-duplicates section references.

When no recognised headings are found, the extracted content can be represented as a single `Body` section.

### Pasted-text fallback

Some PDFs contain scanned pages or have too little extractable text. OCR is not currently part of the implemented ingestion path. Instead, the application supports a pasted-text fallback that creates a manuscript version from user-supplied text.

---

## 🔎 Related-work discovery and novelty assessment

Novelty assessment is especially vulnerable to fabricated citations. ReviewerTwo therefore separates literature retrieval from model interpretation.

### Current workflow

1. The backend asks Gemini to extract up to five candidate research claims from relevant manuscript content.
2. Each claim is converted into a concise search query.
3. The backend searches the Semantic Scholar Graph API.
4. Retrieved paper metadata — such as title, year, venue, citation count, abstract, and URL — is stored with the review context.
5. The novelty reviewer receives the claims and retrieved literature.
6. The novelty assessment is constrained to the retrieved papers rather than allowing the model to invent supporting citations.
7. If literature retrieval fails or times out, the result should communicate reduced confidence instead of pretending that a literature comparison was completed.

```mermaid
flowchart TD
    A["Manuscript text"] --> B["Gemini extracts core claims"]
    B --> C["Build claim search queries"]
    C --> D["Semantic Scholar Graph API"]
    D --> E{"Search succeeded?"}
    E -- "Yes" --> F["Store retrieved paper metadata"]
    F --> G["Novelty reviewer evaluates claims against retrieved work"]
    E -- "No / timeout" --> H["Record unavailable literature evidence"]
    H --> I["Lower-confidence novelty assessment"]
    G --> J["Validated reviewer output"]
    I --> J
```

### External client resilience

The Semantic Scholar client is described as using:

- 5-second connection timeout.
- 10-second read timeout.
- Up to three attempts with backoff.
- A circuit breaker that opens for 60 seconds after three consecutive failures.

These controls reduce the impact of temporary external-service failures. They do not guarantee that Semantic Scholar is always available or that every relevant paper will be found.

---

## 🔁 Review state machine and resilience

Each reviewer has an explicit lifecycle.

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> RUNNING: worker claims task
    RUNNING --> DONE: validated result saved
    RUNNING --> RUNNING: malformed output / retry
    RUNNING --> FAILED: retries exhausted or terminal error
    DONE --> [*]
    FAILED --> [*]
```

### State meanings

| State | Meaning |
|---|---|
| `PENDING` | Reviewer work has been created but not claimed |
| `RUNNING` | Reviewer execution is in progress |
| `DONE` | Validated reviewer output has been persisted |
| `FAILED` | Reviewer could not complete after its retry/terminal-failure path |

### Meta-review behavior

The Area Chair stage runs after reviewer work settles. It considers available reviewer outputs and records missing or failed reviewers. If model output cannot be parsed, the backend can use a deterministic fallback summary rather than persisting malformed data as a successful meta-review.

### Long-running work

Model requests are performed outside database transactions. This avoids holding database transactions open while waiting for external model responses.

---

## 🗃️ Data model

The relational data model keeps manuscript versions and review jobs linked to the exact manuscript version evaluated.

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
        uuid id PK
        string name
        string email
        string provider
    }
    PAPER {
        uuid id PK
        string title
    }
    PAPER_VERSION {
        uuid id PK
        int version_no
        string status
        string source_type
    }
    PAPER_PAGE {
        uuid id PK
        int page_number
        text content
    }
    PAPER_SECTION {
        uuid id PK
        int ord
        string ref
        string heading
        int page_start
    }
    REVIEW_JOB {
        uuid id PK
        string status
        int prompt_version
    }
    REVIEW {
        uuid id PK
        string reviewer_type
        string status
        int score
        json strengths
        json weaknesses
        json questions
    }
    CLAIM {
        uuid id PK
        string claim_id
        text claim
    }
    RELATED_PAPER {
        uuid id PK
        string external_paper_id
        string title
        string url
    }
    META_REVIEW {
        uuid id PK
        string verdict
        text note
        json fixes
    }
```

### Version-aware reviews

Papers are versioned. Pasting text or uploading a new manuscript version creates a new version record. A review job is associated with the specific version it evaluated.

This matters because a review must remain traceable to the manuscript content that produced it. If the author edits the manuscript later, an earlier report should not silently become a review of the new version.

---

## 🔌 API reference

Base path:

```text
/api/v1
```

All routes require a bearer JWT except signup and login. OAuth browser routes are outside the `/api/v1` path.

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/auth/signup` | Create a user account |
| `POST` | `/auth/login` | Authenticate and obtain a JWT |
| `GET` | `/auth/me` | Get the authenticated user profile |

### Papers and manuscript content

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/papers` | Upload a PDF (`multipart/form-data`, with title) |
| `POST` | `/papers/{paperId}/text` | Add pasted text as a new version |
| `GET` | `/papers` | List the current user's papers |
| `DELETE` | `/papers/{paperId}` | Delete a paper |
| `GET` | `/versions/{versionId}/sections` | Retrieve detected manuscript sections |
| `GET` | `/passage?versionId=…&ref=…` | Retrieve source text for a passage reference |

### Review jobs and reports

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/papers/{paperId}/reviews` | Start a review job |
| `GET` | `/reviews/{jobId}` | Retrieve the full report |
| `GET` | `/reviews/{jobId}/related` | Retrieve claims and related papers |
| `GET` | `/reviews/{jobId}/stream` | Subscribe to SSE progress |

### OAuth browser routes

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/oauth2/authorization/google` | Begin Google OAuth2 login |
| `GET` | `/login/oauth2/code/google` | Google OAuth2 callback handled by backend |

### Typical response statuses

| Operation | Expected status |
|---|---|
| Signup | `201 Created` |
| Login | `200 OK` |
| PDF upload | `201 Created` |
| Start review | `202 Accepted` |
| Delete paper | `204 No Content` |
| Unauthenticated request | `401 Unauthorized` |

### Example review report

The following is an abridged illustrative response. Exact fields depend on the backend DTO version.

```json
{
  "jobId": "e66fb8f1-851e-410b-a6e8-a595c8bd40db",
  "status": "COMPLETED",
  "disclaimer": "Simulated review. Not a substitute for human peer review.",
  "reviewers": [
    {
      "reviewer": "METHODS",
      "status": "DONE",
      "score": 4,
      "strengths": [
        "The research design is described clearly."
      ],
      "weaknesses": [],
      "questions": []
    }
  ]
}
```

### Example SSE stream

```text
id: 3
event: reviewer_started
data: {"jobId":"e66fb8f1-…","reviewer":"METHODS"}

id: 4
event: related_done
data: {"jobId":"e66fb8f1-…","count":3,"status":"DONE"}

id: 9
event: reviewer_done
data: {"jobId":"e66fb8f1-…","reviewer":"METHODS","score":4,"status":"DONE"}

id: 12
event: meta_done
data: {"jobId":"e66fb8f1-…","verdict":"…"}
```

---

## 🛡️ Security, privacy and responsible AI

ReviewerTwo handles unpublished research manuscripts. Security and ownership boundaries are therefore core application requirements.

| Principle | Implementation described by the project |
|---|---|
| Ownership isolation | Paper and review access is ownership-scoped in service/repository logic |
| Password protection | BCrypt password hashing |
| API authentication | JWT bearer authentication |
| JWT signing | HS256 with a minimum 32-byte signing key enforced at startup |
| Token lifetime | 12-hour default TTL, configurable by backend settings |
| Google sign-in | Spring Security OAuth2 Client |
| CORS | Exact-origin allowlist; avoid wildcard origins |
| Upload validation | PDF signature validation, file-size/page/character limits |
| File path safety | Normalised paths and path-traversal checks |
| Usage control | Daily review cap per user, default described as 10 |
| Secret management | Production secrets injected from Google Secret Manager |
| Model output | Structured output validation and normalisation before persistence |
| Honest presentation | AI-generated report is labelled as simulated review |

### OAuth token handling

The backend redirects to the frontend callback with a token in the URL fragment:

```text
/oauth2/callback#token=<JWT>
```

The frontend reads the fragment, removes it from the visible URL, stores the token, and verifies the session through `/api/v1/auth/me`.

A URL fragment is not sent to the frontend server as part of the HTTP request. However, the browser still exposes it to page scripts until it is cleared, so the callback should remain minimal and free of third-party scripts where possible.

### Responsible AI statement

ReviewerTwo is a drafting and research-support tool. It does not:

- Replace human peer review.
- Guarantee acceptance by a journal or conference.
- Prove that a manuscript is novel.
- Guarantee that retrieved literature is exhaustive.
- Guarantee that model-generated criticism is correct.
- Make editorial or publication decisions.

Authors should verify suggestions, inspect original sources, and consult qualified researchers before acting on consequential feedback.

Every report should retain the disclaimer:

> **Simulated review. Not a substitute for human peer review.**

---

## 🧰 Technology stack

| Layer | Technology | Role |
|---|---|---|
| Backend language | Java 21 | Core application |
| Backend framework | Spring Boot 4.0 | REST API and application lifecycle |
| Web | Spring MVC | HTTP endpoints |
| Security | Spring Security | Authentication and authorization |
| JWT | Nimbus JOSE JWT / HS256 | Bearer-token authentication |
| OAuth | Google OAuth2 Client | Google sign-in |
| AI integration | Spring AI 2.0 | Gemini model integration |
| AI model | Google Gemini | Claims, reviewer analysis, and meta-review generation |
| Literature | Semantic Scholar Graph API | Related-work retrieval |
| PDF | Apache PDFBox 3 | PDF text extraction |
| Persistence | PostgreSQL | Relational application data |
| ORM | Spring Data JPA / Hibernate | Persistence mapping |
| Migrations | Flyway | Database schema migrations |
| Concurrency | Java virtual threads | Concurrent reviewer execution |
| Real-time | Spring `SseEmitter` + fetch-based SSE | Progress events |
| Observability | Spring Actuator / Micrometer Prometheus | Health and metrics |
| Frontend | React 19 | User interface |
| Frontend language | TypeScript | Typed application code |
| Frontend tooling | Vite 8 | Development and production build |
| Routing | React Router 7 | SPA navigation |
| Local infrastructure | Docker Compose | Local service orchestration |
| Backend deployment | Google Cloud Run | Container hosting |
| Database hosting | Google Cloud SQL | Managed PostgreSQL |
| Container registry | Artifact Registry | Backend image storage |
| Secrets | Google Secret Manager | Runtime secrets |
| Frontend hosting | Cloudflare Workers | Static frontend delivery |
| Frontend development assistance | Google Antigravity | AI-assisted frontend development |

---

## 📂 Repository structure

```text
ReviewTwo/
│
├── reviewertwo-api/                 # Java 21 / Spring Boot backend
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/
│   │   │   │   └── .../
│   │   │   │       ├── config/      # Security, CORS, SSE, scheduling
│   │   │   │       ├── controller/  # Auth, paper, review, stream APIs
│   │   │   │       ├── service/     # Ingestion and review orchestration
│   │   │   │       ├── entity/      # JPA entities
│   │   │   │       ├── repository/  # Persistence access
│   │   │   │       ├── dto/         # API request/response models
│   │   │   │       ├── enums/       # Domain states and reviewer types
│   │   │   │       ├── exception/   # Error handling
│   │   │   │       └── security/    # JWT and OAuth security
│   │   │   └── resources/           # application config and migrations
│   │   └── test/
│   ├── Dockerfile
│   └── pom.xml
│
├── reviewertwo-web/                 # React + TypeScript frontend
│   ├── public/
│   └── src/
│       ├── pages/                   # Login, signup, papers, review
│       ├── components/              # Dialogs, reports, timeline, UI
│       ├── hooks/                   # Review lifecycle and SSE hooks
│       ├── utils/                   # OAuth, paper and review helpers
│       ├── App.tsx
│       ├── api.ts
│       └── styles.css
│
├── docker-compose.yml               # Local infrastructure and API
├── .env.example                     # Example configuration (if maintained)
├── .gitignore
├── LICENSE                          # MIT License
└── README.md
```

---

## 🚀 Run locally

### Prerequisites

Install:

- Java 21 JDK.
- Node.js version compatible with Vite 8.
- npm.
- Docker Desktop with Docker Compose.
- Git.
- A Google Gemini API key.
- Google OAuth credentials if testing Google sign-in.
- Semantic Scholar API key is optional but recommended for higher rate limits.

### 1. Clone the repository

```bash
git clone https://github.com/Shashank07-debug/ReviewTwo.git
cd ReviewTwo
```

### 2. Configure backend environment

Create a root `.env` file. Keep it local and never commit it.

```dotenv
DB_USER=user
DB_PASSWORD=change-me

GEMINI_API_KEY=your-gemini-api-key
LLM_CHAT_MODEL=your-supported-gemini-model

JWT_SECRET=replace-with-at-least-32-random-bytes
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

SEMANTIC_SCHOLAR_API_KEY=your-semantic-scholar-key
FRONTEND_URL=http://localhost:5173
```

Use plain `KEY=value` lines. Docker Compose environment-file parsing does not perform shell-style `${...}` expansion inside the file.

Do not commit real keys or passwords.

### 3. Start backend infrastructure

From the repository root:

```bash
docker compose up --build
```

The local stack is intended to bring up PostgreSQL (with pgvector), Redis, Kafka, and the API service as defined in `docker-compose.yml`.

Check backend health:

```bash
curl http://localhost:8077/actuator/health
```

Expected when all configured health indicators are healthy:

```json
{"status":"UP"}
```

If you prefer to run Spring Boot from your IDE, start the infrastructure services first:

```bash
docker compose up postgres redis kafka
```

Then run the API from the backend directory:

```bash
cd reviewertwo-api
./mvnw spring-boot:run
```

On Windows PowerShell:

```powershell
.\mvnw.cmd spring-boot:run
```

### 4. Configure Google OAuth for local development

Add this exact redirect URI to the Google OAuth client's authorised redirect URIs if you want to test local Google sign-in:

```text
http://localhost:8077/login/oauth2/code/google
```

Also ensure the backend frontend URL is set to:

```text
http://localhost:5173
```

### 5. Install frontend dependencies

```bash
cd reviewertwo-web
npm install
```

Create `reviewertwo-web/.env.development.local`:

```dotenv
VITE_API_BASE_URL=
VITE_PROXY_TARGET=http://localhost:8077
VITE_OAUTH_BASE_URL=http://localhost:8077
```

### 6. Start the frontend

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

Create an account or use Google sign-in, upload a manuscript, and start a review.

### 7. Verify frontend build

```bash
npm run lint
npm run build
```

The build script runs TypeScript checks before Vite creates the production bundle.

---

## ⚙️ Configuration reference

### Backend environment variables

| Variable | Purpose |
|---|---|
| `DB_URL` | PostgreSQL JDBC URL |
| `DB_USER` | PostgreSQL username |
| `DB_PASSWORD` | PostgreSQL password |
| `GEMINI_API_KEY` | Google Gemini API key |
| `LLM_CHAT_MODEL` | Gemini model identifier used by Spring AI |
| `JWT_SECRET` | HS256 signing key; minimum 32 bytes |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `FRONTEND_URL` | Exact frontend origin for OAuth redirects and application configuration |
| `SEMANTIC_SCHOLAR_API_KEY` | Optional Semantic Scholar API key |
| `REDIS_HOST` | Redis host |
| `KAFKA_BOOTSTRAP` | Kafka bootstrap servers |
| `SWAGGER_ENABLED` | Controls API documentation exposure where configured |
| `APP_REVIEW_DAILY_CAP` | Daily review cap |
| `APP_INGEST_MAX_PAGES` | Maximum manuscript pages |
| `APP_INGEST_MAX_CHARS` | Maximum extracted manuscript characters |
| `APP_REVIEW_NOVELTY_WAIT_SECONDS` | Maximum wait for related-work results before novelty evaluation proceeds |

The actual property names and defaults are defined in backend configuration. Confirm the current `application.properties` and configuration classes before changing production values.

### Frontend environment variables

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Direct API base URL; empty for relative `/api` requests through Vite proxy |
| `VITE_PROXY_TARGET` | Backend target for the Vite development proxy |
| `VITE_OAUTH_BASE_URL` | Backend base URL used for browser-based OAuth initiation |

**Never put secrets in `VITE_*` variables.** Vite variables are bundled into frontend code and are visible to users.

---

## ☁️ Deployment

The deployed architecture separates the static frontend from the Spring Boot API.

### Backend deployment

The backend is designed for container deployment to Google Cloud Run. The repository describes a multi-stage Docker build using Maven and a Java 21 runtime image. Production secrets should be supplied from Secret Manager at runtime.

Example deployment outline (replace project-specific values before use):

```bash
PROJECT_ID="your-google-cloud-project"
REGION="asia-south1"
IMAGE="$REGION-docker.pkg.dev/$PROJECT_ID/reviewertwo/api:v1"

gcloud builds submit reviewertwo-api --tag "$IMAGE"

gcloud run deploy reviewertwo-api \
  --image "$IMAGE" \
  --region "$REGION" \
  --port 8080 \
  --memory 1Gi \
  --cpu-boost \
  --timeout 3600 \
  --add-cloudsql-instances "$PROJECT_ID:asia-south1:reviewertwo-db" \
  --set-secrets "JWT_SECRET=JWT_SECRET:latest,GEMINI_API_KEY=GEMINI_API_KEY:latest,GOOGLE_CLIENT_SECRET=GOOGLE_CLIENT_SECRET:latest,DB_PASSWORD=DB_PASSWORD:latest" \
  --set-env-vars "SPRING_PROFILES_ACTIVE=prod,FRONTEND_URL=https://your-frontend-domain"
```

Before running the example:

- Create the Artifact Registry repository.
- Create and configure the Cloud SQL instance.
- Create the required Secret Manager secrets.
- Configure the service account and IAM permissions.
- Set the correct JDBC URL and database username.
- Register the production Google OAuth callback URI.
- Set the actual deployed frontend origin.
- Configure CORS for that exact origin.
- Verify health, authentication, upload, review, and SSE after deployment.

The Cloud Run request timeout should be selected with the expected SSE connection duration in mind. A longer timeout does not make an in-memory event history durable.

### Frontend deployment

Build the frontend:

```bash
cd reviewertwo-web
npm ci
npm run build
```

The static output is:

```text
reviewertwo-web/dist/
```

Configure the Cloudflare project with:

| Setting | Value |
|---|---|
| Root directory | `reviewertwo-web` |
| Build command | `npm run build` |
| Build output directory | `dist` |

Set the frontend production environment values so the browser calls the correct backend:

```dotenv
VITE_API_BASE_URL=https://your-backend-domain
VITE_OAUTH_BASE_URL=https://your-backend-domain
```

The exact production API URL must be the deployed backend URL.

### SPA fallback

Because React Router uses browser history, the static host must return `index.html` for client-side routes.

For Cloudflare Pages-style static hosting, add:

```text
/* /index.html 200
```

to:

```text
public/_redirects
```

For Cloudflare Workers static assets, configure the equivalent single-page application fallback in the Workers assets configuration. Confirm the hosting product and configuration format rather than assuming Pages and Workers use identical deployment settings.

### Post-deployment verification

- [ ] Frontend root URL loads over HTTPS.
- [ ] Deep links refresh correctly.
- [ ] Login and signup work.
- [ ] Google OAuth returns to `/oauth2/callback`.
- [ ] The callback stores and verifies the JWT.
- [ ] Paper upload succeeds.
- [ ] Pasted-text fallback works.
- [ ] Review creation returns a job ID.
- [ ] SSE progress events arrive.
- [ ] Reconnect behavior is exercised.
- [ ] Final report is retrievable through the REST endpoint.
- [ ] Related-work results are displayed.
- [ ] CORS preflight returns the expected allow-origin header for the production frontend.

---

## 🔍 Engineering decisions and current limitations

ReviewerTwo is intentionally transparent about the difference between implemented functionality and future infrastructure work.

| Area | Current implementation described by the project | Potential next step |
|---|---|---|
| Job execution | In-process virtual-thread executor | Durable queue/worker execution |
| Kafka | Kafka starter and local broker are present in the stack; review jobs are not yet consumed from Kafka | Kafka-backed workers |
| PDF text | PDFBox text extraction | OCR for scanned PDFs |
| File storage | Local filesystem implementation | Google Cloud Storage |
| SSE event history | In-memory, per-instance event history with bounded replay | Shared or persisted event log |
| AI output | Structured output validation and retry/normalisation | Stronger provenance and independent verification |
| Related work | Semantic Scholar retrieval | Broader scholarly data sources and citation verification |
| Authentication | JWT bearer token and OAuth2 | Evaluate HttpOnly-cookie/BFF session option |
| Testing | Application test coverage is a work in progress | End-to-end and load testing |

### Why these limitations matter

- **In-process jobs:** a process restart can interrupt work that has not been persisted as complete.
- **Local file storage:** container-local files are not a durable shared storage layer across instances.
- **In-memory SSE replay:** an instance change or restart can make prior event history unavailable.
- **No OCR:** scanned PDFs need text supplied through the fallback until OCR is implemented.
- **LLM uncertainty:** structured output validation improves format reliability, not factual correctness.
- **Semantic Scholar coverage:** search results are not a guarantee of exhaustive literature coverage.
- **Kafka not yet used for review consumption:** having Kafka in the local infrastructure does not mean the current review executor is Kafka-backed.

---

## 🗺️ Roadmap

### Reliability and scale

- [ ] Durable Kafka-backed review workers.
- [ ] Persisted or shared SSE event history.
- [ ] Object storage for manuscript files.
- [ ] Idempotent review scheduling and recovery.
- [ ] Load testing for concurrent review jobs.

### Research intelligence

- [ ] OCR for scanned manuscripts.
- [ ] Citation and reference verification.
- [ ] Stronger evidence provenance for every finding.
- [ ] Version-to-version manuscript review comparison.
- [ ] More configurable reviewer rubrics.

### Researcher experience

- [ ] Export reports as PDF and DOCX.
- [ ] Review history and comparison.
- [ ] Paper library pagination, filters, and sorting.
- [ ] Better report navigation and annotation.
- [ ] Accessible keyboard-first workflows.

### Quality and security

- [ ] End-to-end tests for complete user journeys.
- [ ] OpenAPI-generated frontend client types.
- [ ] Accessibility audit.
- [ ] Rate limiting on authentication and uploads.
- [ ] Malware scanning for uploaded files.
- [ ] Evaluate HttpOnly-cookie session architecture.

---

## 🤖 Frontend development with Antigravity

The ReviewerTwo frontend was developed with assistance from **Google Antigravity**.

Antigravity supported frontend implementation work across the React and TypeScript application. The frontend source code, build configuration, API integration, and deployment configuration are maintained in the `reviewertwo-web/` directory.

The use of an AI-assisted development environment is disclosed here for transparency. It does not imply that generated code is automatically correct or that engineering review is unnecessary. The application must still be tested against the backend API contract and the deployed environment.

---

## 🏆 Why this matters

| Dimension | ReviewerTwo's contribution |
|---|---|
| Research accessibility | Makes structured pre-submission feedback more accessible to students and early-career researchers |
| Multi-agent evaluation | Separates methodology, novelty, and writing into specialised reviewer roles |
| AI integration | Uses Google Gemini through Spring AI for manuscript analysis and synthesis |
| Real-time engineering | Uses authenticated, fetch-based SSE with reconnect support |
| Evidence and traceability | Links findings to manuscript passages and stores version-specific review jobs |
| Literature grounding | Uses retrieved Semantic Scholar results as the basis for novelty comparison |
| Backend engineering | Combines Java 21, Spring Boot, virtual threads, PostgreSQL, JWT, and OAuth2 |
| Responsible AI | Communicates uncertainty and labels reports as simulated reviews |

ReviewerTwo aims to make one important part of research more iterative: receiving critical feedback before the manuscript reaches a formal reviewer.

---

## 🤝 Contributing

Contributions, bug reports, and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Keep backend and frontend API contracts in sync.
4. Add or update tests for behavior changes.
5. Run the relevant build and lint checks.
6. Open a pull request with a clear description and verification steps.

For backend changes:

```bash
cd reviewertwo-api
./mvnw test
```

For frontend changes:

```bash
cd reviewertwo-web
npm run lint
npm run build
```

Do not include API keys, OAuth secrets, JWT signing keys, database credentials, unpublished manuscripts, or user data in commits, issues, screenshots, or pull requests.

---

## 📜 License

ReviewerTwo is released under the **MIT License**. You may use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software, subject to the conditions in the license.

See the [`LICENSE`](LICENSE) file for the complete, original MIT License text.

---

## 🙏 Acknowledgements

- [Google Gemini](https://ai.google.dev/) — model capability used for manuscript analysis and review generation.
- [Spring AI](https://spring.io/projects/spring-ai) — Spring-based model integration.
- [Semantic Scholar](https://www.semanticscholar.org/) — scholarly literature discovery.
- [Apache PDFBox](https://pdfbox.apache.org/) — PDF text extraction.
- [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), and [Vite](https://vite.dev/) — frontend platform.
- [Google Antigravity](https://antigravity.google/) — AI-assisted frontend development.
- [Spring Boot](https://spring.io/projects/spring-boot), [PostgreSQL](https://www.postgresql.org/), and the open-source ecosystem used throughout the project.

---

## 👨‍💻 Built by

**Shashank M N**  
M.Tech — Computer Science and Engineering  
Lovely Professional University

- GitHub: [@Shashank07-debug](https://github.com/Shashank07-debug)
- Project: [ReviewerTwo](https://github.com/Shashank07-debug/ReviewTwo)

---

<div align="center">

### 📜 License

**ReviewerTwo** is open-source software licensed under the [MIT License](LICENSE).

Copyright © 2026 **Shashank M N**

You are free to use, modify, distribute, and commercially use this software, subject to the terms of the MIT License.

[View Full MIT License](LICENSE)

<br/>

**Made with ☕, Gemini, and a healthy fear of Reviewer #2.**

*ReviewerTwo — Meet Reviewer #2 before the journal does.*

</div>
