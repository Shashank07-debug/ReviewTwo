import { isRecord, pickString } from "../utils/paperHelpers";
import {
  extractPassageItems,
  extractReviewerBlocks,
  REVIEWER_CATEGORIES,
} from "../utils/reviewHelpers";
import {
  getReviewerTone,
  type ReviewerStatus,
  type ReviewLifecycleState,
} from "../utils/reviewStatus";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import { IconRefresh } from "./Icons";
import { JsonViewer } from "./JsonViewer";
import { PassageViewer } from "./PassageViewer";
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
}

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

function pickScore(obj: Record<string, unknown>): string | null {
  for (const key of ["score", "overallScore", "rating", "grade"]) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
    if (typeof val === "string" && val.trim() !== "") return val.trim();
  }
  return null;
}

function matchReviewerStatus(
  blockTitle: string,
  lifecycle: ReviewLifecycleState
): ReviewerStatus | null {
  const upper = blockTitle.toUpperCase();
  for (const cat of REVIEWER_CATEGORIES) {
    if (upper.includes(cat)) {
      return lifecycle.reviewers.find((r) => r.category === cat)?.status ?? null;
    }
  }
  return null;
}

function renderReportBlock(
  block: Record<string, unknown>,
  idx: number,
  fallbackVersionId: string | null,
  lifecycle: ReviewLifecycleState
) {
  const title =
    pickString(block, ["category", "reviewer", "name", "title", "role", "dimension"]) ??
    `Section ${idx + 1}`;
  const rawBlockStatus = pickString(block, ["status", "state"]);
  const synchronizedStatus = matchReviewerStatus(title, lifecycle);

  const score = pickScore(block);
  const summary = pickString(block, [
    "summary",
    "overview",
    "comment",
    "assessment",
    "text",
  ]);
  const strengths = asStringList(block.strengths ?? block.pros);
  const weaknesses = asStringList(block.weaknesses ?? block.cons ?? block.concerns);
  const quotes = asStringList(block.evidenceQuotes ?? block.evidence ?? block.quotes);
  const recommendations = asStringList(block.recommendations ?? block.suggestions);
  const passageRef = pickString(block, [
    "passageRef",
    "ref",
    "passage_ref",
    "citationRef",
  ]);
  const blockVersionId =
    pickString(block, ["versionId", "version_id", "paperVersionId"]) ?? fallbackVersionId;

  const hasStructured =
    Boolean(summary) ||
    strengths.length > 0 ||
    weaknesses.length > 0 ||
    quotes.length > 0 ||
    recommendations.length > 0 ||
    Boolean(score);

  return (
    <article key={`${title}-${idx}`} className="report-block">
      <div className="report-block__header">
        <div className="report-block__titles">
          <span className="mono-tag">{title}</span>
          {synchronizedStatus ? (
            <StatusIndicator
              label={synchronizedStatus}
              tone={getReviewerTone(synchronizedStatus)}
            />
          ) : rawBlockStatus ? (
            <StatusIndicator
              label={lifecycle.isComplete ? "DONE" : rawBlockStatus}
              tone={lifecycle.isComplete ? "success" : "neutral"}
            />
          ) : null}
        </div>
        {score && (
          <div className="score-badge tabular-nums">
            <span className="score-badge__label">Score</span>
            <span className="score-badge__val">{score}</span>
          </div>
        )}
      </div>

      {summary && <p className="report-block__summary">{summary}</p>}

      {(strengths.length > 0 || weaknesses.length > 0) && (
        <div className="report-findings-columns">
          {strengths.length > 0 && (
            <div className="finding-panel finding-panel--strengths">
              <h4 className="report-subhead">Strengths</h4>
              <ul className="report-list">
                {strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {weaknesses.length > 0 && (
            <div className="finding-panel finding-panel--weaknesses">
              <h4 className="report-subhead">Weaknesses</h4>
              <ul className="report-list">
                {weaknesses.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {quotes.length > 0 && (
        <div className="report-list-group">
          <h4 className="report-subhead">Evidence quotes</h4>
          <div className="quote-stack">
            {quotes.map((q, i) => (
              <blockquote key={i} className="passage-quote">
                {q}
              </blockquote>
            ))}
          </div>
        </div>
      )}

      {recommendations.length > 0 && (
        <div className="report-list-group">
          <h4 className="report-subhead">Recommendations</h4>
          <ul className="report-list">
            {recommendations.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {passageRef && blockVersionId && (
        <PassageViewer versionId={blockVersionId} passageRef={passageRef} />
      )}

      {!hasStructured && <JsonViewer data={block} title="Section JSON" defaultOpen />}
    </article>
  );
}

export function ReportSection({
  jobId,
  report,
  lifecycle,
  loading,
  error,
  onRefresh,
  onRetry,
}: ReportSectionProps) {
  const reportObj = isRecord(report) ? report : null;
  const overallScore = reportObj ? pickScore(reportObj) : null;
  const overallSummary = reportObj
    ? pickString(reportObj, ["summary", "overview", "abstract", "conclusion"])
    : null;
  const reportVersionId = reportObj
    ? pickString(reportObj, [
        "versionId",
        "version_id",
        "paperVersionId",
        "currentVersionId",
      ])
    : null;

  const topStrengths = reportObj ? asStringList(reportObj.strengths) : [];
  const topWeaknesses = reportObj ? asStringList(reportObj.weaknesses) : [];
  const topRecommendations = reportObj ? asStringList(reportObj.recommendations) : [];
  const topQuotes = reportObj
    ? asStringList(reportObj.evidenceQuotes ?? reportObj.quotes)
    : [];

  const reviewerBlocks = extractReviewerBlocks(report);
  const passageItems = extractPassageItems(report);

  const hasStructuredTop =
    Boolean(overallScore) ||
    Boolean(overallSummary) ||
    topStrengths.length > 0 ||
    topWeaknesses.length > 0 ||
    topRecommendations.length > 0 ||
    topQuotes.length > 0 ||
    reviewerBlocks.length > 0;

  return (
    <section id="report" className="surface-card">
      <div className="section-header">
        <div>
          <h2 className="section-heading">Review report</h2>
          <p className="section-subcopy">
            Editorial assessment, reviewer perspectives, and passage-level
            evidence
          </p>
        </div>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={onRefresh}
          disabled={loading}
        >
          <IconRefresh size={14} />
          <span>{loading ? "Refreshing..." : "Refresh report"}</span>
        </button>
      </div>

      {loading && report === null && (
        <div className="skeleton-stack" aria-busy="true" aria-label="Loading review report">
          <div className="skeleton-line skeleton-line--lg" />
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      )}

      {error && <ErrorState message={error} onRetry={onRetry} />}

      {!loading && !error && report === null && (
        <EmptyState
          title="Report not available yet"
          description="The report updates automatically when the review stream finishes, or you can click Refresh report."
        />
      )}

      {report !== null && (
        <div className="report-container">
          <ReviewSummary
            jobId={jobId}
            lifecycle={lifecycle}
            overallScore={overallScore}
            versionId={reportVersionId}
          />

          {hasStructuredTop && (
            <div className="report-structured stack-lg">
              {overallSummary && (
                <div className="report-overview-card">
                  <h3 className="report-subhead">Editorial synthesis</h3>
                  <p className="report-block__summary">{overallSummary}</p>
                </div>
              )}

              {reviewerBlocks.length > 0 && (
                <div className="report-blocks-grid">
                  {reviewerBlocks.map((block, idx) =>
                    renderReportBlock(block, idx, reportVersionId, lifecycle)
                  )}
                </div>
              )}

              {(topStrengths.length > 0 ||
                topWeaknesses.length > 0 ||
                topRecommendations.length > 0 ||
                topQuotes.length > 0) && (
                <div className="report-block">
                  {(topStrengths.length > 0 || topWeaknesses.length > 0) && (
                    <div className="report-findings-columns">
                      {topStrengths.length > 0 && (
                        <div className="finding-panel finding-panel--strengths">
                          <h4 className="report-subhead">Strengths</h4>
                          <ul className="report-list">
                            {topStrengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {topWeaknesses.length > 0 && (
                        <div className="finding-panel finding-panel--weaknesses">
                          <h4 className="report-subhead">Weaknesses</h4>
                          <ul className="report-list">
                            {topWeaknesses.map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {topQuotes.length > 0 && (
                    <div className="report-list-group">
                      <h4 className="report-subhead">Evidence quotes</h4>
                      <div className="quote-stack">
                        {topQuotes.map((q, i) => (
                          <blockquote key={i} className="passage-quote">
                            {q}
                          </blockquote>
                        ))}
                      </div>
                    </div>
                  )}

                  {topRecommendations.length > 0 && (
                    <div className="report-list-group">
                      <h4 className="report-subhead">Recommendations</h4>
                      <ul className="report-list">
                        {topRecommendations.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {passageItems.length > 0 && (
            <div className="passage-items-section">
              <h3 className="section-subhead">Passage-referenced findings</h3>
              <div className="stack-sm">
                {passageItems.map((pItem) => {
                  const title =
                    pickString(pItem.item, [
                      "title",
                      "summary",
                      "comment",
                      "message",
                      "claim",
                      "recommendation",
                      "category",
                    ]) ?? pItem.ref;
                  return (
                    <div key={pItem.key} className="passage-finding-card">
                      <div className="passage-finding-card__head">
                        <strong>{title}</strong>
                        <span className="mono-tag">{pItem.ref}</span>
                      </div>
                      <PassageViewer
                        versionId={pItem.versionId}
                        passageRef={pItem.ref}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="report-raw-fallback">
            <JsonViewer
              data={report}
              title="Report raw JSON"
              defaultOpen={!hasStructuredTop}
            />
          </div>
        </div>
      )}
    </section>
  );
}
