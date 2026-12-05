const DEFAULT_API_ORIGIN = "https://reviewertwo-api-44836213961.asia-south1.run.app";

function resolveApiOrigin(): string {
  const raw =
    (import.meta.env.VITE_API_ORIGIN as string | undefined) ||
    (import.meta.env.VITE_API_BASE_URL as string | undefined);
  if (raw && raw.trim() !== "") {
    return raw.trim().replace(/\/+$/, "");
  }
  return DEFAULT_API_ORIGIN;
}

function resolveApiBase(origin: string): string {
  const raw = import.meta.env.VITE_API_BASE as string | undefined;
  if (raw && raw.trim() !== "") {
    return raw.trim().replace(/\/+$/, "");
  }
  return `${origin}/api/v1`;
}

function resolveOtpLength(): number {
  const raw = Number(import.meta.env.VITE_OTP_LENGTH);
  if (Number.isInteger(raw) && raw >= 4 && raw <= 8) {
    return raw;
  }
  return 4;
}

export const API_ORIGIN = resolveApiOrigin();
export const API_BASE = resolveApiBase(API_ORIGIN);
export const OTP_LENGTH = resolveOtpLength();

export const TOKEN_KEY = "rt_token";
export const RETURN_TO_KEY = "rt_return_to";
export const AUTH_NOTICE_KEY = "rt_auth_notice";
export const SESSION_ACTIVE_KEY = "rt_session_active";

export const getToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = (token: string): void => {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* ignore storage errors */
  }
};

export const clearToken = (): void => {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore storage errors */
  }
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export interface ApiProblemBody {
  status?: number;
  detail?: string;
  code?: string;
  message?: string;
  error?: string;
  title?: string;
  paperId?: string;
  id?: string;
  [key: string]: unknown;
}

export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  role?: string | null;
  emailVerified?: boolean;
  provider?: string | null;
  createdAt?: string | null;
}

export interface SignupResponse {
  message?: string;
  expiresInSeconds?: number;
  resendAfterSeconds?: number;
}

export interface AuthTokenResponse {
  token: string;
  expiresAt?: string;
  user?: AuthUser;
}

export interface OtpRequestResponse {
  message?: string;
  expiresInSeconds?: number;
  resendAfterSeconds?: number;
}

export interface PaperVersionInfo {
  id?: string;
  versionId?: string;
  versionNumber?: number;
  parseStatus?: string;
  createdAt?: string;
}

export interface PaperSummary {
  id: string;
  paperId?: string;
  title: string;
  createdAt?: string;
  updatedAt?: string;
  latestVersionId?: string;
  versionId?: string;
  currentVersionId?: string;
  parseStatus?: string;
  status?: string;
  reviewStatus?: string;
  latestReviewId?: string;
  reviewJobId?: string;
  latestVersion?: PaperVersionInfo;
  currentVersion?: PaperVersionInfo;
  versions?: PaperVersionInfo[];
  latestReview?: {
    id?: string;
    jobId?: string;
    status?: string;
  };
  [key: string]: unknown;
}

export interface PaperSection {
  id?: string;
  ref?: string;
  sectionRef?: string;
  heading?: string;
  title?: string;
  name?: string;
  section?: string;
  wordCount?: number;
  words?: number;
  preview?: string;
  snippet?: string;
  excerpt?: string;
  [key: string]: unknown;
}

export interface PassageResponse {
  versionId?: string;
  ref?: string;
  heading?: string;
  title?: string;
  section?: string;
  text?: string;
  content?: string;
  passage?: string;
  excerpt?: string;
  quote?: string;
  body?: string;
  [key: string]: unknown;
}

export interface StartReviewResponse {
  jobId?: string;
  id?: string;
  reviewJobId?: string;
  status?: string;
  [key: string]: unknown;
}

export interface ReviewerIssue {
  title?: string;
  text?: string;
  summary?: string;
  description?: string;
  severity?: "high" | "medium" | "low" | string;
  sectionRef?: string;
  ref?: string;
  passageRef?: string;
  quote?: string;
  recommendation?: string;
  [key: string]: unknown;
}

export interface ReviewerAssessment {
  category?: string;
  reviewer?: string;
  name?: string;
  title?: string;
  status?: string;
  score?: number | string;
  summary?: string;
  overview?: string;
  error?: string;
  message?: string;
  strengths?: unknown[];
  weaknesses?: unknown[];
  issues?: unknown[];
  recommendations?: unknown[];
  evidenceQuotes?: unknown[];
  passageRef?: string;
  passageRefs?: unknown[];
  [key: string]: unknown;
}

