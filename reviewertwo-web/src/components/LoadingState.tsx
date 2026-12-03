export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="state-box state-box--loading" role="status" aria-live="polite">
      <span className="spinner-dot" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
