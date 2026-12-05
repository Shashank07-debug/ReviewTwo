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
import { IconActivity, IconEdit, IconFileText, IconTrash } from "./Icons";
import { JsonViewer } from "./JsonViewer";
import { StatusIndicator } from "./StatusIndicator";

interface PaperListProps {
  papers: Record<string, unknown>[];
  onPasteText: (paperId: string, paperTitle: string) => void;
  onDelete: (paperId: string, paperTitle: string) => void;
}

export function PaperTable({ papers, onPasteText, onDelete }: PaperListProps) {
  const [devMode] = useDevMode();

  return (
    <div className="table-wrap">
      <table className="paper-table">
        <thead>
          <tr>
            <th>Manuscript</th>
            <th>Uploaded</th>
            <th>Status</th>
            <th className="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          {papers.map((paper, idx) => {
            const id = getPaperId(paper);
            const title = getPaperTitle(paper);
            const createdAt = getPaperCreatedAt(paper);
            const status = getPaperStatus(paper);
            const jobId = getPaperReviewJobId(paper);
            const rowKey = id || String(idx);

            return (
              <tr key={rowKey}>
                <td>
                  <div className="paper-cell-main">
                    {id ? (
                      <Link
                        to={`/papers/${encodeURIComponent(id)}`}
                        className="paper-title-link"
                      >
                        {title}
                      </Link>
                    ) : (
                      <span className="paper-title-text">{title}</span>
                    )}
                    {devMode && (
                      <div className="paper-cell-json">
                        <span className="mono-meta">id: {id || "—"}</span>
                        <JsonViewer data={paper} title="Inspect JSON" />
                      </div>
                    )}
                  </div>
                </td>
                <td className="tabular-nums muted-cell">
                  {formatDateLabel(createdAt)}
                </td>
                <td>
                  {status ? (
                    <StatusIndicator label={status} tone="accent" />
                  ) : (
                    <span className="muted-text">Ready</span>
                  )}
                </td>
                <td>
                  <div className="row-actions">
                    {id && (
                      <Link
                        to={`/papers/${encodeURIComponent(id)}`}
                        className="btn btn--secondary btn--sm"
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
                        <span>Report</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => onPasteText(id, title)}
                      disabled={!id}
                    >
                      <IconEdit size={14} />
                      <span>Paste text</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost-danger btn--sm"
                      onClick={() => onDelete(id, title)}
                      disabled={!id}
                      aria-label={`Delete ${title}`}
                    >
                      <IconTrash size={14} />
                      <span>Delete</span>
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