export interface ReviewReport {
  jobId?: string;
  id?: string;
  paperId?: string;
  versionId?: string;
  status?: string;
  verdict?: string;
  recommendation?: string;
  metaReview?: string;
  metaSummary?: string;
  overallSummary?: string;
  overallScore?: number | string;
  disclaimer?: string;
  reviewers?: ReviewerAssessment[] | Record<string, ReviewerAssessment>;
  reviews?: ReviewerAssessment[];
  [key: string]: unknown;
}

export interface RelatedPaperItem {
  id?: string;
  paperId?: string;
  title?: string;
  authors?: string[] | Array<{ name?: string; fullName?: string }> | string;
  year?: number | string;
  publishedYear?: number | string;
  venue?: string;
  journal?: string;
  conference?: string;
  source?: string;
  url?: string;
  link?: string;
  arxivUrl?: string;
  doiUrl?: string;
  abstract?: string;
  summary?: string;
  snippet?: string;
  reason?: string;
  relevance?: string;
  [key: string]: unknown;
}

export interface RelatedPapersResponse {
  status?: string;
  reason?: string;
  message?: string;
  items?: RelatedPaperItem[];
  papers?: RelatedPaperItem[];
  relatedPapers?: RelatedPaperItem[];
  related?: RelatedPaperItem[];
  results?: RelatedPaperItem[];
  [key: string]: unknown;
}

export type SseEvent = { id?: string; event: string; data: string };

const FRIENDLY_BY_CODE: Record<string, string> = {
  RATE_LIMITED: "Too many requests — please wait a minute and try again.",
  FILE_TOO_LARGE: "File exceeds the 20 MB limit.",
  NOT_A_PDF: "Please upload a PDF file.",
  NOT_A_RESEARCH_PAPER: "This doesn't look like a research paper.",
  EMAIL_TAKEN: "An account with this email already exists.",
  EMAIL_NOT_VERIFIED: "Please verify your email address with the 4-digit code we sent you.",
  USE_GOOGLE_LOGIN: "This account uses Google sign-in. Continue with Google to access it.",
  WRONG_PASSWORD: "Incorrect email or password.",
  USER_NOT_FOUND: "We couldn't find an account with that email.",
  INVALID_OTP: "That code didn't match. Please check your inbox and try again.",
  OTP_EXPIRED: "That verification code has expired. Request a new code to continue.",
  OTP_ATTEMPTS: "Too many incorrect attempts. Please request a fresh verification code.",
  NO_TEXT: "We couldn't extract readable text from that PDF. You can paste the manuscript text instead.",
  INVALID_STATE: "This manuscript does not have parsed text ready yet. Paste text or upload a readable PDF first.",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanUnsafeText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("{") || trimmed.startsWith("[") || trimmed.startsWith("<")) {
    return "";
  }
  if (/^HTTP\s+\d{3}\b/i.test(trimmed) || /^Request failed/i.test(trimmed)) {
    return "";
  }
  return trimmed;
}

export function mapApiErrorMessage(status: number, body: unknown, code?: string | null): string {
  const normalizedCode = code ? code.trim().toUpperCase() : "";
  if (normalizedCode && FRIENDLY_BY_CODE[normalizedCode]) {
    return FRIENDLY_BY_CODE[normalizedCode];
  }

  if (status === 0) {
    return "Couldn't connect — check your connection and try again.";
  }
  if (status === 413) {
    return FRIENDLY_BY_CODE.FILE_TOO_LARGE;
  }
  if (status === 429) {
    return FRIENDLY_BY_CODE.RATE_LIMITED;
  }
  if (status === 401) {
    return "Please sign in to continue.";
  }
  if (status === 403) {
    return "You don't have permission to perform this action.";
  }
  if (status === 404) {
    return "The requested item could not be found.";
  }
  if (status >= 500) {
    return "Our servers hit a temporary snag. Please try again in a moment.";
  }

  if (isRecord(body)) {
    const candidate =
      (typeof body.detail === "string" && body.detail) ||
      (typeof body.message === "string" && body.message) ||
      (typeof body.error === "string" && body.error) ||
      "";
    const cleaned = cleanUnsafeText(candidate);
    if (cleaned) return cleaned;
  }

  if (typeof body === "string") {
    const cleaned = cleanUnsafeText(body);
    if (cleaned) return cleaned;
  }

  return "Something went wrong. Please try again.";
}

export class ApiError extends Error {
  status: number;
  code: string | null;
  detail: string | null;
  body: unknown;

