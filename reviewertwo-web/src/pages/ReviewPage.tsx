import { useCallback, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorState } from "../components/ErrorState";
import { IconArrowLeft } from "../components/Icons";
import { PageContainer } from "../components/PageContainer";
import { RelatedPapers } from "../components/RelatedPapers";
import { ReportSection } from "../components/ReportSection";
import { ReviewerTimeline } from "../components/ReviewerTimeline";
import { ReviewStatus } from "../components/ReviewStatus";
import { useReviewLifecycle } from "../hooks/useReviewLifecycle";
import { useShellContext } from "../utils/shellContext";
import { useToast } from "../utils/toastContext";

export default function ReviewPage() {
  const { jobId = "" } = useParams();
  return <ReviewWorkspace key={jobId} jobId={jobId} />;
}

function ReviewWorkspace({ jobId }: { jobId: string }) {
  const { pushToast } = useToast();
  const { setLastJobId, setActiveReviewSummary } = useShellContext();

  const handleReportRefreshed = useCallback(() => {
    pushToast("Report refreshed", "success");
  }, [pushToast]);

  const {
    lifecycle,
    events,
    rawLog,
    streamError,
    retryAttempt,
    maxRetries,
    reconnect,
    report,
    reportLoading,
    reportError,
    refreshReport,
    retryReport,
    related,
    relatedLoading,
    relatedError,
    refreshRelated,
  } = useReviewLifecycle(jobId, handleReportRefreshed);

  useEffect(() => {
    if (!jobId) return;
    setLastJobId(jobId);
  }, [jobId, setLastJobId]);

  useEffect(() => {
    if (!jobId) return;
    setActiveReviewSummary({
      jobId,
      status: lifecycle.overallStatus,
      label: lifecycle.overallLabel,
    });
  }, [jobId, lifecycle.overallStatus, lifecycle.overallLabel, setActiveReviewSummary]);

  return (
    <PageContainer>
      <div className="back-row">
        <Link to="/papers" className="back-link">
          <IconArrowLeft size={15} />
          <span>Back to papers</span>
        </Link>
      </div>

      <div className="stack-lg">
        <ReviewStatus
          jobId={jobId}
          lifecycle={lifecycle}
          retryAttempt={retryAttempt}
          maxRetries={maxRetries}
          onReconnect={reconnect}
        />

        <section id="timeline" className="surface-card">
          <div className="section-header">
            <div>
              <h2 className="section-heading">Live activity timeline</h2>
              <p className="section-subcopy">
                Ordered stream of reviewer lifecycle events delivered over SSE
              </p>
            </div>
          </div>

          {streamError && !lifecycle.isComplete && !lifecycle.isFailed && (
            <ErrorState
              message={streamError}
              onRetry={
                lifecycle.connectionState === "DISCONNECTED" ||
                lifecycle.connectionState === "FAILED"
                  ? reconnect
                  : undefined
              }
              retryLabel="Reconnect stream"
            />
          )}

          <ReviewerTimeline
            events={events}
            rawLog={rawLog}
            connectionState={lifecycle.connectionState}
          />
        </section>

        <ReportSection
          jobId={jobId}
          report={report}
          lifecycle={lifecycle}
          loading={reportLoading}
          error={reportError}
          onRefresh={() => void refreshReport()}
          onRetry={() => void retryReport()}
        />

        <RelatedPapers
          related={related}
          loading={relatedLoading}
          error={relatedError}
          onRefresh={() => void refreshRelated()}
        />
      </div>
    </PageContainer>
  );
}
