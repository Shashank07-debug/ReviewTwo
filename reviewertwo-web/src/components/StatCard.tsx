interface StatCardProps {
  label: string;
  value: number | string;
  meta?: string;
}

export function StatCard({ label, value, meta }: StatCardProps) {
  return (
    <div className="stat-card">
      <div className="stat-card__label">{label}</div>
      <div className="stat-card__value">{value}</div>
      {meta && <div className="stat-card__meta">{meta}</div>}
    </div>
  );
}
