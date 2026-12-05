import type { SseEvent } from "../api/client";
import { isRecord, pickString } from "./paperHelpers";

export const REVIEWER_CATEGORIES = ["NOVELTY", "WRITING", "METHODS"] as const;
export type ReviewerCategory = (typeof REVIEWER_CATEGORIES)[number];

export interface ParsedSseEvent {
  uid: string;
  id?: string;
  event: string;
  rawData: string;
  parsedData: unknown;
  reviewer: string | null;
  category: ReviewerCategory | string | null;
  timestamp: string | null;
  message: string | null;
  status: string | null;
}

function detectCategory(event: string, data: unknown): string | null {
  const fromField = pickString(data, [
    "category",
    "reviewerCategory",
    "role",
    "dimension",
    "reviewer",
    "type",
    "agent",
  ]);
  if (fromField) {
    const upper = fromField.toUpperCase();
    for (const cat of REVIEWER_CATEGORIES) {
      if (upper.includes(cat)) return cat;
    }
    return fromField;
  }

  const upperEvent = event.toUpperCase();
  for (const cat of REVIEWER_CATEGORIES) {
    if (upperEvent.includes(cat)) return cat;
  }
  return null;
}

export function parseSseEvent(e: SseEvent, stableUid: string): ParsedSseEvent {
  let parsedData: unknown = e.data;
  if (e.data) {
    try {
      parsedData = JSON.parse(e.data);
    } catch {
      parsedData = e.data;
    }
  }

  const reviewer = pickString(parsedData, [
    "reviewer",
    "reviewerName",
    "agent",
    "category",
    "role",
  ]);
  const category = detectCategory(e.event, parsedData);
  const timestamp = pickString(parsedData, ["timestamp", "createdAt", "ts", "time"]);
  const message =
    typeof parsedData === "string"
      ? parsedData
      : pickString(parsedData, ["message", "summary", "detail", "status", "step"]);
  const status = pickString(parsedData, ["status", "state", "phase", "eventStatus", "outcome"]);

  return {
    uid: stableUid,
    id: e.id,
    event: e.event,
    rawData: e.data,
    parsedData,
    reviewer,
    category,
    timestamp,
    message,
    status,
  };
}

export function extractReviewerBlocks(report: unknown): Record<string, unknown>[] {
  if (!isRecord(report)) return [];
  for (const key of [
    "reviewers",
    "reviews",
    "sections",
    "categories",
    "perspectives",
    "assessments",
  ]) {
    const candidate = report[key];
    if (Array.isArray(candidate)) {
      return candidate.filter(isRecord);
    }
    // Support map-shaped reviewer dictionaries like { reviewers: { NOVELTY: {...}, ... } }
    if (isRecord(candidate)) {
      const entries: Record<string, unknown>[] = [];
      for (const [entryKey, entryVal] of Object.entries(candidate)) {
        if (isRecord(entryVal)) {
          entries.push(
            entryVal.category || entryVal.reviewer
              ? entryVal
              : { category: entryKey, ...entryVal }
          );
        }
      }
      if (entries.length > 0) return entries;
    }
  }

  // Fallback: top-level keys matching NOVELTY / WRITING / METHODS
  const topLevel: Record<string, unknown>[] = [];
  for (const cat of REVIEWER_CATEGORIES) {
    const val = report[cat] ?? report[cat.toLowerCase()];
    if (isRecord(val)) {
      topLevel.push(val.category ? val : { category: cat, ...val });
    }
  }
  return topLevel;
}

export interface PassageRefItem {
  key: string;
  item: Record<string, unknown>;
  ref: string;
  versionId: string;
}

export function extractPassageItems(report: unknown): PassageRefItem[] {
  if (!report || typeof report !== "object") return [];
  const reportVersionId = pickString(report, [
    "versionId",
    "version_id",
    "paperVersionId",
    "currentVersionId",
  ]);
  const results: PassageRefItem[] = [];
  const seen = new Set<Record<string, unknown>>();

  function scanArray(arr: unknown[], prefix: string) {
    arr.forEach((entry, idx) => {
      if (!isRecord(entry) || seen.has(entry)) return;
      const ref = pickString(entry, [
        "passageRef",
        "ref",
        "passage_ref",
        "citationRef",
        "sourceRef",
      ]);
      const versionId =
        pickString(entry, ["versionId", "version_id", "paperVersionId"]) ?? reportVersionId;
      if (ref && versionId) {
        seen.add(entry);
        results.push({
          key: `${prefix}-${idx}-${versionId}-${ref}`,
          item: entry,
          ref,
          versionId,
        });
      }
    });
  }

  if (Array.isArray(report)) {
    scanArray(report, "root");
  } else if (isRecord(report)) {
    for (const [key, value] of Object.entries(report)) {
      if (Array.isArray(value)) {
        scanArray(value, key);
      } else if (isRecord(value)) {
        for (const [subKey, subVal] of Object.entries(value)) {
          if (Array.isArray(subVal)) {
            scanArray(subVal, `${key}.${subKey}`);
          }
        }
      }
    }
  }

  return results;
}

export function extractRelatedList(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data.filter(isRecord);
  if (isRecord(data)) {
    for (const key of ["related", "papers", "items", "results", "data"]) {
      if (Array.isArray(data[key])) {
        return (data[key] as unknown[]).filter(isRecord);
      }
    }
  }
  return [];
}
