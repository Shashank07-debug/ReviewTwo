import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { ApiError, uploadPaper } from "../api/client";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { getErrorMessage, isRecord, pickString } from "../utils/paperHelpers";
import { IconAlertCircle, IconEdit, IconFileText, IconUpload, IconX } from "./Icons";

const MAX_TITLE_LENGTH = 200;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

interface UploadDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onRequestPasteText?: (paperId: string, paperTitle: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UploadDialog({
  open,
  onClose,
  onSuccess,
  onRequestPasteText,
}: UploadDialogProps) {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [noTextPaper, setNoTextPaper] = useState<{
    paperId: string;
    paperTitle: string;
  } | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useDialogFocus({
    open,
    containerRef: cardRef,
    disabled: loading,
    onClose,
  });

  if (!open) return null;

  function validateFile(candidate: File): string | null {
    const isPdfMime = candidate.type === "application/pdf";
    const isPdfExt = candidate.name.toLowerCase().endsWith(".pdf");
    if (!isPdfMime && !isPdfExt) {
      return "Please upload a PDF file.";
    }
    if (candidate.size > MAX_FILE_BYTES) {
      return "File exceeds the 20 MB limit.";
    }
    return null;
  }

  function handleFileChange(selected: File | null) {
    setNoTextPaper(null);
    if (!selected) {
      setFile(null);
      setError(null);
      return;
    }

    const fileError = validateFile(selected);
    if (fileError) {
      setFile(null);
      setError(fileError);
      return;
    }

    setFile(selected);
    setError(null);
    if (!title.trim()) {
      const cleaned = selected.name
        .replace(/\.pdf$/i, "")
        .replace(/[_-]+/g, " ")
        .trim()
        .slice(0, MAX_TITLE_LENGTH);
      if (cleaned) setTitle(cleaned);
    }
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!loading) setDragging(true);
  }

  function handleDragLeave() {
    setDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (loading) return;
    const dropped = e.dataTransfer.files?.[0] ?? null;
    handleFileChange(dropped);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;

    setNoTextPaper(null);
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Paper title is required.");
      return;
    }
    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      setError(`Paper title must be ${MAX_TITLE_LENGTH} characters or fewer.`);
      return;
    }
    if (!file) {
      setError("Select a PDF manuscript file.");
      return;
    }

    const fileError = validateFile(file);
    if (fileError) {
      setError(fileError);
      return;
    }

    setLoading(true);
    setProgress(0);
    setError(null);
    try {
      await uploadPaper(trimmedTitle, file, {
        onProgress: (pct) => setProgress(pct),
      });
      setTitle("");
      setFile(null);
      setFileKey((k) => k + 1);
      setProgress(0);
      onSuccess();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === "NO_TEXT") {
        const returnedPaperId = isRecord(err.body)
          ? pickString(err.body, ["paperId", "id"])
          : null;
        if (returnedPaperId && onRequestPasteText) {
          setNoTextPaper({ paperId: returnedPaperId, paperTitle: trimmedTitle });
        }
      }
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
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="upload-dialog-title" className="modal-title">
              Upload manuscript PDF
            </h2>
            <p className="modal-subtitle">
              Add a research paper up to 20 MB to parse sections and start peer review.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={loading}
            aria-label="Close upload dialog"
          >
            <IconX size={16} />
          </button>
        </div>

        <form className="stack-md" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <div className="field-label-row">
              <label className="form-label" htmlFor="upload-title">
                Manuscript title
              </label>
              <span className="char-counter tabular-nums">
                {title.length}/{MAX_TITLE_LENGTH}
              </span>
            </div>
            <input
              id="upload-title"
              type="text"
              className="input"
              maxLength={MAX_TITLE_LENGTH}
              placeholder="e.g. Efficient Attention Mechanisms for Long-Context Reasoning"
              value={title}
              disabled={loading}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="upload-pdf">
              PDF manuscript
            </label>
            <div
              className={`file-dropzone${dragging ? " file-dropzone--dragging" : ""}${
                file ? " file-dropzone--selected" : ""
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                key={fileKey}
                id="upload-pdf"
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                disabled={loading}
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />

              <div className="file-dropzone__icon" aria-hidden="true">
                {file ? <IconFileText size={20} /> : <IconUpload size={20} />}
              </div>

              {file ? (
                <div className="file-dropzone__info">
                  <strong>{file.name}</strong>
                  <span>{formatBytes(file.size)} · Ready to upload</span>
                </div>
              ) : (
                <div className="file-dropzone__info">
                  <strong>Drop your PDF here, or tap to browse</strong>
                  <span>PDF only · Maximum 20 MB</span>
                </div>
              )}

              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
              >
                {file ? "Choose another file" : "Choose PDF file"}
              </button>
            </div>
          </div>

          {loading && (
            <div className="upload-progress" aria-live="polite">
              <div className="upload-progress__row">
                <span>
                  {progress < 100
                    ? `Uploading manuscript...`
                    : "Parsing PDF text..."}
                </span>
                <span className="tabular-nums">{progress}%</span>
              </div>
              <div className="upload-progress__track">
                <div
                  className="upload-progress__fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="inline-alert inline-alert--error" role="alert">
              <IconAlertCircle size={16} />
              <div className="inline-alert__content">
                <span>{error}</span>
                {noTextPaper && onRequestPasteText && (
                  <div className="inline-alert__actions">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => {
                        const target = noTextPaper;
                        onClose();
                        onRequestPasteText(target.paperId, target.paperTitle);
                      }}
                    >
                      <IconEdit size={14} />
                      <span>Paste text instead</span>
                    </button>
                  </div>
                )}
              </div>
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
            <button type="submit" className="btn btn--primary" disabled={loading}>
              <IconUpload size={15} />
              <span>
                {loading
                  ? progress < 100
                    ? `Uploading ${progress}%`
                    : "Processing..."
                  : "Upload manuscript"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
