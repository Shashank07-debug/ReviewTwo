import { useState } from "react";
import { getPassage } from "../api/client";
import { useDevMode } from "../utils/devMode";
import { getErrorMessage, isRecord, pickString } from "../utils/paperHelpers";
import { IconBookOpen, IconChevronDown, IconChevronRight } from "./Icons";
import { ErrorState } from "./ErrorState";
import { JsonViewer } from "./JsonViewer";
import { LoadingState } from "./LoadingState";

interface PassageViewerProps {
  versionId: string;
  passageRef: string;
}

export function PassageViewer({ versionId, passageRef }: PassageViewerProps) {
  const [devMode] = useDevMode();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<unknown>(null);
  const [loaded, setLoaded] = useState(false);

  async function fetchPassage() {
    setLoading(true);
    setError(null);
    try {
      const res = await getPassage(versionId, passageRef);
      setData(res);
      setLoaded(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && !loaded && !loading) {
      void fetchPassage();
    }
  }

  const passageText =
    typeof data === "string"
      ? data
      : pickString(data, ["text", "content", "passage", "excerpt", "body"]);

  const sectionName = isRecord(data)
    ? pickString(data, ["sectionTitle", "section", "heading", "title"])
    : null;

  return (
    <div className="passage-viewer">
      <button
        type="button"
        className="btn btn--secondary btn--sm"
        onClick={handleToggle}
        aria-expanded={open}
      >
        <IconBookOpen size={14} />
        <span>{open ? "Hide passage" : "View passage"}</span>
        <span className="icon-box">
          {open ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
        </span>
      </button>

      {open && (
        <div className="passage-panel">
          <div className="passage-panel__meta">
            <span className="mono-tag">{passageRef}</span>
            {sectionName && <span className="muted-text">{sectionName}</span>}
          </div>

          {loading && <LoadingState label="Loading passage..." />}
          {error && (
            <ErrorState message={error} onRetry={() => void fetchPassage()} />
          )}

          {!loading && !error && loaded && (
            <div className="passage-panel__body">
              {passageText ? (
                <blockquote className="passage-quote">{passageText}</blockquote>
              ) : (
                <p className="muted-text">No text snippet returned for this reference.</p>
              )}
              {devMode && (
                <JsonViewer data={data} title="Passage JSON" defaultOpen={!passageText} />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