  constructor(status: number, body: unknown) {
    const parsedCode =
      isRecord(body) && typeof body.code === "string" ? body.code.trim().toUpperCase() : null;
    const parsedDetail =
      isRecord(body) && typeof body.detail === "string"
        ? body.detail.trim()
        : isRecord(body) && typeof body.message === "string"
          ? body.message.trim()
          : null;
    const friendly = mapApiErrorMessage(status, body, parsedCode);
    super(friendly);
    this.name = "ApiError";
    this.status = status;
    this.code = parsedCode;
    this.detail = parsedDetail;
    this.body = body;
  }
}

type ReqInit = Omit<RequestInit, "body"> & {
  json?: unknown;
  body?: BodyInit | null;
  auth?: boolean;
};

function handleProtectedUnauthorized(): void {
  clearToken();
  try {
    sessionStorage.removeItem(SESSION_ACTIVE_KEY);
    const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (
      currentPath.startsWith("/") &&
      !currentPath.startsWith("/login") &&
      !currentPath.startsWith("/signup") &&
      !currentPath.startsWith("/verify") &&
      !currentPath.startsWith("/oauth2/callback")
    ) {
      sessionStorage.setItem(RETURN_TO_KEY, currentPath);
    }
    sessionStorage.setItem(AUTH_NOTICE_KEY, "session_expired");
  } catch {
    /* ignore sessionStorage failures */
  }
  const path = window.location.pathname;
  if (
    !path.startsWith("/login") &&
    !path.startsWith("/signup") &&
    !path.startsWith("/verify") &&
    !path.startsWith("/oauth2/callback")
  ) {
    window.location.href = "/login";
  }
}

function parseResponsePayload(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function request<T = unknown>(path: string, init: ReqInit = {}): Promise<T> {
  const { json, body, auth = true, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (auth) {
    const token = getToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let finalBody: BodyInit | null | undefined = body;
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    finalBody = JSON.stringify(json);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers,
      body: finalBody,
    });
  } catch (err) {
    if (err instanceof TypeError) {
      throw new ApiError(0, null);
    }
    throw err;
  }

  const text = await res.text();
  const data = parseResponsePayload(text);

  if (res.status === 401 && auth) {
    handleProtectedUnauthorized();
  }

  if (!res.ok) {
    throw new ApiError(res.status, data);
  }

  return data as T;
}

// ---------- Auth endpoints (public routes omit Authorization header) ----------

export function signup(
  name: string,
  email: string,
  password: string
): Promise<SignupResponse> {
  return request<SignupResponse>("/auth/signup", {
    method: "POST",
    auth: false,
    json: {
      name: name.trim(),
      email: normalizeEmail(email),
      password,
    },
  });
}

export async function login(email: string, password: string): Promise<AuthTokenResponse> {
  const data = await request<AuthTokenResponse>("/auth/login", {
    method: "POST",
    auth: false,
    json: {
      email: normalizeEmail(email),
      password,
    },
  });
  if (data?.token) {
    setToken(data.token);
  }
  return data;
}

export function requestOtp(email: string): Promise<OtpRequestResponse> {
  return request<OtpRequestResponse>("/auth/otp/request", {
    method: "POST",
    auth: false,
    json: {
      email: normalizeEmail(email),
    },
  });
}

export async function verifyOtp(
  email: string,
  code: string
): Promise<AuthTokenResponse> {
  const data = await request<AuthTokenResponse>("/auth/otp/verify", {
    method: "POST",
    auth: false,
    json: {
      email: normalizeEmail(email),
      code: code.trim(),
    },
  });
  if (data?.token) {
    setToken(data.token);
  }
  return data;
}

export function me(): Promise<AuthUser> {
  return request<AuthUser>("/auth/me", { method: "GET", auth: true });
}

export async function checkSession(): Promise<AuthUser | null> {
  const token = getToken();
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      if (res.status === 401) clearToken();
      return null;
    }
    return (await res.json()) as AuthUser;
  } catch {
    return null;
  }
}

// ---------- Papers endpoints ----------

export function listPapers(): Promise<PaperSummary[]> {
  return request<PaperSummary[]>("/papers", { method: "GET", auth: true });
}

