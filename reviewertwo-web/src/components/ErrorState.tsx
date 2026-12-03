import { IconAlert, IconRefresh } from "./Icons";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  message,
  onRetry,
  retryLabel = "Retry",
}: ErrorStateProps) {
  return (
    <div className="state-box state-box--error" role="alert">
      <div className="state-box__row">
        <span className="icon-box">
          <IconAlert size={16} />
        </span>
        <span className="state-box__message">{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="btn btn--secondary btn--sm" onClick={onRetry}>
          <IconRefresh size={14} />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  );
}
