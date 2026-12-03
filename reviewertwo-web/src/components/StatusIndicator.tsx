export type StatusTone = "neutral" | "accent" | "success" | "warning" | "error";

interface StatusIndicatorProps {
  label: string;
  tone?: StatusTone;
  live?: boolean;
}

export function StatusIndicator({
  label,
  tone = "neutral",
  live = false,
}: StatusIndicatorProps) {
  return (
    <span className={`status-badge status-badge--${tone}`}>
      <span className={`status-dot${live ? " status-dot--live" : ""}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
