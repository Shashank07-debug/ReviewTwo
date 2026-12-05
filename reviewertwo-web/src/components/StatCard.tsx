interface StatCardProps {
  label: string;
  value: number | string;
  meta?: string;
  accent?: "accent" | "success" | "neutral";
}

export function StatCard({ label, value, meta, accent = "neutral" }: StatCardProps) {
  return (
    <div className={`stat-card stat-card--${accent}`}>
      <div className="stat-card__label">{label}</div>
      <div className="stat-card__value tabular-nums">{value}</div>
      {meta && <div className="stat-card__meta">{meta}</div>}
    </div>
  );
}
