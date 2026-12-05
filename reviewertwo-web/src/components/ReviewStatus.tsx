import {
  getOverallTone,
  getReviewerTone,
  type ReviewLifecycleState,
} from "../utils/reviewStatus";
import { IconRefresh } from "./Icons";
import { StatusIndicator, type StatusTone } from "./StatusIndicator";

interface ReviewStatusProps {
  jobId: string;
  lifecycle: ReviewLifecycleState;
  retryAttempt: number;
  maxRetries: number;
  onReconnect: () => void;
}

function getLiveTone(lifecycle: ReviewLifecycleState): StatusTone {
  if (lifecycle.isComplete) return "success";
  if (lifecycle.isFailed) return "error";
  if (lifecycle.isPollingFallback || lifecycle.connectionState === "RECONNECTING") {
    return "warning";
  }
  return "accent";
}

export function ReviewStatus({
  lifecycle,
  onReconnect,
}: ReviewStatusProps) {
  const showReconnect =
    !lifecycle.isComplete &&
    !lifecycle.isFailed &&
    (lifecycle.connectionState === "DISCONNECTED" ||
      lifecycle.connectionState === "FAILED" ||
      lifecycle.isPollingFallback);

  return (
    <section className="surface-card">
      <div className="review-header">
        <div className="review-header__top">
          <div className="review-header__badges">
            <StatusIndicator
              label={lifecycle.overallLabel}
              tone={getOverallTone(lifecycle.overallStatus)}
            />
            {!lifecycle.isComplete && !lifecycle.isFailed && (
              <StatusIndicator
                label={lifecycle.connectionLabel}
                tone={getLiveTone(lifecycle)}
                live={lifecycle.isLiveConnected}
              />
            )}
            <span className="pill pill--neutral tabular-nums">
              {lifecycle.completedReviewersCount} / {lifecycle.totalExpectedReviewers}{" "}
              reviewers done
            </span>
          </div>

          {showReconnect && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={onReconnect}
            >
              <IconRefresh size={14} />
              <span>Reconnect live updates</span>
            </button>
          )}
        </div>

        <h1 className="page-heading">Peer review report</h1>
        <p className="page-subtitle">
          Methods, Novelty, and Writing reviewers run in parallel with direct links to cited
          manuscript passages.
        </p>
      </div>

      <div className="reviewer-tracks-grid" aria-label="Reviewer progress">
        {lifecycle.reviewers.map((track) => (
          <div key={track.category} className="reviewer-track-card">
            <div className="reviewer-track-card__top">
              <span className="mono-tag">{track.category}</span>
              <StatusIndicator
                label={track.label}
                tone={getReviewerTone(track.status)}
                live={track.status === "RUNNING" && lifecycle.isLiveConnected}
              />
            </div>

            {track.score !== null && (
              <div className="reviewer-track-card__score tabular-nums">
                Score: <strong>{track.score}</strong>
              </div>
            )}

            <p className="reviewer-track-card__detail">
              {track.errorNote ??
                track.detail ??
                (track.status === "PENDING"
                  ? "Queued to start"
                  : track.status === "RUNNING"
                    ? "Reviewing manuscript..."
                    : track.status === "TIMEOUT"
                      ? "Reviewer timed out."
                      : track.status === "FAILED"
                        ? "Reviewer could not complete."
                        : "Assessment ready.")}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
