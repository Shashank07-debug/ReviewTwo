import { memo, useState } from "react";
import { useDevMode } from "../utils/devMode";
import { formatDateLabel } from "../utils/paperHelpers";
import type { ParsedSseEvent } from "../utils/reviewHelpers";
import type { SseConnectionState } from "../utils/reviewStatus";
import { IconActivity, IconCode } from "./Icons";
import { JsonViewer } from "./JsonViewer";
import { StatusIndicator } from "./StatusIndicator";

interface ReviewerTimelineProps {
  events: ParsedSseEvent[];
  rawLog: string;
  connectionState: SseConnectionState;
}

const TimelineRow = memo(function TimelineRow({
  ev,
  index,
  devMode,
}: {
  ev: ParsedSseEvent;
  index: number;
  devMode: boolean;
}) {
  const lowerEv = ev.event.toLowerCase();
  const lowerStatus = (ev.status ?? "").toLowerCase();
  const isComplete =
    lowerEv.includes("done") ||
    lowerEv.includes("complete") ||
    lowerStatus.includes("done") ||
    lowerStatus.includes("complete");
  const isError =
    lowerEv.includes("error") ||
    lowerEv.includes("fail") ||
    lowerEv.includes("timeout") ||
    lowerStatus.includes("fail") ||
    lowerStatus.includes("timeout");

  return (
    <li className="timeline-row">
      <div className="timeline-row__rail" aria-hidden="true">
        <span
          className={`timeline-row__marker${
            isComplete
              ? " timeline-row__marker--success"
              : isError
                ? " timeline-row__marker--error"
                : ""
          }`}
        >
          {String(index + 1).padStart(2, "0")}
        </span>
      </div>

      <div className="timeline-row__body">
        <div className="timeline-row__head">
          <div className="timeline-row__badges">
            <span className="mono-tag">{ev.event}</span>
            {ev.category && (
              <StatusIndicator
                label={ev.category}
                tone={isComplete ? "success" : isError ? "error" : "accent"}
              />
            )}
            {ev.reviewer && ev.reviewer !== ev.category && (
              <span className="reviewer-chip">{ev.reviewer}</span>
            )}
          </div>

          <div className="timeline-row__meta">
            {ev.timestamp && (
              <span className="mono-meta tabular-nums">
                {formatDateLabel(ev.timestamp)}
              </span>
            )}
          </div>
        </div>

        {ev.message && <p className="timeline-row__message">{ev.message}</p>}

        {devMode && typeof ev.parsedData === "object" && ev.parsedData !== null ? (
          <JsonViewer data={ev.parsedData} title="Event payload" />
        ) : null}
      </div>
    </li>
  );
});

export function ReviewerTimeline({
  events,
  rawLog,
  connectionState,
}: ReviewerTimelineProps) {
  const [devMode] = useDevMode();
  const [showRawLog, setShowRawLog] = useState(false);

  return (
    <div className="timeline-container">
      <div className="timeline-toolbar">
        <span className="mono-meta tabular-nums">
          {events.length} {events.length === 1 ? "event" : "events"} recorded
        </span>

        {devMode && rawLog && (
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => setShowRawLog((prev) => !prev)}
            aria-expanded={showRawLog}
          >
            <IconCode size={14} />
            <span>{showRawLog ? "Hide raw log" : "Raw log"}</span>
          </button>
        )}
      </div>

      {events.length === 0 ? (
        <div className="timeline-empty">
          <IconActivity size={18} />
          <span>
            {connectionState === "CLOSED"
              ? "Review job has finished."
              : "Waiting for reviewer updates..."}
          </span>
        </div>
      ) : (
        <ol className="timeline-list">
          {events.map((ev, idx) => (
            <TimelineRow key={ev.uid} ev={ev} index={idx} devMode={devMode} />
          ))}
        </ol>
      )}

      {devMode && showRawLog && rawLog && (
        <pre className="raw-sse-log" aria-label="Raw SSE stream output">
          {rawLog}
        </pre>
      )}
    </div>
  );
}
