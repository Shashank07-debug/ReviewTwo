import { createContext, useContext } from "react";
import type { ReviewLifecycleStatus } from "./reviewStatus";

export interface ActiveReviewSummary {
  jobId: string;
  status: ReviewLifecycleStatus;
  label: string;
}

export interface ShellContextValue {
  lastJobId: string | null;
  setLastJobId: (jobId: string) => void;
  activeReviewSummary: ActiveReviewSummary | null;
  setActiveReviewSummary: (summary: ActiveReviewSummary | null) => void;
  registerPapersReload: (fn: () => void) => void;
  notifyPapersChanged: () => void;
}

export const ShellContext = createContext<ShellContextValue | null>(null);

export function useShellContext(): ShellContextValue {
  const ctx = useContext(ShellContext);
  if (!ctx) {
    throw new Error("useShellContext must be used inside ProtectedLayout");
  }
  return ctx;
}
