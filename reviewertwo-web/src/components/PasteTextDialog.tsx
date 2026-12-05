import { useRef, useState, type FormEvent } from "react";
import { pasteText } from "../api/client";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { getErrorMessage } from "../utils/paperHelpers";
import { IconAlertCircle, IconEdit, IconX } from "./Icons";

const MIN_TEXT_LENGTH = 500;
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
  const cardRef = useRef<HTMLDivElement>(null);

  useDialogFocus({
    open,
    containerRef: cardRef,
    disabled: loading,
    onClose,
  });

  if (!open) return null;

  const charCount = text.length;
  const trimmedCount = text.trim().length;
  const tooShort = trimmedCount > 0 && trimmedCount < MIN_TEXT_LENGTH;
  const tooLong = charCount > MAX_TEXT_LENGTH;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;

    if (trimmedCount < MIN_TEXT_LENGTH) {
      setError(
        `Paste at least ${MIN_TEXT_LENGTH.toLocaleString()} characters so reviewers have enough context.`
      );
      return;
    }
    if (tooLong) {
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
        ref={cardRef}
        tabIndex={-1}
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
            <p className="modal-subtitle">{paperTitle}</p>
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

        <form className="stack-md" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <div className="field-label-row">
              <label className="form-label" htmlFor="paste-text-body">
                Manuscript text
              </label>
              <span
                className={`char-counter tabular-nums${
                  tooShort || tooLong ? " char-counter--warn" : ""
                }`}
              >
                {charCount.toLocaleString()} / {MAX_TEXT_LENGTH.toLocaleString()} chars (min{" "}
                {MIN_TEXT_LENGTH})
              </span>
            </div>
            <textarea
              id="paste-text-body"
              className="textarea"
              rows={11}
              placeholder="Paste abstract, introduction, methods, results, and discussion text..."
              value={text}
              disabled={loading}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError(null);
              }}
              required
            />
          </div>

          {error && (
            <div className="inline-alert inline-alert--error" role="alert">
              <IconAlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="modal-actions">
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
              disabled={loading || tooLong}
            >
              <IconEdit size={15} />
              <span>{loading ? "Saving text..." : "Save & parse text"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
