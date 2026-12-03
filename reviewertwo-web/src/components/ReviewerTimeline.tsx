import { useState } from "react";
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

export function ReviewerTimeline({
  events,
  rawLog,
  connectionState,
}: ReviewerTimelineProps) {
  const [showRawLog, setShowRawLog] = useState(false);

  return (
    <div className="timeline-container">
      <div className="timeline-toolbar">
        <span className="mono-meta tabular-nums">
          {events.length} {events.length === 1 ? "event" : "events"} recorded
        </span>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => setShowRawLog((v) => !v)}
          aria-expanded={showRawLog}
        >
          <IconCode size={14} />
          <span>{showRawLog ? "Activity feed" : "Raw SSE stream"}</span>
        </button>
      </div>

      {showRawLog ? (
        <pre className="log-pre">{rawLog || "(no events received yet)"}</pre>
      ) : events.length === 0 ? (
        <div className="timeline-empty">
          <IconActivity size={16} />
          <span>
            {connectionState === "CONNECTING"
              ? "Connecting to review event stream..."
              : connectionState === "CLOSED"
                ? "Stream closed with no live events emitted."
                : connectionState === "DISCONNECTED"
                  ? "Stream disconnected before events arrived."
                  : "Waiting for reviewer events from the backend..."}
          </span>
        </div>
      ) : (
        <ol className="timeline-feed">
          {events.map((ev, index) => {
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
              lowerStatus.includes("fail");

            return (
              <li key={ev.uid} className="timeline-row">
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
                      {ev.id && <span className="mono-meta">id:{ev.id}</span>}
                      {ev.timestamp && (
                        <span className="mono-meta tabular-nums">
                          {formatDateLabel(ev.timestamp)}
                        </span>
                      )}
                    </div>
                  </div>

                  {ev.message && <p className="timeline-row__message">{ev.message}</p>}

                  {typeof ev.parsedData === "object" && ev.parsedData !== null ? (
                    <JsonViewer data={ev.parsedData} title="Event payload" />
                  ) : (
                    !ev.message &&
                    ev.rawData && <pre className="timeline-item__raw">{ev.rawData}</pre>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
