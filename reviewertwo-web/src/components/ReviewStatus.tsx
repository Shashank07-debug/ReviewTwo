import {
  getOverallTone,
  getReviewerTone,
  type ReviewLifecycleState,
  type SseConnectionState,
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

function getConnectionTone(state: SseConnectionState): StatusTone {
  switch (state) {
    case "CONNECTED":
    case "RECEIVING_EVENTS":
      return "accent";
    case "RECONNECTING":
      return "warning";
    case "DISCONNECTED":
    case "FAILED":
      return "error";
    case "CLOSED":
      return "success";
    case "CONNECTING":
    case "IDLE":
      return "neutral";
  }
}

export function ReviewStatus({
  jobId,
  lifecycle,
  retryAttempt,
  maxRetries,
  onReconnect,
}: ReviewStatusProps) {
  const showReconnect =
    !lifecycle.isComplete &&
    !lifecycle.isFailed &&
    (lifecycle.connectionState === "DISCONNECTED" ||
      lifecycle.connectionState === "FAILED");

  const connectionDisplay =
    lifecycle.connectionState === "RECONNECTING"
      ? `${lifecycle.connectionLabel} (${retryAttempt}/${maxRetries})`
      : lifecycle.connectionLabel;

  return (
    <section className="surface-card">
      <div className="review-header">
        <div className="review-header__top">
          <div className="review-header__badges">
            <span className="mono-tag">job: {jobId}</span>
            <StatusIndicator
              label={lifecycle.overallLabel}
              tone={getOverallTone(lifecycle.overallStatus)}
            />
            <StatusIndicator
              label={`SSE: ${connectionDisplay}`}
              tone={getConnectionTone(lifecycle.connectionState)}
              live={lifecycle.isLiveConnected}
            />
          </div>

          {showReconnect && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={onReconnect}
            >
              <IconRefresh size={14} />
              <span>Reconnect stream</span>
            </button>
          )}
        </div>

        <h1 className="page-heading">Peer review workspace</h1>
        <p className="page-subtitle">
          Synchronized reviewer progress, live SSE activity, passage-grounded
          findings, and related literature.
        </p>
      </div>

      <div className="reviewer-tracks-grid" aria-label="Reviewer category progress">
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

            <div className="reviewer-track-card__meta">
              {track.detail ? (
                <span className="reviewer-track-card__detail">{track.detail}</span>
              ) : (
                <span className="muted-text">Awaiting reviewer activity</span>
              )}
            </div>

            <div className="reviewer-track-card__foot">
              <span className="mono-meta tabular-nums">
                {track.eventCount} {track.eventCount === 1 ? "event" : "events"}
              </span>
              {track.score !== null && (
                <span className="mono-meta tabular-nums">score: {track.score}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
