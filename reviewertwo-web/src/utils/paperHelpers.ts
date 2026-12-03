import { ApiError } from "../api";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function pickString(obj: unknown, keys: string[]): string | null {
  if (!isRecord(obj)) return null;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim() !== "") return val.trim();
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
  }
  return null;
}

export function getErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0) {
      return err.message;
    }
    if (err.status >= 502 && err.status <= 504) {
      return import.meta.env.PROD
        ? `HTTP ${err.status}: Backend API is temporarily unreachable.`
        : `HTTP ${err.status}: Cannot reach backend API on port 8077. Verify the backend server is running.`;
    }
    if (isRecord(err.body)) {
      const bodyMsg = pickString(err.body, ["message", "error", "detail", "title"]);
      if (bodyMsg) {
        return err.status > 0 ? `HTTP ${err.status}: ${bodyMsg}` : bodyMsg;
      }
    }
    if (typeof err.body === "string" && err.body.includes("ECONNREFUSED")) {
      return `HTTP ${err.status}: Connection refused by backend API on port 8077.`;
    }
    return err.status > 0 ? `HTTP ${err.status}: ${err.message}` : err.message;
  }
  if (err instanceof Error) return err.message;
  return "Request failed";
}

export function extractPapersList(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.filter(isRecord);
  }
  if (isRecord(data)) {
    for (const key of ["items", "content", "papers", "data", "results"]) {
      const candidate = data[key];
      if (Array.isArray(candidate)) {
        return candidate.filter(isRecord);
      }
    }
  }
  return [];
}

export function getPaperId(paper: unknown): string {
  return pickString(paper, ["id", "paperId", "_id"]) ?? "";
}

export function getPaperTitle(paper: unknown): string {
  return pickString(paper, ["title", "name", "filename"]) ?? "Untitled manuscript";
}

export function getPaperCreatedAt(paper: unknown): string | null {
  return pickString(paper, ["createdAt", "created_at", "uploadedAt", "updatedAt"]);
}

export function getPaperVersionId(paper: unknown): string | null {
  const direct = pickString(paper, [
    "versionId",
    "version_id",
    "currentVersionId",
    "latestVersionId",
  ]);
  if (direct) return direct;

  if (isRecord(paper)) {
    const latest = paper.latestVersion ?? paper.currentVersion;
    const nested = pickString(latest, ["id", "versionId", "version_id"]);
    if (nested) return nested;

    if (Array.isArray(paper.versions) && paper.versions.length > 0) {
      const first = paper.versions[0];
      const fromArr = pickString(first, ["id", "versionId", "version_id"]);
      if (fromArr) return fromArr;
    }
  }
  return null;
}

export function getPaperStatus(paper: unknown): string | null {
  const direct = pickString(paper, ["reviewStatus", "status", "state"]);
  if (direct) return direct;
  if (isRecord(paper) && isRecord(paper.latestReview)) {
    return pickString(paper.latestReview, ["status", "state"]);
  }
  return null;
}

export function getPaperReviewJobId(paper: unknown): string | null {
  const direct = pickString(paper, ["latestReviewId", "reviewJobId", "jobId"]);
  if (direct) return direct;
  if (isRecord(paper) && isRecord(paper.latestReview)) {
    return pickString(paper.latestReview, ["jobId", "id"]);
  }
  return null;
}

export function formatDateLabel(raw: string | null): string {
  if (!raw) return "—";
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return raw;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(parsed));
}

export function extractSectionsList(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data.filter(isRecord);
  if (isRecord(data)) {
    for (const key of ["sections", "items", "content", "data"]) {
      if (Array.isArray(data[key])) {
        return (data[key] as unknown[]).filter(isRecord);
      }
    }
  }
  return [];
}
