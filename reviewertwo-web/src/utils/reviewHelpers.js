"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.REVIEWER_CATEGORIES = void 0;
exports.parseSseEvent = parseSseEvent;
exports.extractReviewerBlocks = extractReviewerBlocks;
exports.extractPassageItems = extractPassageItems;
exports.extractRelatedList = extractRelatedList;
const paperHelpers_1 = require("./paperHelpers");
exports.REVIEWER_CATEGORIES = ["NOVELTY", "WRITING", "METHODS"];
function detectCategory(event, data) {
    const fromField = (0, paperHelpers_1.pickString)(data, [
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
        for (const cat of exports.REVIEWER_CATEGORIES) {
            if (upper.includes(cat))
                return cat;
        }
        return fromField;
    }
    const upperEvent = event.toUpperCase();
    for (const cat of exports.REVIEWER_CATEGORIES) {
        if (upperEvent.includes(cat))
            return cat;
    }
    return null;
}
function parseSseEvent(e, stableUid) {
    let parsedData = e.data;
    if (e.data) {
        try {
            parsedData = JSON.parse(e.data);
        }
        catch {
            parsedData = e.data;
        }
    }
    const reviewer = (0, paperHelpers_1.pickString)(parsedData, [
        "reviewer",
        "reviewerName",
        "agent",
        "category",
        "role",
    ]);
    const category = detectCategory(e.event, parsedData);
    const timestamp = (0, paperHelpers_1.pickString)(parsedData, ["timestamp", "createdAt", "ts", "time"]);
    const message = typeof parsedData === "string"
        ? parsedData
        : (0, paperHelpers_1.pickString)(parsedData, ["message", "summary", "detail", "status", "step"]);
    const status = (0, paperHelpers_1.pickString)(parsedData, ["status", "state", "phase", "eventStatus", "outcome"]);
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
function extractReviewerBlocks(report) {
    if (!(0, paperHelpers_1.isRecord)(report))
        return [];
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
            return candidate.filter(paperHelpers_1.isRecord);
        }
        // Support map-shaped reviewer dictionaries like { reviewers: { NOVELTY: {...}, ... } }
        if ((0, paperHelpers_1.isRecord)(candidate)) {
            const entries = [];
            for (const [entryKey, entryVal] of Object.entries(candidate)) {
                if ((0, paperHelpers_1.isRecord)(entryVal)) {
                    entries.push(entryVal.category || entryVal.reviewer
                        ? entryVal
                        : { category: entryKey, ...entryVal });
                }
            }
            if (entries.length > 0)
                return entries;
        }
    }
    // Fallback: top-level keys matching NOVELTY / WRITING / METHODS
    const topLevel = [];
    for (const cat of exports.REVIEWER_CATEGORIES) {
        const val = report[cat] ?? report[cat.toLowerCase()];
        if ((0, paperHelpers_1.isRecord)(val)) {
            topLevel.push(val.category ? val : { category: cat, ...val });
        }
    }
    return topLevel;
}
function extractPassageItems(report) {
    if (!report || typeof report !== "object")
        return [];
    const reportVersionId = (0, paperHelpers_1.pickString)(report, [
        "versionId",
        "version_id",
        "paperVersionId",
        "currentVersionId",
    ]);
    const results = [];
    const seen = new Set();
    function scanArray(arr, prefix) {
        arr.forEach((entry, idx) => {
            if (!(0, paperHelpers_1.isRecord)(entry) || seen.has(entry))
                return;
            const ref = (0, paperHelpers_1.pickString)(entry, [
                "passageRef",
                "ref",
                "passage_ref",
                "citationRef",
                "sourceRef",
            ]);
            const versionId = (0, paperHelpers_1.pickString)(entry, ["versionId", "version_id", "paperVersionId"]) ?? reportVersionId;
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
    }
    else if ((0, paperHelpers_1.isRecord)(report)) {
        for (const [key, value] of Object.entries(report)) {
            if (Array.isArray(value)) {
                scanArray(value, key);
            }
            else if ((0, paperHelpers_1.isRecord)(value)) {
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
function extractRelatedList(data) {
    if (Array.isArray(data))
        return data.filter(paperHelpers_1.isRecord);
    if ((0, paperHelpers_1.isRecord)(data)) {
        for (const key of ["related", "papers", "items", "results", "data"]) {
            if (Array.isArray(data[key])) {
                return data[key].filter(paperHelpers_1.isRecord);
            }
        }
    }
    return [];
}
