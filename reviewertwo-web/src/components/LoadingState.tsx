import { useEffect, useState } from "react";

interface LoadingStateProps {
  label?: string;
  coldStartLabel?: string;
}

export function LoadingState({
  label = "Loading...",
  coldStartLabel = "Waking up the server… This may take a few seconds.",
}: LoadingStateProps) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 3000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="state-box state-box--loading" role="status" aria-live="polite">
      <span className="spinner-dot" aria-hidden="true" />
      <span>{slow ? coldStartLabel : label}</span>
    </div>
  );
}
