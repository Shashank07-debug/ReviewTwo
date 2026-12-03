import { useEffect, useState, type FormEvent } from "react";
import { uploadPaper } from "../api";
import { getErrorMessage } from "../utils/paperHelpers";
import { IconFileText, IconUpload, IconX } from "./Icons";

interface UploadDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UploadDialog({ open, onClose, onSuccess }: UploadDialogProps) {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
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

  function handleFileChange(selected: File | null) {
    setFile(selected);
    setError(null);
    if (selected && !title.trim()) {
      const cleaned = selected.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
      if (cleaned) setTitle(cleaned);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Paper title is required.");
      return;
    }
    if (!file) {
      setError("Select a PDF manuscript file.");
      return;
    }
    if (
      file.type &&
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Only PDF files are supported.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await uploadPaper(trimmedTitle, file);
      setTitle("");
      setFile(null);
      setFileKey((k) => k + 1);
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
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="upload-dialog-title" className="modal-title">
              Upload manuscript
            </h2>
            <p className="modal-subtitle">
              Submit a PDF paper to your ReviewerTwo library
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

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="modal-body stack-md">
            <div className="field">
              <label className="field-label" htmlFor="upload-paper-title">
                Paper title
              </label>
              <input
                id="upload-paper-title"
                className="input"
                type="text"
                placeholder="e.g. Sparse Attention Scaling Laws in Long-Context Models"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="upload-paper-file">
                PDF manuscript
              </label>
              <label className="file-dropzone" htmlFor="upload-paper-file">
                <input
                  key={fileKey}
                  id="upload-paper-file"
                  className="sr-only"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  disabled={loading}
                />
                <span className="file-dropzone__icon">
                  {file ? <IconFileText size={18} /> : <IconUpload size={18} />}
                </span>
                <span className="file-dropzone__text">
                  {file ? (
                    <>
                      <strong>{file.name}</strong>
                      <span className="mono-meta">{formatBytes(file.size)}</span>
                    </>
                  ) : (
                    <>
                      <strong>Choose a PDF file</strong>
                      <span className="muted-text">Application/PDF format</span>
                    </>
                  )}
                </span>
              </label>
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
            <button type="submit" className="btn btn--primary" disabled={loading}>
              <IconUpload size={15} />
              <span>{loading ? "Uploading..." : "Upload paper"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
