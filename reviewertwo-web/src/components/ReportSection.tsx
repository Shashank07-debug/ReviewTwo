import { useMemo, useState } from "react";
import { useDevMode } from "../utils/devMode";
import { isRecord, pickString } from "../utils/paperHelpers";
import {
  extractPassageItems,
  extractReviewerBlocks,
} from "../utils/reviewHelpers";
import {
  getReviewerTone,
  type ReviewerStatus,
  type ReviewLifecycleState,
} from "../utils/reviewStatus";
import { useToast } from "../utils/toastContext";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import {
  IconAlertCircle,
  IconBookOpen,
  IconCheck,
  IconCopy,
  IconFileText,
  IconRefresh,
} from "./Icons";
import { JsonViewer } from "./JsonViewer";
import { ReviewSummary } from "./ReviewSummary";
import { StatusIndicator } from "./StatusIndicator";

interface ReportSectionProps {
  jobId: string;
  report: unknown;
  lifecycle: ReviewLifecycleState;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onRetry: () => void;
  onOpenPassage: (versionId: string | null, passageRef: string) => void;
}

type SeverityFilter = "all" | "high" | "medium" | "low";
type WeaknessSeverity = "high" | "medium" | "low";

interface NormalizedWeakness {
  text: string;
  severity: WeaknessSeverity;
  refs: string[];
  quote: string | null;
  recommendation: string | null;
}

const ORDERED_TABS = ["METHODS", "NOVELTY", "WRITING"] as const;

function asStringList(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => {
      if (typeof item === "string") return item.trim();
      if (isRecord(item)) {
        return pickString(item, [
          "text",
          "summary",
          "description",
          "point",
          "message",
          "quote",
        ]);
      }
      return null;
    })
    .filter((v): v is string => Boolean(v));
}

function normalizeSeverity(raw: string | null): WeaknessSeverity {
  const lower = (raw ?? "").trim().toLowerCase();
  if (lower.includes("high") || lower.includes("major") || lower.includes("critical")) {
    return "high";
  }
  if (lower.includes("low") || lower.includes("minor") || lower.includes("nit")) {
    return "low";
  }
  return "medium";
}

function parseRefsFromUnknown(item: unknown): string[] {
  const refs: string[] = [];
  if (!isRecord(item)) return refs;

  const single = pickString(item, ["sectionRef", "passageRef", "ref", "citationRef", "section"]);
  if (single) {
    for (const part of single.split(",")) {
      const clean = part.trim();
      if (clean && !refs.includes(clean)) refs.push(clean);
    }
  }

  const listCandidate = item.sectionRefs ?? item.passageRefs ?? item.refs;
  if (Array.isArray(listCandidate)) {
    for (const entry of listCandidate) {
      if (typeof entry === "string" && entry.trim()) {
        for (const part of entry.split(",")) {
          const clean = part.trim();
          if (clean && !refs.includes(clean)) refs.push(clean);
        }
      }
    }
  }
  return refs;
}

function normalizeWeaknesses(block: Record<string, unknown>): NormalizedWeakness[] {
  const raw = block.weaknesses ?? block.issues ?? block.cons ?? block.concerns;
  if (!Array.isArray(raw)) return [];

  const items: NormalizedWeakness[] = [];
  for (const entry of raw) {
    if (typeof entry === "string" && entry.trim()) {
      items.push({
        text: entry.trim(),
        severity: "medium",
        refs: [],
        quote: null,
        recommendation: null,
      });
    } else if (isRecord(entry)) {
      const title = pickString(entry, ["title", "issue", "heading"]);
      const detail = pickString(entry, [
        "description",
        "text",
        "summary",
        "detail",
        "point",
        "message",
      ]);
      const combined =
        title && detail && !detail.startsWith(title)
          ? `${title}: ${detail}`
          : detail ?? title;
      if (!combined) continue;

      items.push({
        text: combined,
        severity: normalizeSeverity(pickString(entry, ["severity", "priority", "impact", "level"])),
        refs: parseRefsFromUnknown(entry),
        quote: pickString(entry, ["quote", "evidence", "excerpt"]),
        recommendation: pickString(entry, ["recommendation", "suggestion", "fix"]),
      });
    }
  }
  return items;
}

