import { getOverallTone, type ReviewLifecycleState } from "../utils/reviewStatus";
import { StatusIndicator } from "./StatusIndicator";

interface ReviewSummaryProps {
  jobId: string;
  lifecycle: ReviewLifecycleState;
  overallScore: string | null;
  versionId: string | null;
}

export function ReviewSummary({
  jobId,
  lifecycle,
  overallScore,
  versionId,
}: ReviewSummaryProps) {
  return (
    <div className="report-summary-strip">
      <div className="report-summary-cell">
        <span className="report-summary-cell__label">Review status</span>
        <div className="report-summary-cell__val">
          <StatusIndicator
            label={lifecycle.overallLabel}
            tone={getOverallTone(lifecycle.overallStatus)}
          />
        </div>
      </div>

      <div className="report-summary-cell">
        <span className="report-summary-cell__label">Completed reviewers</span>
        <div className="report-summary-cell__val tabular-nums">
          {lifecycle.completedReviewersCount} / {lifecycle.totalExpectedReviewers}
        </div>
      </div>

      {overallScore !== null && (
        <div className="report-summary-cell">
          <span className="report-summary-cell__label">Overall score</span>
          <div className="report-summary-cell__val mono-value tabular-nums">
            {overallScore}
          </div>
        </div>
      )}

      <div className="report-summary-cell">
        <span className="report-summary-cell__label">Review job</span>
        <div className="report-summary-cell__val">
          <span className="mono-tag">{jobId}</span>
        </div>
      </div>

      {versionId !== null && (
        <div className="report-summary-cell">
          <span className="report-summary-cell__label">Manuscript version</span>
          <div className="report-summary-cell__val">
            <span className="mono-tag">{versionId}</span>
          </div>
        </div>
      )}
    </div>
  );
}
