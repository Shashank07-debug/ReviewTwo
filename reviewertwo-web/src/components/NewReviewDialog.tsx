import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { listPapers, startReview } from "../api/client";
import { useDialogFocus } from "../hooks/useDialogFocus";
import {
  extractPapersList,
  getErrorMessage,
  getPaperId,
  getPaperTitle,
  isRecord,
  pickString,
} from "../utils/paperHelpers";
import { useToast } from "../utils/toastContext";
import { ErrorState } from "./ErrorState";
import { IconAlertCircle, IconPlay, IconX } from "./Icons";
import { LoadingState } from "./LoadingState";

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
  const cardRef = useRef<HTMLDivElement>(null);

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
    setLoadingList(true);
    setSubmitError(null);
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

  useDialogFocus({
    open,
    containerRef: cardRef,
    disabled: submitting,
    onClose,
  });

  if (!open) return null;

  async function handleStart(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!selectedId) {
      setSubmitError("Select a manuscript to review.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res: unknown = await startReview(selectedId);
      const jobId =
        pickString(res, ["jobId", "id", "reviewId", "reviewJobId"]) ??
        (isRecord(res) ? pickString(res.data, ["jobId", "id"]) : null);
      if (!jobId) {
        setSubmitError("Could not start the review job. Please try again.");
        return;
      }
      pushToast("Multi-agent peer review started", "success");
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
        ref={cardRef}
        tabIndex={-1}
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-review-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="new-review-dialog-title" className="modal-title">
              Start new peer review
            </h2>
            <p className="modal-subtitle">
              Launch specialist Methods, Novelty, and Writing reviewers in parallel.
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

        {loadingList && <LoadingState label="Loading manuscripts..." />}

        {!loadingList && listError && (
          <ErrorState message={listError} onRetry={() => void loadPapers()} />
        )}

        {!loadingList && !listError && papers.length === 0 && (
          <p className="empty-inline-note">
            No manuscripts uploaded yet. Upload a PDF before starting a review.
          </p>
        )}

        {!loadingList && !listError && papers.length > 0 && (
          <form className="stack-md" onSubmit={handleStart}>
            <div className="form-field">
              <label className="form-label" htmlFor="review-paper-select">
                Select manuscript
              </label>
              <select
                id="review-paper-select"
                className="select"
                value={selectedId}
                disabled={submitting}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setSubmitError(null);
                }}
              >
                {papers.map((paper, idx) => {
                  const id = getPaperId(paper);
                  const title = getPaperTitle(paper);
                  if (!id) return null;
                  return (
                    <option key={id || idx} value={id}>
                      {title}
                    </option>
                  );
                })}
              </select>
            </div>

            {submitError && (
              <div className="inline-alert inline-alert--error" role="alert">
                <IconAlertCircle size={16} />
                <span>{submitError}</span>
              </div>
            )}

            <div className="modal-actions">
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
                disabled={submitting || !selectedId}
              >
                <IconPlay size={14} />
                <span>{submitting ? "Starting review..." : "Start review"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