function pickScore(obj: Record<string, unknown>): string | null {
  for (const key of ["score", "overallScore", "rating", "grade"]) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
    if (typeof val === "string" && val.trim() !== "") return val.trim();
  }
  return null;
}

function normalizeCategoryKey(rawTitle: string): string {
  const upper = rawTitle.toUpperCase();
  for (const key of ORDERED_TABS) {
    if (upper.includes(key)) return key;
  }
  return upper;
}

function matchReviewerStatus(
  blockTitle: string,
  lifecycle: ReviewLifecycleState
): ReviewerStatus | null {
  const key = normalizeCategoryKey(blockTitle);
  return lifecycle.reviewers.find((r) => r.category === key)?.status ?? null;
}

function buildMarkdownReport(
  title: string | null,
  verdict: string | null,
  overallScore: string | null,
  metaReview: string | null,
  blocks: Record<string, unknown>[]
): string {
  const lines: string[] = [];
  lines.push(`# Peer Review Report${title ? `: ${title}` : ""}`);
  if (verdict) lines.push(`- **Verdict:** ${verdict}`);
  if (overallScore) lines.push(`- **Overall Score:** ${overallScore}`);
  lines.push("");

  if (metaReview) {
    lines.push("## Meta-Review", "", metaReview, "");
  }

  for (const [idx, block] of blocks.entries()) {
    const heading =
      pickString(block, ["category", "reviewer", "name", "title", "role", "dimension"]) ??
      `Reviewer ${idx + 1}`;
    const score = pickScore(block);
    const summary = pickString(block, ["summary", "overview", "comment", "assessment", "text"]);
    const errorNote = pickString(block, ["error", "errorMessage", "failureReason", "detail"]);
    const strengths = asStringList(block.strengths ?? block.pros);
    const weaknesses = normalizeWeaknesses(block);
    const recommendations = asStringList(block.recommendations ?? block.suggestions);

    lines.push(`## ${heading}${score ? ` (${score})` : ""}`, "");
    if (errorNote) lines.push(`> Status note: ${errorNote}`, "");
    if (summary) lines.push(summary, "");
    if (strengths.length > 0) {
      lines.push("### Strengths", ...strengths.map((s) => `- ${s}`), "");
    }
    if (weaknesses.length > 0) {
      lines.push(
        "### Weaknesses",
        ...weaknesses.map((w) => {
          const refsLabel = w.refs.length > 0 ? ` [${w.refs.join(", ")}]` : "";
          return `- **[${w.severity.toUpperCase()}]**${refsLabel} ${w.text}`;
        }),
        ""
      );
    }
    if (recommendations.length > 0) {
      lines.push("### Recommendations", ...recommendations.map((r) => `- ${r}`), "");
    }
  }

  lines.push(
    "---",
    "_Generated by ReviewerTwo — Automated pre-review aid, not a substitute for human peer review._"
  );
  return lines.join("\n");
}

