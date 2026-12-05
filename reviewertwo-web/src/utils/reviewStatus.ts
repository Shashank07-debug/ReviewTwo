import type { StatusTone } from "../components/StatusIndicator";
import { isRecord, pickString } from "./paperHelpers";
import {
  extractReviewerBlocks,
  REVIEWER_CATEGORIES,
  type ParsedSseEvent,
  type ReviewerCategory,
} from "./reviewHelpers";

export type ReviewLifecycleStatus =
  | "IDLE"
  | "CONNECTING"
  | "REVIEWING"
  | "COMPLETED"
  | "FAILED"
  | "CONNECTION_LOST";

export type SseConnectionState =
  | "IDLE"
  | "CONNECTING"
  | "CONNECTED"
  | "RECEIVING_EVENTS"
  | "RECONNECTING"
  | "DISCONNECTED"
  | "CLOSED"
  | "FAILED";

export type ReviewerStatus = "PENDING" | "RUNNING" | "DONE" | "FAILED" | "TIMEOUT";

export interface ReviewerProgressItem {
  category: ReviewerCategory;
  status: ReviewerStatus;
  label: string;
  detail: string | null;
  errorNote: string | null;
  score: string | null;
  eventCount: number;
}

export interface ReviewLifecycleState {
  overallStatus: ReviewLifecycleStatus;
  overallLabel: string;
  connectionState: SseConnectionState;
  connectionLabel: string;
  isLiveConnected: boolean;
  isPollingFallback: boolean;
  isComplete: boolean;
  isFailed: boolean;
  shouldCloseStream: boolean;
  completedReviewersCount: number;
  finishedReviewersCount: number;
  totalExpectedReviewers: number;
  reviewers: ReviewerProgressItem[];
  reportStatusRaw: string | null;
}

const TERMINAL_DONE_TOKENS = [
  "done",
  "complete",
  "completed",
  "finished",
  "success",
  "succeeded",
];

const TIMEOUT_TOKENS = ["timeout", "timed_out", "timed out"];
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
  "queued",
  "pending",
];

function matchesAny(text: string, tokens: string[]): boolean {
  return tokens.some((token) => text.includes(token));
}

function normalizeStatusToken(raw: string | null): ReviewerStatus | null {
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if (matchesAny(lower, TIMEOUT_TOKENS)) return "TIMEOUT";
  if (matchesAny(lower, FAILURE_TOKENS)) return "FAILED";
  if (matchesAny(lower, TERMINAL_DONE_TOKENS)) return "DONE";
  if (lower === "pending" || lower === "queued" || lower === "waiting") return "PENDING";
  if (matchesAny(lower, RUNNING_TOKENS)) return "RUNNING";
  return null;
}

export function isOverallTerminalEvent(ev: ParsedSseEvent): boolean {
  const eventName = ev.event.trim().toLowerCase();
  const payloadStatus = (ev.status ?? "").trim().toLowerCase();

  const isReviewerScoped =
    eventName.startsWith("reviewer") ||
    (Boolean(ev.category) && !eventName.includes("review_") && !eventName.includes("job_"));

  if (isReviewerScoped) {
    return false;
  }

  if (
    eventName === "done" ||
    eventName === "complete" ||
    eventName === "completed" ||
    eventName === "review_completed" ||
    eventName === "review_done" ||
    eventName === "job_completed" ||
    eventName === "all_completed"
  ) {
    return true;
  }

  if (
    !ev.category &&
    (eventName.includes("done") ||
      eventName.includes("complete") ||
      eventName.includes("completed"))
  ) {
    return true;
  }

  if (
    isRecord(ev.parsedData) &&
    (ev.parsedData.final === true ||
      ev.parsedData.isFinal === true ||
      ev.parsedData.completed === true)
  ) {
    return true;
  }

  if (!ev.category && matchesAny(payloadStatus, TERMINAL_DONE_TOKENS)) {
    return true;
  }

  return false;
}

export function isOverallFailureEvent(ev: ParsedSseEvent): boolean {
  const eventName = ev.event.trim().toLowerCase();
  const isReviewerScoped = eventName.startsWith("reviewer") || Boolean(ev.category);
  if (isReviewerScoped) return false;
  if (eventName.includes("failed") || eventName === "review_error" || eventName === "job_failed") {
    return true;
  }
  const payloadStatus = (ev.status ?? "").trim().toLowerCase();
  return !ev.category && matchesAny(payloadStatus, FAILURE_TOKENS);
}

