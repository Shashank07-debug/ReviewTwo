const PRODUCTION_API_URL = "https://reviewertwo-api-44836213961.asia-south1.run.app";
const RAW_API_BASE_URL = import.meta.env.VITE_API_BASE_URL as string | undefined;
const BASE_URL: string =
  RAW_API_BASE_URL !== undefined && RAW_API_BASE_URL.trim() !== ""
    ? RAW_API_BASE_URL.trim().replace(/\/+$/, "")
    : import.meta.env.PROD
      ? PRODUCTION_API_URL
      : "";
const TOKEN_KEY = "rt_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown) {
    super(typeof body === "string" && body ? body : `Request failed (${status})`);
    this.status = status;
    this.body = body;
  }
}

type ReqInit = Omit<RequestInit, "body"> & { json?: unknown; body?: BodyInit | null };

async function request<T = any>(path: string, init: ReqInit = {}): Promise<T> {
  const { json, body, ...rest } = init;
  const headers = new Headers(rest.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let finalBody: BodyInit | null | undefined = body;
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    finalBody = JSON.stringify(json);
  }
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, { ...rest, headers, body: finalBody });
  } catch (err) {
    if (err instanceof TypeError) {
      throw new ApiError(
        0,
        "Cannot reach API. Is the backend running on port 8077 and the dev server restarted?"
      );
    }
    throw err;
  }
  const text = await res.text();
  let data: any = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* keep raw text */
  }
  console.debug("[api]", rest.method ?? "GET", path, res.status, data);
  if (res.status === 401) {
    clearToken();
    const p = window.location.pathname;
    if (!p.startsWith("/login") && !p.startsWith("/signup")) {
      window.location.href = "/login";
    }
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

// ---------- auth ----------
export const signup = (name: string, email: string, password: string) =>
  request("/api/v1/auth/signup", { method: "POST", json: { name, email, password } });

export async function login(email: string, password: string) {
  const data: any = await request("/api/v1/auth/login", {
    method: "POST",
    json: { email, password },
  });
  const token =
    data?.token ?? data?.accessToken ?? data?.access_token ?? data?.jwt ?? data?.data?.token;
  if (token) setToken(token);
  return data;
}

export const me = () => request("/api/v1/auth/me");

// ---------- papers ----------
export const listPapers = () => request<any[]>("/api/v1/papers");

export function uploadPaper(title: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return request(`/api/v1/papers?title=${encodeURIComponent(title)}`, {
    method: "POST",
    body: form, // do not set Content-Type; the browser adds the multipart boundary
  });
}

export const pasteText = (paperId: string, text: string) =>
  request(`/api/v1/papers/${paperId}/text`, { method: "POST", json: { text } });

export const deletePaper = (paperId: string) =>
  request(`/api/v1/papers/${paperId}`, { method: "DELETE" });

export const getSections = (versionId: string) =>
  request(`/api/v1/versions/${versionId}/sections`);

export const getPassage = (versionId: string, ref: string) =>
  request(
    `/api/v1/passage?versionId=${encodeURIComponent(versionId)}&ref=${encodeURIComponent(ref)}`
  );

// ---------- reviews ----------
export const startReview = (paperId: string) =>
  request(`/api/v1/papers/${paperId}/reviews`, { method: "POST" });

export const getReport = (jobId: string) => request(`/api/v1/reviews/${jobId}`);

export const getRelated = (jobId: string) => request(`/api/v1/reviews/${jobId}/related`);

// ---------- SSE (fetch-based so the Authorization header works) ----------
export type SseEvent = { id?: string; event: string; data: string };

export async function streamReview(
  jobId: string,
  onEvent: (e: SseEvent) => void,
  opts: { lastEventId?: string; signal?: AbortSignal } = {}
): Promise<void> {
  const headers = new Headers({ Accept: "text/event-stream" });
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (opts.lastEventId) headers.set("Last-Event-ID", opts.lastEventId);

  const res = await fetch(`${BASE_URL}/api/v1/reviews/${jobId}/stream`, {
    headers,
    signal: opts.signal,
  });
  if (!res.ok || !res.body) throw new ApiError(res.status, await res.text());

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
        if (line.startsWith(":")) continue; // comment / keepalive
        if (line.startsWith("id:")) id = line.slice(3).trim();
        else if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
      }
      if (dataLines.length || id) onEvent({ id, event, data: dataLines.join("\n") });
    }
  }
}