function ReviewerCard({
  block,
  idx,
  fallbackVersionId,
  lifecycle,
  severityFilter,
  onOpenPassage,
}: {
  block: Record<string, unknown>;
  idx: number;
  fallbackVersionId: string | null;
  lifecycle: ReviewLifecycleState;
  severityFilter: SeverityFilter;
  onOpenPassage: (versionId: string | null, passageRef: string) => void;
}) {
  const title =
    pickString(block, ["category", "reviewer", "name", "title", "role", "dimension"]) ??
    `Reviewer ${idx + 1}`;
  const rawBlockStatus = pickString(block, ["status", "state"]);
  const synchronizedStatus = matchReviewerStatus(title, lifecycle);

  const score = pickScore(block);
  const summary = pickString(block, ["summary", "overview", "comment", "assessment", "text"]);
  const errorNote = pickString(block, ["error", "errorMessage", "failureReason"]);
  const strengths = asStringList(block.strengths ?? block.pros);
  const allWeaknesses = normalizeWeaknesses(block);
  const filteredWeaknesses =
    severityFilter === "all"
      ? allWeaknesses
      : allWeaknesses.filter((w) => w.severity === severityFilter);
  const recommendations = asStringList(block.recommendations ?? block.suggestions);
  const quotes = asStringList(block.evidenceQuotes ?? block.evidence ?? block.quotes);
  const blockRefs = parseRefsFromUnknown(block);
  const versionId = pickString(block, ["versionId", "version_id"]) ?? fallbackVersionId;

  const toneStatus = synchronizedStatus;
  const isErrorCard = toneStatus === "FAILED" || toneStatus === "TIMEOUT";

  return (
    <article
      className={`report-block${isErrorCard ? " report-block--alert" : ""}`}
    >
      <div className="report-block__header">
        <div className="report-block__title-row">
          <h3 className="report-block__title">{title}</h3>
          {toneStatus ? (
            <StatusIndicator
              label={
                toneStatus === "TIMEOUT"
                  ? "Timed out"
                  : toneStatus === "FAILED"
                    ? "Failed"
                    : toneStatus === "DONE"
                      ? "Done"
                      : toneStatus === "RUNNING"
                        ? "Reviewing"
                        : "Queued"
              }
              tone={getReviewerTone(toneStatus)}
              live={toneStatus === "RUNNING" && lifecycle.isLiveConnected}
            />
          ) : rawBlockStatus ? (
            <StatusIndicator label={rawBlockStatus} tone="neutral" />
          ) : null}
        </div>
        {score && <span className="score-pill tabular-nums">Score: {score}</span>}
      </div>

      {(isErrorCard || errorNote) && (
        <div className="inline-alert inline-alert--warning" role="note">
          <IconAlertCircle size={16} />
          <span>
            {errorNote ??
              (toneStatus === "TIMEOUT"
                ? "This reviewer timed out before finishing. Other reviewer critiques remain complete below."
                : "This reviewer failed to finish cleanly.")}
          </span>
        </div>
      )}

      {summary && <p className="report-block__summary">{summary}</p>}

      {strengths.length > 0 && (
        <div className="report-sublist">
          <h4 className="report-sublist__heading">Strengths</h4>
          <ul className="strength-list">
            {strengths.map((item, i) => (
              <li key={i} className="strength-item">
                <IconCheck size={14} className="strength-item__icon" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {allWeaknesses.length > 0 && (
        <div className="report-sublist">
          <h4 className="report-sublist__heading">
            Weaknesses &amp; critiques ({filteredWeaknesses.length}
            {severityFilter !== "all" ? ` of ${allWeaknesses.length}` : ""})
          </h4>
          {filteredWeaknesses.length === 0 ? (
            <p className="muted-text">
              No {severityFilter} severity weaknesses noted by this reviewer.
            </p>
          ) : (
            <div className="weakness-cards-list">
              {filteredWeaknesses.map((item, i) => (
                <div key={i} className="weakness-card">
                  <div className="weakness-card__top">
                    <span className={`severity-badge severity-badge--${item.severity}`}>
                      {item.severity} severity
                    </span>
                    {item.refs.length > 0 && (
                      <div className="weakness-card__refs">
                        {item.refs.map((ref) => (
                          <button
                            key={ref}
                            type="button"
                            className="section-chip section-chip--clickable"
                            onClick={() => onOpenPassage(versionId, ref)}
                          >
                            <IconBookOpen size={12} />
                            <span>{ref}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="weakness-card__text">{item.text}</p>

                  {item.quote && (
                    <blockquote className="weakness-card__quote">{item.quote}</blockquote>
                  )}

                  {item.recommendation && (
                    <p className="weakness-card__rec">
                      <strong>Suggestion:</strong> {item.recommendation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {recommendations.length > 0 && (
        <div className="report-sublist">
          <h4 className="report-sublist__heading">Recommendations</h4>
          <ul>
            {recommendations.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {quotes.length > 0 && (
        <div className="report-sublist">
          <h4 className="report-sublist__heading">Evidence quotes</h4>
          <div className="quote-stack">
            {quotes.map((q, i) => (
              <blockquote key={i} className="evidence-quote">
                {q}
              </blockquote>
            ))}
          </div>
        </div>
      )}

      {blockRefs.length > 0 && (
        <div className="report-block__refs-row">
          <span className="muted-text">Cited passages:</span>
          {blockRefs.map((ref) => (
            <button
              key={ref}
              type="button"
              className="section-chip section-chip--clickable"
              onClick={() => onOpenPassage(versionId, ref)}
            >
              <IconBookOpen size={12} />
              <span>{ref}</span>
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export function ReportSection({
  report,
  lifecycle,
  loading,
  error,
  onRefresh,
  onRetry,
  onOpenPassage,
}: ReportSectionProps) {
  const [devMode] = useDevMode();
  const { pushToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");
  const [activeMobileTab, setActiveMobileTab] = useState<(typeof ORDERED_TABS)[number]>("METHODS");

  const reportObj = isRecord(report) ? report : null;
  const rawBlocks = useMemo(() => extractReviewerBlocks(report), [report]);
  const passages = useMemo(() => extractPassageItems(report), [report]);

  const sortedBlocks = useMemo(() => {
    return [...rawBlocks].sort((a, b) => {
      const catA = normalizeCategoryKey(
        pickString(a, ["category", "reviewer", "name", "title", "role"]) ?? ""
      );
      const catB = normalizeCategoryKey(
        pickString(b, ["category", "reviewer", "name", "title", "role"]) ?? ""
      );
      const idxA = ORDERED_TABS.indexOf(catA as (typeof ORDERED_TABS)[number]);
      const idxB = ORDERED_TABS.indexOf(catB as (typeof ORDERED_TABS)[number]);
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });
  }, [rawBlocks]);

  const reportVersionId = reportObj
    ? pickString(reportObj, ["versionId", "version_id", "paperVersionId"])
    : null;
  const paperTitle = reportObj
    ? pickString(reportObj, ["paperTitle", "title", "manuscriptTitle"])
    : null;
  const overallSummary = reportObj
    ? pickString(reportObj, ["metaReview", "metaSummary", "summary", "overallSummary", "abstract"])
    : null;
  const overallScore = reportObj ? pickScore(reportObj) : null;
  const verdict = reportObj
    ? pickString(reportObj, ["verdict", "recommendation", "decision"])
    : null;
  const backendDisclaimer = reportObj ? pickString(reportObj, ["disclaimer"]) : null;

  async function handleCopyMarkdown() {
    const md = buildMarkdownReport(
      paperTitle,
      verdict,
      overallScore,
      overallSummary,
      sortedBlocks
    );
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      pushToast("Report copied as Markdown", "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast("Could not access clipboard on this browser", "error");
    }
  }

  const activeMobileBlock =
    sortedBlocks.find((block) => {
      const title =
        pickString(block, ["category", "reviewer", "name", "title", "role", "dimension"]) ?? "";
      return normalizeCategoryKey(title) === activeMobileTab;
    }) ?? sortedBlocks[0];

  return (
    <section id="report" className="surface-card">
      <div className="section-header">
        <div>
          <h2 className="section-heading">Review synthesis &amp; critiques</h2>
          <p className="section-subcopy">
            Filter critiques by severity and click any cited section chip to read the source passage.
          </p>
        </div>

        <div className="section-header__actions">
          {sortedBlocks.length > 0 && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => void handleCopyMarkdown()}
            >
              {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
              <span>{copied ? "Copied Markdown" : "Copy report as Markdown"}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={onRefresh}
            disabled={loading}
          >
            <IconRefresh size={14} />
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {loading && report === null && (
        <div className="skeleton-stack" aria-busy="true" aria-label="Loading report">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      )}

      {error && <ErrorState message={error} onRetry={onRetry} />}

      {!loading && !error && report === null && (
        <EmptyState
          icon={<IconFileText size={22} />}
          title="Report is generating"
          description="Structured critiques appear here as each reviewer finishes."
        />
      )}

      {!error && report !== null && (
        <div className="stack-lg">
          <div className="disclaimer-banner disclaimer-banner--compact" role="note">
            {backendDisclaimer ??
              "Automated pre-review aid — not a substitute for human peer review."}
          </div>

          <ReviewSummary
            lifecycle={lifecycle}
            overallScore={overallScore}
            verdict={verdict}
          />

          {overallSummary && (
            <div className="report-overview-box">
              <div className="report-overview-box__label">Meta-review summary</div>
              <p>{overallSummary}</p>
            </div>
          )}

          {sortedBlocks.length > 0 && (
            <div className="report-controls-bar">
              <div className="severity-filter-row" role="group" aria-label="Filter weaknesses by severity">
                {(["all", "high", "medium", "low"] as SeverityFilter[]).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    className={`filter-pill${
                      severityFilter === sev ? " filter-pill--active" : ""
                    }`}
                    aria-pressed={severityFilter === sev}
                    onClick={() => setSeverityFilter(sev)}
                  >
                    {sev === "all"
                      ? "All severities"
                      : `${sev.charAt(0).toUpperCase()}${sev.slice(1)}`}
                  </button>
                ))}
              </div>

              <div className="mobile-reviewer-tabs" role="tablist" aria-label="Reviewer perspective">
                {ORDERED_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={activeMobileTab === tab}
                    className={`mobile-reviewer-tab${
                      activeMobileTab === tab ? " mobile-reviewer-tab--active" : ""
                    }`}
                    onClick={() => setActiveMobileTab(tab)}
                  >
                    {tab.charAt(0) + tab.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          )}

          {sortedBlocks.length > 0 && (
            <>
              <div className="report-blocks-desktop">
                <div className="report-blocks-stack">
                  {sortedBlocks.map((block, idx) => (
                    <ReviewerCard
                      key={idx}
                      block={block}
                      idx={idx}
                      fallbackVersionId={reportVersionId}
                      lifecycle={lifecycle}
                      severityFilter={severityFilter}
                      onOpenPassage={onOpenPassage}
                    />
                  ))}
                </div>
              </div>

              <div className="report-blocks-mobile">
                {activeMobileBlock ? (
                  <ReviewerCard
                    block={activeMobileBlock}
                    idx={0}
                    fallbackVersionId={reportVersionId}
                    lifecycle={lifecycle}
                    severityFilter={severityFilter}
                    onOpenPassage={onOpenPassage}
                  />
                ) : (
                  <p className="muted-text">
                    {activeMobileTab.charAt(0) + activeMobileTab.slice(1).toLowerCase()} review is still in progress.
                  </p>
                )}
              </div>
            </>
          )}

          {sortedBlocks.length === 0 && !overallSummary && (
            <div className="empty-state empty-state--editorial">
              <div className="empty-state__icon">
                <IconFileText size={20} />
              </div>
              <h3 className="empty-state__title">
                {lifecycle.isComplete
                  ? "No reviewer sections found"
                  : "Reviewers are analyzing your paper"}
              </h3>
              <p className="empty-state__desc">
                Critiques will appear automatically as Methods, Novelty, and Writing reviewers finish.
              </p>
            </div>
          )}

          {passages.length > 0 && (
            <div className="report-sublist">
              <h3 className="report-sublist__heading">Referenced passages</h3>
              <div className="weakness-card__refs">
                {passages.map((p, idx) => {
                  const ref = pickString(p, ["passageRef", "ref", "passage_ref"]);
                  const verId =
                    pickString(p, ["versionId", "version_id"]) ?? reportVersionId;
                  if (!ref) return null;
                  return (
                    <button
                      key={`${ref}-${idx}`}
                      type="button"
                      className="section-chip section-chip--clickable"
                      onClick={() => onOpenPassage(verId, ref)}
                    >
                      <IconBookOpen size={12} />
                      <span>{ref}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {devMode && <JsonViewer data={report} title="Full report JSON" />}
        </div>
      )}
    </section>
  );
}
