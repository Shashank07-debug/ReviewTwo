"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isRecord = isRecord;
exports.pickString = pickString;
exports.getErrorMessage = getErrorMessage;
exports.extractPapersList = extractPapersList;
exports.getPaperId = getPaperId;
exports.getPaperTitle = getPaperTitle;
exports.getPaperCreatedAt = getPaperCreatedAt;
exports.getPaperVersionId = getPaperVersionId;
exports.getPaperStatus = getPaperStatus;
exports.getPaperReviewJobId = getPaperReviewJobId;
exports.formatDateLabel = formatDateLabel;
exports.extractSectionsList = extractSectionsList;
const api_1 = require("../api");
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function pickString(obj, keys) {
    if (!isRecord(obj))
        return null;
    for (const key of keys) {
        const val = obj[key];
        if (typeof val === "string" && val.trim() !== "")
            return val.trim();
        if (typeof val === "number" && Number.isFinite(val))
            return String(val);
    }
    return null;
}
function getErrorMessage(err) {
    if (err instanceof api_1.ApiError) {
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
    if (err instanceof Error)
        return err.message;
    return "Request failed";
}
function extractPapersList(data) {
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
function getPaperId(paper) {
    return pickString(paper, ["id", "paperId", "_id"]) ?? "";
}
function getPaperTitle(paper) {
    return pickString(paper, ["title", "name", "filename"]) ?? "Untitled manuscript";
}
function getPaperCreatedAt(paper) {
    return pickString(paper, ["createdAt", "created_at", "uploadedAt", "updatedAt"]);
}
function getPaperVersionId(paper) {
    const direct = pickString(paper, [
        "versionId",
        "version_id",
        "currentVersionId",
        "latestVersionId",
    ]);
    if (direct)
        return direct;
    if (isRecord(paper)) {
        const latest = paper.latestVersion ?? paper.currentVersion;
        const nested = pickString(latest, ["id", "versionId", "version_id"]);
        if (nested)
            return nested;
        if (Array.isArray(paper.versions) && paper.versions.length > 0) {
            const first = paper.versions[0];
            const fromArr = pickString(first, ["id", "versionId", "version_id"]);
            if (fromArr)
                return fromArr;
        }
    }
    return null;
}
function getPaperStatus(paper) {
    const direct = pickString(paper, ["reviewStatus", "status", "state"]);
    if (direct)
        return direct;
    if (isRecord(paper) && isRecord(paper.latestReview)) {
        return pickString(paper.latestReview, ["status", "state"]);
    }
    return null;
}
function getPaperReviewJobId(paper) {
    const direct = pickString(paper, ["latestReviewId", "reviewJobId", "jobId"]);
    if (direct)
        return direct;
    if (isRecord(paper) && isRecord(paper.latestReview)) {
        return pickString(paper.latestReview, ["jobId", "id"]);
    }
    return null;
}
function formatDateLabel(raw) {
    if (!raw)
        return "—";
    const parsed = Date.parse(raw);
    if (Number.isNaN(parsed))
        return raw;
    return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(new Date(parsed));
}
function extractSectionsList(data) {
    if (Array.isArray(data))
        return data.filter(isRecord);
    if (isRecord(data)) {
        for (const key of ["sections", "items", "content", "data"]) {
            if (Array.isArray(data[key])) {
                return data[key].filter(isRecord);
            }
        }
    }
    return [];
}
