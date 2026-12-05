import { getOverallTone, type ReviewLifecycleState } from "../utils/reviewStatus";
import { StatusIndicator } from "./StatusIndicator";

interface ReviewSummaryProps {
  lifecycle: ReviewLifecycleState;
  overallScore: string | null;
  verdict: string | null;
}

export function ReviewSummary({
  lifecycle,
  overallScore,
  verdict,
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
        <span className="report-summary-cell__label">Reviewers</span>
        <div className="report-summary-cell__val tabular-nums">
          {lifecycle.completedReviewersCount} / {lifecycle.totalExpectedReviewers} done
        </div>
      </div>

      {verdict && (
        <div className="report-summary-cell">
          <span className="report-summary-cell__label">Verdict</span>
          <div className="report-summary-cell__val">
            <span className="verdict-badge">{verdict}</span>
          </div>
        </div>
      )}

      {overallScore !== null && (
        <div className="report-summary-cell">
          <span className="report-summary-cell__label">Overall score</span>
          <div className="report-summary-cell__val mono-value tabular-nums">
            {overallScore}
          </div>
        </div>
      )}
    </div>
  );
}
