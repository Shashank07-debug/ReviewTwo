import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { listPapers, startReview } from "../api";
import {
  extractPapersList,
  getErrorMessage,
  getPaperId,
  getPaperTitle,
  isRecord,
  pickString,
} from "../utils/paperHelpers";
import { IconPlay, IconX } from "./Icons";
import { LoadingState } from "./LoadingState";
import { ErrorState } from "./ErrorState";
import { useToast } from "../utils/toastContext";

interface NewReviewDialogProps {
  open: boolean;
  onClose: () => void;
}

export function NewReviewDialog({ open, onClose }: NewReviewDialogProps) {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [papers, setPapers] = useState<Record<string, unknown>[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadPapers = async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const data = await listPapers();
      const list = extractPapersList(data);
      setPapers(list);
      if (list.length > 0) {
        const firstId = getPaperId(list[0]);
        setSelectedId((prev) => prev || firstId);
      }
    } catch (err) {
      setListError(getErrorMessage(err));
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    listPapers()
      .then((data) => {
        if (cancelled) return;
        const list = extractPapersList(data);
        setListError(null);
        setPapers(list);
        if (list.length > 0) {
          const firstId = getPaperId(list[0]);
          setSelectedId((prev) => prev || firstId);
        }
      })
      .catch((err) => {
        if (!cancelled) setListError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  async function handleStart(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) {
      setSubmitError("Select a paper to review.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res: unknown = await startReview(selectedId);
      const jobId =
        pickString(res, ["jobId", "id", "reviewId"]) ??
        (isRecord(res) ? pickString(res.data, ["jobId", "id"]) : null);
      if (!jobId) {
        setSubmitError(
          `Review started, but no jobId or id was returned: ${JSON.stringify(res)}`
        );
        return;
      }
      pushToast("Peer review started", "success");
      onClose();
      navigate(`/reviews/${encodeURIComponent(jobId)}`);
    } catch (err) {
      setSubmitError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-review-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="new-review-dialog-title" className="modal-title">
              Start peer review
            </h2>
            <p className="modal-subtitle">
              Choose an uploaded paper to initiate an automated review job
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close new review dialog"
          >
            <IconX size={16} />
          </button>
        </div>

        <form onSubmit={(e) => void handleStart(e)}>
          <div className="modal-body stack-md">
            {loadingList && <LoadingState label="Loading papers..." />}
            {listError && <ErrorState message={listError} onRetry={() => void loadPapers()} />}

            {!loadingList && !listError && papers.length === 0 && (
              <p className="muted-text">
                No papers available yet. Upload a PDF manuscript first.
              </p>
            )}

            {!loadingList && papers.length > 0 && (
              <div className="field">
                <label className="field-label" htmlFor="review-paper-select">
                  Select manuscript
                </label>
                <select
                  id="review-paper-select"
                  className="select"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  disabled={submitting}
                >
                  {papers.map((p, idx) => {
                    const id = getPaperId(p);
                    const title = getPaperTitle(p);
                    return (
                      <option key={id || idx} value={id}>
                        {title} ({id})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {submitting && <p className="status-text">Loading...</p>}
            {submitError && (
              <p className="inline-error" role="alert">
                {submitError}
              </p>
            )}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={submitting || loadingList || !selectedId}
            >
              <IconPlay size={14} />
              <span>{submitting ? "Starting..." : "Start review"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
