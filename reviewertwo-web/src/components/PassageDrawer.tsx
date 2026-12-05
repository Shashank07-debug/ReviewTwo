import { useEffect, useRef, useState } from "react";
import { getPassage } from "../api/client";
import { useDevMode } from "../utils/devMode";
import { getErrorMessage, isRecord, pickString } from "../utils/paperHelpers";
import { ErrorState } from "./ErrorState";
import { IconBookOpen, IconX } from "./Icons";
import { JsonViewer } from "./JsonViewer";

interface PassageDrawerProps {
  open: boolean;
  versionId: string | null;
  passageRef: string | null;
  onClose: () => void;
}

export function PassageDrawer({
  open,
  versionId,
  passageRef,
  onClose,
}: PassageDrawerProps) {
  const [devMode] = useDevMode();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<unknown>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !versionId || !passageRef) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    getPassage(versionId, passageRef)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, versionId, passageRef, reloadTick]);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open || !passageRef) return null;

  const heading = isRecord(data)
    ? pickString(data, ["heading", "sectionTitle", "title", "section"])
    : null;
  const passageText =
    typeof data === "string"
      ? data
      : pickString(data, ["text", "content", "passage", "excerpt", "quote", "body"]);

  return (
    <div
      className="drawer-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <aside
        ref={panelRef}
        tabIndex={-1}
        className="passage-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="passage-drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="passage-drawer__handle" aria-hidden="true" />
        <header className="passage-drawer__header">
          <div className="passage-drawer__title-group">
            <span className="mono-tag">{passageRef}</span>
            <h2 id="passage-drawer-title" className="passage-drawer__title">
              {heading || "Manuscript passage"}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close passage drawer"
          >
            <IconX size={18} />
          </button>
        </header>

        <div className="passage-drawer__body">
          {!versionId && (
            <ErrorState
              message="No parsed manuscript version is available for passage lookup."
            />
          )}

          {versionId && loading && (
            <div className="skeleton-stack" aria-busy="true" aria-label="Loading passage">
              <div className="skeleton-card" />
              <div className="skeleton-card" />
            </div>
          )}

          {versionId && !loading && error && (
            <ErrorState
              message={error}
              onRetry={() => setReloadTick((t) => t + 1)}
            />
          )}

          {versionId && !loading && !error && (
            <div className="stack-md">
              {passageText ? (
                <blockquote className="passage-drawer__quote">{passageText}</blockquote>
              ) : (
                <div className="empty-inline-note">
                  <IconBookOpen size={16} />
                  <span>No excerpt text was returned for this reference.</span>
                </div>
              )}

              {devMode && data !== null && (
                <JsonViewer data={data} title="Passage JSON" />
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
