import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDevMode } from "../utils/devMode";
import {
  formatDateLabel,
  getPaperCreatedAt,
  getPaperId,
  getPaperReviewJobId,
  getPaperStatus,
  getPaperTitle,
} from "../utils/paperHelpers";
import {
  IconActivity,
  IconEdit,
  IconFileText,
  IconMoreVertical,
  IconTrash,
} from "./Icons";
import { JsonViewer } from "./JsonViewer";
import { StatusIndicator } from "./StatusIndicator";

interface PaperCardProps {
  paper: Record<string, unknown>;
  onPasteText: (paperId: string, paperTitle: string) => void;
  onDelete: (paperId: string, paperTitle: string) => void;
}

export function PaperCard({ paper, onPasteText, onDelete }: PaperCardProps) {
  const [devMode] = useDevMode();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const id = getPaperId(paper);
  const title = getPaperTitle(paper);
  const createdAt = getPaperCreatedAt(paper);
  const status = getPaperStatus(paper);
  const jobId = getPaperReviewJobId(paper);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  return (
    <article className="paper-card">
      <div className="paper-card__header">
        <div className="paper-card__top-row">
          <StatusIndicator label={status ?? "Ready"} tone={status ? "accent" : "neutral"} />

          <div className="overflow-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`More actions for ${title}`}
            >
              <IconMoreVertical size={18} />
            </button>

            {menuOpen && (
              <div className="overflow-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="overflow-menu__item"
                  onClick={() => {
                    setMenuOpen(false);
                    onPasteText(id, title);
                  }}
                  disabled={!id}
                >
                  <IconEdit size={15} />
                  <span>Paste text</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="overflow-menu__item overflow-menu__item--danger"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(id, title);
                  }}
                  disabled={!id}
                >
                  <IconTrash size={15} />
                  <span>Delete manuscript</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <h3 className="paper-card__title">
          {id ? (
            <Link to={`/papers/${encodeURIComponent(id)}`} className="paper-title-link">
              {title}
            </Link>
          ) : (
            title
          )}
        </h3>
      </div>

      <p className="paper-card__date tabular-nums">
        Uploaded {formatDateLabel(createdAt)}
      </p>

      {devMode && (
        <div className="paper-card__json">
          <JsonViewer data={paper} title="Raw JSON" />
        </div>
      )}

      <div className="paper-card__actions">
        {id && (
          <Link
            to={`/papers/${encodeURIComponent(id)}`}
            className="btn btn--primary btn--sm"
          >
            <IconFileText size={14} />
            <span>Open</span>
          </Link>
        )}
        {jobId && (
          <Link
            to={`/reviews/${encodeURIComponent(jobId)}`}
            className="btn btn--secondary btn--sm"
          >
            <IconActivity size={14} />
            <span>View report</span>
          </Link>
        )}
      </div>
    </article>
  );
}
