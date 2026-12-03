"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRelated = exports.getReport = exports.startReview = exports.getPassage = exports.getSections = exports.deletePaper = exports.pasteText = exports.listPapers = exports.me = exports.signup = exports.ApiError = exports.clearToken = exports.setToken = exports.getToken = void 0;
exports.login = login;
exports.uploadPaper = uploadPaper;
exports.streamReview = streamReview;
const BASE_URL = import.meta.env.VITE_API_BASE_URL ??
    "https://reviewertwo-api-44836213961.asia-south1.run.app";
const TOKEN_KEY = "rt_token";
const getToken = () => localStorage.getItem(TOKEN_KEY);
exports.getToken = getToken;
const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
exports.setToken = setToken;
const clearToken = () => localStorage.removeItem(TOKEN_KEY);
exports.clearToken = clearToken;
class ApiError extends Error {
    status;
    body;
    constructor(status, body) {
        super(typeof body === "string" && body ? body : `Request failed (${status})`);
        this.status = status;
        this.body = body;
    }
}
exports.ApiError = ApiError;
async function request(path, init = {}) {
    const { json, body, ...rest } = init;
    const headers = new Headers(rest.headers);
    const token = (0, exports.getToken)();
    if (token)
        headers.set("Authorization", `Bearer ${token}`);
    let finalBody = body;
    if (json !== undefined) {
        headers.set("Content-Type", "application/json");
        finalBody = JSON.stringify(json);
    }
    let res;
    try {
        res = await fetch(`${BASE_URL}${path}`, { ...rest, headers, body: finalBody });
    }
    catch (err) {
        if (err instanceof TypeError) {
            throw new ApiError(0, "Cannot reach API. Is the backend running on port 8077 and the dev server restarted?");
        }
        throw err;
    }
    const text = await res.text();
    let data = text;
    try {
        data = text ? JSON.parse(text) : null;
    }
    catch {
        /* keep raw text */
    }
    console.debug("[api]", rest.method ?? "GET", path, res.status, data);
    if (res.status === 401) {
        (0, exports.clearToken)();
        const p = window.location.pathname;
        if (!p.startsWith("/login") && !p.startsWith("/signup")) {
            window.location.href = "/login";
        }
    }
    if (!res.ok)
        throw new ApiError(res.status, data);
    return data;
}
// ---------- auth ----------
const signup = (name, email, password) => request("/api/v1/auth/signup", { method: "POST", json: { name, email, password } });
exports.signup = signup;
async function login(email, password) {
    const data = await request("/api/v1/auth/login", {
        method: "POST",
        json: { email, password },
    });
    const token = data?.token ?? data?.accessToken ?? data?.access_token ?? data?.jwt ?? data?.data?.token;
    if (token)
        (0, exports.setToken)(token);
    return data;
}
const me = () => request("/api/v1/auth/me");
exports.me = me;
// ---------- papers ----------
const listPapers = () => request("/api/v1/papers");
exports.listPapers = listPapers;
function uploadPaper(title, file) {
    const form = new FormData();
    form.append("file", file);
    return request(`/api/v1/papers?title=${encodeURIComponent(title)}`, {
        method: "POST",
        body: form, // do not set Content-Type; the browser adds the multipart boundary
    });
}
const pasteText = (paperId, text) => request(`/api/v1/papers/${paperId}/text`, { method: "POST", json: { text } });
exports.pasteText = pasteText;
const deletePaper = (paperId) => request(`/api/v1/papers/${paperId}`, { method: "DELETE" });
exports.deletePaper = deletePaper;
const getSections = (versionId) => request(`/api/v1/versions/${versionId}/sections`);
exports.getSections = getSections;
const getPassage = (versionId, ref) => request(`/api/v1/passage?versionId=${encodeURIComponent(versionId)}&ref=${encodeURIComponent(ref)}`);
exports.getPassage = getPassage;
// ---------- reviews ----------
const startReview = (paperId) => request(`/api/v1/papers/${paperId}/reviews`, { method: "POST" });
exports.startReview = startReview;
const getReport = (jobId) => request(`/api/v1/reviews/${jobId}`);
exports.getReport = getReport;
const getRelated = (jobId) => request(`/api/v1/reviews/${jobId}/related`);
exports.getRelated = getRelated;
async function streamReview(jobId, onEvent, opts = {}) {
    const headers = new Headers({ Accept: "text/event-stream" });
    const token = (0, exports.getToken)();
    if (token)
        headers.set("Authorization", `Bearer ${token}`);
    if (opts.lastEventId)
        headers.set("Last-Event-ID", opts.lastEventId);
    const res = await fetch(`${BASE_URL}/api/v1/reviews/${jobId}/stream`, {
        headers,
        signal: opts.signal,
    });
    if (!res.ok || !res.body)
        throw new ApiError(res.status, await res.text());
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
        const { done, value } = await reader.read();
        if (done)
            break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? "";
        for (const block of blocks) {
            let id;
            let event = "message";
            const dataLines = [];
            for (const line of block.split(/\r?\n/)) {
                if (line.startsWith(":"))
                    continue; // comment / keepalive
                if (line.startsWith("id:"))
                    id = line.slice(3).trim();
                else if (line.startsWith("event:"))
                    event = line.slice(6).trim();
                else if (line.startsWith("data:"))
                    dataLines.push(line.slice(5).replace(/^ /, ""));
            }
            if (dataLines.length || id)
                onEvent({ id, event, data: dataLines.join("\n") });
        }
    }
}