export interface UploadPaperOptions {
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export function uploadPaper(
  title: string,
  file: File,
  options: UploadPaperOptions = {}
): Promise<PaperSummary> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("title", title.trim());
    form.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}/papers`);

    const token = getToken();
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    const abortHandler = () => {
      xhr.abort();
    };

    if (options.signal) {
      if (options.signal.aborted) {
        reject(new DOMException("Upload aborted", "AbortError"));
        return;
      }
      options.signal.addEventListener("abort", abortHandler, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0 && options.onProgress) {
        const pct = Math.min(100, Math.max(0, Math.round((event.loaded / event.total) * 100)));
        options.onProgress(pct);
      }
    };

    xhr.onload = () => {
      options.signal?.removeEventListener("abort", abortHandler);
      const data = parseResponsePayload(xhr.responseText);

      if (xhr.status === 401) {
        handleProtectedUnauthorized();
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        options.onProgress?.(100);
        resolve(data as PaperSummary);
        return;
      }

      reject(new ApiError(xhr.status, data));
    };

    xhr.onerror = () => {
      options.signal?.removeEventListener("abort", abortHandler);
      reject(new ApiError(0, null));
    };

    xhr.onabort = () => {
      options.signal?.removeEventListener("abort", abortHandler);
      reject(new DOMException("Upload aborted", "AbortError"));
    };

    xhr.send(form);
  });
}

export function pasteText(paperId: string, text: string): Promise<PaperSummary> {
  return request<PaperSummary>(`/papers/${encodeURIComponent(paperId)}/text`, {
    method: "POST",
    auth: true,
    json: { text },
  });
}

export function deletePaper(paperId: string): Promise<void> {
  return request<void>(`/papers/${encodeURIComponent(paperId)}`, {
    method: "DELETE",
    auth: true,
  });
}

export function getSections(versionId: string): Promise<PaperSection[]> {
  return request<PaperSection[]>(
    `/versions/${encodeURIComponent(versionId)}/sections`,
    { method: "GET", auth: true }
  );
}

function buildFallbackRefs(rawRef: string): string[] {
  const candidates: string[] = [];
  const trimmed = rawRef.trim();

  // Split comma-separated refs first
  for (const part of trimmed.split(",")) {
    const cleanPart = part.trim();
    if (!cleanPart) continue;
    if (cleanPart !== trimmed && !candidates.includes(cleanPart)) {
      candidates.push(cleanPart);
    }
    if (cleanPart.includes("#")) {
      const base = cleanPart.split("#")[0].trim();
      if (base && base !== trimmed && !candidates.includes(base)) {
        candidates.push(base);
      }
    }
  }

  return candidates;
}

export async function getPassage(
  versionId: string,
  ref: string
): Promise<PassageResponse> {
  const normalizedRef = ref.trim();
  const fetchOne = (targetRef: string) =>
    request<PassageResponse>(
      `/passage?versionId=${encodeURIComponent(versionId)}&ref=${encodeURIComponent(targetRef)}`,
      { method: "GET", auth: true }
    );

  try {
    return await fetchOne(normalizedRef);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      const fallbacks = buildFallbackRefs(normalizedRef);
      for (const candidate of fallbacks) {
        try {
          return await fetchOne(candidate);
        } catch (fallbackErr) {
          if (!(fallbackErr instanceof ApiError && fallbackErr.status === 404)) {
            throw fallbackErr;
          }
        }
      }
    }
    throw err;
  }
}

// ---------- Reviews endpoints ----------

export function startReview(paperId: string): Promise<StartReviewResponse> {
  return request<StartReviewResponse>(
    `/papers/${encodeURIComponent(paperId)}/reviews`,
    { method: "POST", auth: true }
  );
}

export function getReport(jobId: string): Promise<ReviewReport> {
  return request<ReviewReport>(`/reviews/${encodeURIComponent(jobId)}`, {
    method: "GET",
    auth: true,
  });
}

export function getRelated(jobId: string): Promise<RelatedPapersResponse> {
  return request<RelatedPapersResponse>(
    `/reviews/${encodeURIComponent(jobId)}/related`,
    { method: "GET", auth: true }
  );
}

export async function streamReview(
  jobId: string,
  onEvent: (e: SseEvent) => void,
  opts: { lastEventId?: string; signal?: AbortSignal; onOpen?: () => void } = {}
): Promise<void> {
  const headers = new Headers({ Accept: "text/event-stream" });
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (opts.lastEventId) headers.set("Last-Event-ID", opts.lastEventId);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/reviews/${encodeURIComponent(jobId)}/stream`, {
      headers,
      signal: opts.signal,
    });
  } catch (err) {
    if (err instanceof TypeError) {
      throw new ApiError(0, null);
    }
    throw err;
  }

  if (res.status === 401) {
    handleProtectedUnauthorized();
  }

  if (!res.ok || !res.body) {
    const rawText = await res.text().catch(() => "");
    throw new ApiError(res.status, parseResponsePayload(rawText));
  }

  opts.onOpen?.();

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      let id: string | undefined;
      let event = "message";
      const dataLines: string[] = [];
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith(":")) continue;
        if (line.startsWith("id:")) id = line.slice(3).trim();
        else if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
      }
      if (dataLines.length > 0 || id) {
        onEvent({ id, event, data: dataLines.join("\n") });
      }
    }
  }
}
