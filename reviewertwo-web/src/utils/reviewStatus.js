"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isOverallTerminalEvent = isOverallTerminalEvent;
exports.isOverallFailureEvent = isOverallFailureEvent;
exports.deriveReviewLifecycle = deriveReviewLifecycle;
exports.getOverallTone = getOverallTone;
exports.getReviewerTone = getReviewerTone;
const paperHelpers_1 = require("./paperHelpers");
const reviewHelpers_1 = require("./reviewHelpers");
const TERMINAL_DONE_TOKENS = [
    "done",
    "complete",
    "completed",
    "finished",
    "success",
    "succeeded",
];
const FAILURE_TOKENS = ["fail", "failed", "error", "errored", "aborted", "cancelled"];
const RUNNING_TOKENS = [
    "start",
    "started",
    "running",
    "progress",
    "in_progress",
    "reviewing",
    "analyzing",
    "evaluating",
    "working",
];
function matchesAny(text, tokens) {
    return tokens.some((token) => text.includes(token));
}
function normalizeStatusToken(raw) {
    if (!raw)
        return null;
    const lower = raw.trim().toLowerCase();
    if (matchesAny(lower, FAILURE_TOKENS))
        return "FAILED";
    if (matchesAny(lower, TERMINAL_DONE_TOKENS))
        return "DONE";
    if (matchesAny(lower, RUNNING_TOKENS))
        return "RUNNING";
    if (lower === "pending" || lower === "queued" || lower === "waiting")
        return "PENDING";
    return null;
}
function isOverallTerminalEvent(ev) {
    const eventName = ev.event.trim().toLowerCase();
    const payloadStatus = (ev.status ?? "").trim().toLowerCase();
    // Reviewer-specific completion (e.g. reviewer_completed) is NOT overall job completion
    const isReviewerScoped = eventName.startsWith("reviewer") ||
        (Boolean(ev.category) && !eventName.includes("review_") && !eventName.includes("job_"));
    if (isReviewerScoped) {
        return false;
    }
    if (eventName === "done" ||
        eventName === "complete" ||
        eventName === "completed" ||
        eventName === "review_completed" ||
        eventName === "review_done" ||
        eventName === "job_completed" ||
        eventName === "all_completed") {
        return true;
    }
    if (!ev.category &&
        (eventName.includes("done") ||
            eventName.includes("complete") ||
            eventName.includes("completed"))) {
        return true;
    }
    if ((0, paperHelpers_1.isRecord)(ev.parsedData) &&
        (ev.parsedData.final === true ||
            ev.parsedData.isFinal === true ||
            ev.parsedData.completed === true)) {
        return true;
    }
    if (!ev.category && matchesAny(payloadStatus, TERMINAL_DONE_TOKENS)) {
        return true;
    }
    return false;
}
function isOverallFailureEvent(ev) {
    const eventName = ev.event.trim().toLowerCase();
    const isReviewerScoped = eventName.startsWith("reviewer") || Boolean(ev.category);
    if (isReviewerScoped)
        return false;
    if (eventName.includes("failed") || eventName === "review_error" || eventName === "job_failed") {
        return true;
    }
    const payloadStatus = (ev.status ?? "").trim().toLowerCase();
    return !ev.category && matchesAny(payloadStatus, FAILURE_TOKENS);
}
function getEventReviewerStatus(ev) {
    const statusFromField = normalizeStatusToken(ev.status);
    if (statusFromField)
        return statusFromField;
    const eventLower = ev.event.trim().toLowerCase();
    if (matchesAny(eventLower, FAILURE_TOKENS))
        return "FAILED";
    if (matchesAny(eventLower, TERMINAL_DONE_TOKENS))
        return "DONE";
    if (matchesAny(eventLower, RUNNING_TOKENS))
        return "RUNNING";
    return null;
}
function pickBlockCategory(block) {
    const raw = (0, paperHelpers_1.pickString)(block, [
        "category",
        "reviewer",
        "reviewerCategory",
        "name",
        "role",
        "dimension",
        "type",
    ]);
    if (!raw)
        return null;
    const upper = raw.toUpperCase();
    for (const cat of reviewHelpers_1.REVIEWER_CATEGORIES) {
        if (upper.includes(cat))
            return cat;
    }
    return null;
}
function pickBlockScore(block) {
    for (const key of ["score", "overallScore", "rating", "grade"]) {
        const val = block[key];
        if (typeof val === "number" && Number.isFinite(val))
            return String(val);
        if (typeof val === "string" && val.trim() !== "")
            return val.trim();
    }
    return null;
}
function hasReportContent(block) {
    return Boolean((0, paperHelpers_1.pickString)(block, ["summary", "overview", "comment", "assessment", "text"]) ||
        pickBlockScore(block) ||
        (Array.isArray(block.strengths) && block.strengths.length > 0) ||
        (Array.isArray(block.weaknesses) && block.weaknesses.length > 0) ||
        (Array.isArray(block.recommendations) && block.recommendations.length > 0));
}
function formatReviewerLabel(status) {
    switch (status) {
        case "DONE":
            return "DONE";
        case "RUNNING":
            return "RUNNING";
        case "FAILED":
            return "FAILED";
        case "PENDING":
            return "PENDING";
    }
}
function formatOverallLabel(status) {
    switch (status) {
        case "IDLE":
            return "IDLE";
        case "CONNECTING":
            return "CONNECTING";
        case "REVIEWING":
            return "REVIEWING";
        case "COMPLETED":
            return "COMPLETED";
        case "FAILED":
            return "FAILED";
        case "CONNECTION_LOST":
            return "CONNECTION LOST";
    }
}
function formatConnectionLabel(state) {
    switch (state) {
        case "IDLE":
            return "Idle";
        case "CONNECTING":
            return "Connecting";
        case "CONNECTED":
            return "Connected";
        case "RECEIVING_EVENTS":
            return "Streaming events";
        case "RECONNECTING":
            return "Reconnecting";
        case "DISCONNECTED":
            return "Disconnected";
        case "CLOSED":
            return "Stream closed";
        case "FAILED":
            return "Connection lost";
    }
}
function deriveReviewLifecycle({ events, report, connectionState, }) {
    const reportObj = (0, paperHelpers_1.isRecord)(report) ? report : null;
    const reportStatusRaw = reportObj
        ? (0, paperHelpers_1.pickString)(reportObj, ["status", "state", "reviewStatus"])
        : null;
    const reportNormalized = normalizeStatusToken(reportStatusRaw);
    const reviewerBlocks = (0, reviewHelpers_1.extractReviewerBlocks)(report);
    const reviewers = reviewHelpers_1.REVIEWER_CATEGORIES.map((category) => {
        const categoryEvents = events.filter((ev) => (ev.category ?? "").toUpperCase() === category);
        let eventStatus = null;
        let detail = null;
        for (const ev of categoryEvents) {
            const derived = getEventReviewerStatus(ev);
            if (derived) {
                eventStatus = derived;
            }
            else if (!eventStatus) {
                eventStatus = "RUNNING";
            }
            detail = ev.message ?? ev.event;
        }
        const matchingBlock = reviewerBlocks.find((block) => pickBlockCategory(block) === category) ?? null;
        let reportBlockStatus = null;
        let score = null;
        if (matchingBlock) {
            score = pickBlockScore(matchingBlock);
            const explicitBlockStatus = normalizeStatusToken((0, paperHelpers_1.pickString)(matchingBlock, ["status", "state"]));
            if (explicitBlockStatus) {
                reportBlockStatus = explicitBlockStatus;
            }
            else if (reportNormalized === "DONE" && hasReportContent(matchingBlock)) {
                reportBlockStatus = "DONE";
            }
            else if (hasReportContent(matchingBlock) && !eventStatus) {
                // Authoritative structured block exists in report without pending marker
                reportBlockStatus = "DONE";
            }
            if (!detail) {
                detail = (0, paperHelpers_1.pickString)(matchingBlock, ["summary", "overview", "status"]);
            }
        }
        // Precedence between event state and report snapshot:
        // - FAILED in either source surfaces FAILED.
        // - DONE from live SSE event is preserved even if an older report snapshot still says RUNNING.
        // - DONE from report (e.g. after page refresh when events are empty) establishes DONE.
        let finalStatus = "PENDING";
        if (eventStatus === "FAILED" || reportBlockStatus === "FAILED") {
            finalStatus = "FAILED";
        }
        else if (eventStatus === "DONE" || reportBlockStatus === "DONE") {
            finalStatus = "DONE";
        }
        else if (eventStatus === "RUNNING" || reportBlockStatus === "RUNNING") {
            finalStatus = "RUNNING";
        }
        return {
            category,
            status: finalStatus,
            label: formatReviewerLabel(finalStatus),
            detail,
            score,
            eventCount: categoryEvents.length,
        };
    });
    const completedReviewersCount = reviewers.filter((r) => r.status === "DONE").length;
    const anyReviewerFailed = reviewers.some((r) => r.status === "FAILED");
    const anyReviewerRunning = reviewers.some((r) => r.status === "RUNNING");
    const allExpectedReviewersDone = reviewers.length === reviewHelpers_1.REVIEWER_CATEGORIES.length &&
        completedReviewersCount === reviewHelpers_1.REVIEWER_CATEGORIES.length;
    const hasTerminalCompletionEvent = events.some(isOverallTerminalEvent);
    const hasTerminalFailureEvent = events.some(isOverallFailureEvent);
    let overallStatus;
    if (anyReviewerFailed || hasTerminalFailureEvent || reportNormalized === "FAILED") {
        overallStatus = "FAILED";
    }
    else if (hasTerminalCompletionEvent ||
        reportNormalized === "DONE" ||
        allExpectedReviewersDone) {
        // Notice: if all 3 expected reviewers are DONE, overall becomes COMPLETED
        // even if a stale report snapshot still says REVIEWING.
        overallStatus = "COMPLETED";
    }
    else if (anyReviewerRunning ||
        completedReviewersCount > 0 ||
        reportNormalized === "RUNNING" ||
        events.length > 0) {
        if (connectionState === "FAILED" || connectionState === "DISCONNECTED") {
            overallStatus = "CONNECTION_LOST";
        }
        else {
            overallStatus = "REVIEWING";
        }
    }
    else if (connectionState === "FAILED" || connectionState === "DISCONNECTED") {
        overallStatus = "CONNECTION_LOST";
    }
    else if (connectionState === "CONNECTING" ||
        connectionState === "RECONNECTING") {
        overallStatus = "CONNECTING";
    }
    else if (connectionState === "CONNECTED" ||
        connectionState === "RECEIVING_EVENTS") {
        overallStatus = "REVIEWING";
    }
    else {
        overallStatus = "IDLE";
    }
    const isComplete = overallStatus === "COMPLETED";
    const isFailed = overallStatus === "FAILED";
    const isLiveConnected = connectionState === "CONNECTED" || connectionState === "RECEIVING_EVENTS";
    return {
        overallStatus,
        overallLabel: formatOverallLabel(overallStatus),
        connectionState,
        connectionLabel: formatConnectionLabel(connectionState),
        isLiveConnected,
        isComplete,
        isFailed,
        shouldCloseStream: isComplete || isFailed,
        completedReviewersCount,
        totalExpectedReviewers: reviewHelpers_1.REVIEWER_CATEGORIES.length,
        reviewers,
        reportStatusRaw,
    };
}
function getOverallTone(status) {
    switch (status) {
        case "COMPLETED":
            return "success";
        case "FAILED":
            return "error";
        case "CONNECTION_LOST":
            return "warning";
        case "REVIEWING":
            return "accent";
        case "CONNECTING":
        case "IDLE":
            return "neutral";
    }
}
function getReviewerTone(status) {
    switch (status) {
        case "DONE":
            return "success";
        case "RUNNING":
            return "accent";
        case "FAILED":
            return "error";
        case "PENDING":
            return "neutral";
    }
}
