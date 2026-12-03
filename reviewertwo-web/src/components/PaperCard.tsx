import { Link } from "react-router-dom";
import {
  formatDateLabel,
  getPaperCreatedAt,
  getPaperId,
  getPaperStatus,
  getPaperTitle,
  getPaperVersionId,
} from "../utils/paperHelpers";
import { IconEdit, IconFileText, IconTrash } from "./Icons";
import { JsonViewer } from "./JsonViewer";
import { StatusIndicator } from "./StatusIndicator";

interface PaperCardProps {
  paper: Record<string, unknown>;
  onPasteText: (paperId: string, paperTitle: string) => void;
  onDelete: (paperId: string, paperTitle: string) => void;
}

export function PaperCard({ paper, onPasteText, onDelete }: PaperCardProps) {
  const id = getPaperId(paper);
  const title = getPaperTitle(paper);
  const createdAt = getPaperCreatedAt(paper);
  const versionId = getPaperVersionId(paper);
  const status = getPaperStatus(paper);

  return (
    <article className="paper-card">
      <div className="paper-card__header">
        <div className="paper-card__meta">
          <span className="mono-tag">{id || "—"}</span>
          {status && <StatusIndicator label={status} tone="accent" />}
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

      <dl className="paper-card__details">
        <div>
          <dt>Created</dt>
          <dd className="tabular-nums">{formatDateLabel(createdAt)}</dd>
        </div>
        {versionId && (
          <div>
            <dt>Version</dt>
            <dd className="mono-meta">{versionId}</dd>
          </div>
        )}
      </dl>

      <div className="paper-card__json">
        <JsonViewer data={paper} title="Raw JSON" />
      </div>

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
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() => onPasteText(id, title)}
          disabled={!id}
        >
          <IconEdit size={14} />
          <span>Add pasted text</span>
        </button>
        <button
          type="button"
          className="btn btn--ghost-danger btn--sm"
          onClick={() => onDelete(id, title)}
          disabled={!id}
        >
          <IconTrash size={14} />
          <span>Delete</span>
        </button>
      </div>
    </article>
  );
}
