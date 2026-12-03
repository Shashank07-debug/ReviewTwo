import { useOutletContext } from "react-router-dom";
import type { ReviewLifecycleStatus } from "./reviewStatus";

export interface ActiveReviewSummary {
  jobId: string;
  status: ReviewLifecycleStatus;
  label: string;
}

export interface ShellContextValue {
  papersRefreshTick: number;
  triggerPapersRefresh: () => void;
  openUploadDialog: () => void;
  openNewReviewDialog: () => void;
  setLastJobId: (jobId: string) => void;
  setActiveReviewSummary: (summary: ActiveReviewSummary | null) => void;
}

export function useShellContext() {
  return useOutletContext<ShellContextValue>();
}