function getEventReviewerStatus(ev: ParsedSseEvent): ReviewerStatus | null {
  const statusFromField = normalizeStatusToken(ev.status);
  if (statusFromField) return statusFromField;

  const eventLower = ev.event.trim().toLowerCase();
  if (matchesAny(eventLower, TIMEOUT_TOKENS)) return "TIMEOUT";
  if (matchesAny(eventLower, FAILURE_TOKENS)) return "FAILED";
  if (matchesAny(eventLower, TERMINAL_DONE_TOKENS)) return "DONE";
  if (matchesAny(eventLower, RUNNING_TOKENS)) return "RUNNING";
  return null;
}

function pickBlockCategory(block: Record<string, unknown>): ReviewerCategory | null {
  const raw = pickString(block, [
    "category",
    "reviewer",
    "reviewerCategory",
    "name",
    "role",
    "dimension",
    "type",
  ]);
  if (!raw) return null;
  const upper = raw.toUpperCase();
  for (const cat of REVIEWER_CATEGORIES) {
    if (upper.includes(cat)) return cat;
  }
  return null;
}

function pickBlockScore(block: Record<string, unknown>): string | null {
  for (const key of ["score", "overallScore", "rating", "grade"]) {
    const val = block[key];
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
    if (typeof val === "string" && val.trim() !== "") return val.trim();
  }
  return null;
}

function hasReportContent(block: Record<string, unknown>): boolean {
  return Boolean(
    pickString(block, ["summary", "overview", "comment", "assessment", "text"]) ||
      pickBlockScore(block) ||
      (Array.isArray(block.strengths) && block.strengths.length > 0) ||
      (Array.isArray(block.weaknesses) && block.weaknesses.length > 0) ||
      (Array.isArray(block.issues) && block.issues.length > 0) ||
      (Array.isArray(block.recommendations) && block.recommendations.length > 0)
  );
}

function formatReviewerLabel(status: ReviewerStatus): string {
  switch (status) {
    case "DONE":
      return "Done";
    case "RUNNING":
      return "Reviewing";
    case "FAILED":
      return "Failed";
    case "TIMEOUT":
      return "Timed out";
    case "PENDING":
      return "Queued";
  }
}

function formatOverallLabel(status: ReviewLifecycleStatus): string {
  switch (status) {
    case "IDLE":
      return "Queued";
    case "CONNECTING":
      return "Starting";
    case "REVIEWING":
      return "In progress";
    case "COMPLETED":
      return "Completed";
    case "FAILED":
      return "Failed";
    case "CONNECTION_LOST":
      return "Reconnecting";
  }
}

function formatConnectionLabel(state: SseConnectionState, isPollingFallback: boolean): string {
  if (isPollingFallback) return "Reconnecting";
  switch (state) {
    case "CONNECTED":
    case "RECEIVING_EVENTS":
      return "Live";
    case "RECONNECTING":
    case "DISCONNECTED":
      return "Reconnecting";
    case "CLOSED":
      return "Complete";
    case "FAILED":
      return "Reconnecting";
    case "CONNECTING":
    case "IDLE":
    default:
      return "Live";
  }
}

export interface DeriveLifecycleInput {
  events: ParsedSseEvent[];
  report: unknown;
  connectionState: SseConnectionState;
  isPollingFallback?: boolean;
  reportError?: string | null;
}

