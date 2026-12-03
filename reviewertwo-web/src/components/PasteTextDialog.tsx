import { useEffect, useState, type FormEvent } from "react";
import { pasteText } from "../api";
import { getErrorMessage } from "../utils/paperHelpers";
import { IconEdit, IconX } from "./Icons";

const MAX_TEXT_LENGTH = 250000;

interface PasteTextDialogProps {
  open: boolean;
  paperId: string;
  paperTitle: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function PasteTextDialog({
  open,
  paperId,
  paperTitle,
  onClose,
  onSuccess,
}: PasteTextDialogProps) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onClose]);

  if (!open) return null;

  const remaining = MAX_TEXT_LENGTH - text.length;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) {
      setError("Paste manuscript text before submitting.");
      return;
    }
    if (text.length > MAX_TEXT_LENGTH) {
      setError(`Text exceeds ${MAX_TEXT_LENGTH.toLocaleString()} characters.`);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await pasteText(paperId, text);
      setText("");
      onSuccess();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        className="modal-card modal-card--lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="paste-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="paste-dialog-title" className="modal-title">
              Add pasted manuscript text
            </h2>
            <p className="modal-subtitle">
              {paperTitle} <span className="mono-tag">{paperId}</span>
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={loading}
            aria-label="Close paste text dialog"
          >
            <IconX size={16} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="modal-body stack-md">
            <div className="field">
              <div className="row-between">
                <label className="field-label" htmlFor="paste-manuscript-textarea">
                  Manuscript body
                </label>
                <span className="mono-meta tabular-nums">
                  {text.length.toLocaleString()} / {MAX_TEXT_LENGTH.toLocaleString()} chars (
                  {remaining.toLocaleString()} remaining)
                </span>
              </div>
              <textarea
                id="paste-manuscript-textarea"
                className="textarea textarea--editorial"
                rows={14}
                maxLength={MAX_TEXT_LENGTH}
                placeholder="Paste abstract, sections, methodology, and results..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={loading}
                required
              />
            </div>

            {loading && <p className="status-text">Loading...</p>}
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={loading || !text.trim()}
            >
              <IconEdit size={15} />
              <span>{loading ? "Saving..." : "Submit text"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