export function deriveReviewLifecycle({
  events,
  report,
  connectionState,
  isPollingFallback = false,
}: DeriveLifecycleInput): ReviewLifecycleState {
  const reportObj = isRecord(report) ? report : null;
  const reportStatusRaw = reportObj
    ? pickString(reportObj, ["status", "state", "reviewStatus"])
    : null;
  const reportNormalized = normalizeStatusToken(reportStatusRaw);

  const reviewerBlocks = extractReviewerBlocks(report);

  const reviewers: ReviewerProgressItem[] = REVIEWER_CATEGORIES.map((category) => {
    const categoryEvents = events.filter(
      (ev) => (ev.category ?? "").toUpperCase() === category
    );

    let eventStatus: ReviewerStatus | null = null;
    let detail: string | null = null;

    for (const ev of categoryEvents) {
      const derived = getEventReviewerStatus(ev);
      if (derived) {
        eventStatus = derived;
      } else if (!eventStatus) {
        eventStatus = "RUNNING";
      }
      detail = ev.message ?? ev.event;
    }

    const matchingBlock =
      reviewerBlocks.find((block) => pickBlockCategory(block) === category) ?? null;

    let reportBlockStatus: ReviewerStatus | null = null;
    let score: string | null = null;
    let errorNote: string | null = null;

    if (matchingBlock) {
      score = pickBlockScore(matchingBlock);
      errorNote = pickString(matchingBlock, ["error", "errorMessage", "failureReason", "detail"]);
      const explicitBlockStatus = normalizeStatusToken(
        pickString(matchingBlock, ["status", "state"])
      );
      if (explicitBlockStatus) {
        reportBlockStatus = explicitBlockStatus;
      } else if (reportNormalized === "DONE" && hasReportContent(matchingBlock)) {
        reportBlockStatus = "DONE";
      } else if (hasReportContent(matchingBlock) && !eventStatus) {
        reportBlockStatus = "DONE";
      }
      if (!detail) {
        detail = pickString(matchingBlock, ["summary", "overview", "status"]);
      }
    }

    let finalStatus: ReviewerStatus = "PENDING";
    if (reportBlockStatus === "TIMEOUT" || eventStatus === "TIMEOUT") {
      finalStatus = "TIMEOUT";
    } else if (reportBlockStatus === "FAILED" || eventStatus === "FAILED") {
      finalStatus = "FAILED";
    } else if (reportBlockStatus === "DONE" || eventStatus === "DONE") {
      finalStatus = "DONE";
    } else if (eventStatus === "RUNNING" || reportBlockStatus === "RUNNING") {
      finalStatus = "RUNNING";
    }

    return {
      category,
      status: finalStatus,
      label: formatReviewerLabel(finalStatus),
      detail,
      errorNote,
      score,
      eventCount: categoryEvents.length,
    };
  });

  const completedReviewersCount = reviewers.filter((r) => r.status === "DONE").length;
  const finishedReviewersCount = reviewers.filter(
    (r) => r.status === "DONE" || r.status === "FAILED" || r.status === "TIMEOUT"
  ).length;
  const allReviewersFailed = reviewers.every(
    (r) => r.status === "FAILED" || r.status === "TIMEOUT"
  );
  const anyReviewerRunning = reviewers.some((r) => r.status === "RUNNING");
  const allExpectedReviewersFinished =
    reviewers.length === REVIEWER_CATEGORIES.length &&
    finishedReviewersCount === REVIEWER_CATEGORIES.length;

  const hasTerminalCompletionEvent = events.some(isOverallTerminalEvent);
  const hasTerminalFailureEvent = events.some(isOverallFailureEvent);

  let overallStatus: ReviewLifecycleStatus;

  if (
    hasTerminalFailureEvent ||
    reportNormalized === "FAILED" ||
    (allExpectedReviewersFinished && allReviewersFailed)
  ) {
    overallStatus = "FAILED";
  } else if (
    hasTerminalCompletionEvent ||
    reportNormalized === "DONE" ||
    allExpectedReviewersFinished
  ) {
    overallStatus = "COMPLETED";
  } else if (
    anyReviewerRunning ||
    finishedReviewersCount > 0 ||
    reportNormalized === "RUNNING" ||
    events.length > 0
  ) {
    if (
      (connectionState === "FAILED" || connectionState === "DISCONNECTED") &&
      !isPollingFallback
    ) {
      overallStatus = "CONNECTION_LOST";
    } else {
      overallStatus = "REVIEWING";
    }
  } else if (
    (connectionState === "FAILED" || connectionState === "DISCONNECTED") &&
    !isPollingFallback
  ) {
    overallStatus = "CONNECTION_LOST";
  } else if (
    connectionState === "CONNECTING" ||
    connectionState === "RECONNECTING"
  ) {
    overallStatus = "CONNECTING";
  } else if (
    connectionState === "CONNECTED" ||
    connectionState === "RECEIVING_EVENTS"
  ) {
    overallStatus = "REVIEWING";
  } else {
    overallStatus = "IDLE";
  }

  const isComplete = overallStatus === "COMPLETED";
  const isFailed = overallStatus === "FAILED";
  const isLiveConnected =
    connectionState === "CONNECTED" || connectionState === "RECEIVING_EVENTS";

  return {
    overallStatus,
    overallLabel: formatOverallLabel(overallStatus),
    connectionState,
    connectionLabel: formatConnectionLabel(connectionState, isPollingFallback),
    isLiveConnected,
    isPollingFallback,
    isComplete,
    isFailed,
    shouldCloseStream: isComplete || isFailed,
    completedReviewersCount,
    finishedReviewersCount,
    totalExpectedReviewers: REVIEWER_CATEGORIES.length,
    reviewers,
    reportStatusRaw,
  };
}

export function getOverallTone(status: ReviewLifecycleStatus): StatusTone {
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

export function getReviewerTone(status: ReviewerStatus): StatusTone {
  switch (status) {
    case "DONE":
      return "success";
    case "RUNNING":
      return "accent";
    case "FAILED":
      return "error";
    case "TIMEOUT":
      return "warning";
    case "PENDING":
      return "neutral";
  }
}
