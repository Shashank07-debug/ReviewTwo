import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getRelated, getReport } from "../api";
import { getErrorMessage } from "../utils/paperHelpers";
import { deriveReviewLifecycle } from "../utils/reviewStatus";
import { useReviewStream } from "./useReviewStream";

export function useReviewLifecycle(jobId: string, onReportRefreshed?: () => void) {
  const [report, setReport] = useState<unknown>(null);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportError, setReportError] = useState<string | null>(null);

  const [related, setRelated] = useState<unknown>(null);
  const [relatedLoading, setRelatedLoading] = useState(true);
  const [relatedError, setRelatedError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const reportReqSeqRef = useRef(0);
  const relatedReqSeqRef = useRef(0);
  const finalSyncTriggeredRef = useRef(false);
  const onReportRefreshedRef = useRef(onReportRefreshed);

  useEffect(() => {
    onReportRefreshedRef.current = onReportRefreshed;
  }, [onReportRefreshed]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchReport = useCallback(
    async (notify = false) => {
      if (!jobId) return;
      const reqId = ++reportReqSeqRef.current;
      setReportLoading(true);
      setReportError(null);
      try {
        const data: unknown = await getReport(jobId);
        if (!mountedRef.current || reqId !== reportReqSeqRef.current) return;
        setReport(data);
        if (notify) onReportRefreshedRef.current?.();
      } catch (err) {
        if (!mountedRef.current || reqId !== reportReqSeqRef.current) return;
        setReportError(getErrorMessage(err));
      } finally {
        if (mountedRef.current && reqId === reportReqSeqRef.current) {
          setReportLoading(false);
        }
      }
    },
    [jobId]
  );

  const fetchRelated = useCallback(async () => {
    if (!jobId) return;
    const reqId = ++relatedReqSeqRef.current;
    setRelatedLoading(true);
    setRelatedError(null);
    try {
      const data: unknown = await getRelated(jobId);
      if (!mountedRef.current || reqId !== relatedReqSeqRef.current) return;
      setRelated(data);
    } catch (err) {
      if (!mountedRef.current || reqId !== relatedReqSeqRef.current) return;
      setRelatedError(getErrorMessage(err));
    } finally {
      if (mountedRef.current && reqId === relatedReqSeqRef.current) {
        setRelatedLoading(false);
      }
    }
  }, [jobId]);

  const handleFinalSync = useCallback(() => {
    if (finalSyncTriggeredRef.current) return;
    finalSyncTriggeredRef.current = true;
    void fetchReport(false);
    void fetchRelated();
  }, [fetchReport, fetchRelated]);

  const stream = useReviewStream(jobId, {
    onTerminalEvent: handleFinalSync,
    onStreamClosed: handleFinalSync,
  });

  // Initial load on mount / jobId change (Scenario G: page refresh restores backend state)
  useEffect(() => {
    if (!jobId) return;
    finalSyncTriggeredRef.current = false;

    const reportReqId = ++reportReqSeqRef.current;
    getReport(jobId)
      .then((data: unknown) => {
        if (!mountedRef.current || reportReqId !== reportReqSeqRef.current) return;
        setReportError(null);
        setReport(data);
      })
      .catch((err) => {
        if (!mountedRef.current || reportReqId !== reportReqSeqRef.current) return;
        setReportError(getErrorMessage(err));
      })
      .finally(() => {
        if (mountedRef.current && reportReqId === reportReqSeqRef.current) {
          setReportLoading(false);
        }
      });

    const relatedReqId = ++relatedReqSeqRef.current;
    getRelated(jobId)
      .then((data: unknown) => {
        if (!mountedRef.current || relatedReqId !== relatedReqSeqRef.current) return;
        setRelatedError(null);
        setRelated(data);
      })
      .catch((err) => {
        if (!mountedRef.current || relatedReqId !== relatedReqSeqRef.current) return;
        setRelatedError(getErrorMessage(err));
      })
      .finally(() => {
        if (mountedRef.current && relatedReqId === relatedReqSeqRef.current) {
          setRelatedLoading(false);
        }
      });
  }, [jobId]);

  const lifecycle = useMemo(
    () =>
      deriveReviewLifecycle({
        events: stream.events,
        report,
        connectionState: stream.connectionState,
        reportError,
      }),
    [stream.events, report, stream.connectionState, reportError]
  );

  const { connectionState, stopStream } = stream;

  // When all expected reviewers reach DONE (or terminal failure occurs),
  // stop the live stream immediately and fetch the final report once.
  useEffect(() => {
    if (!lifecycle.shouldCloseStream) return;
    const timer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      if (connectionState !== "CLOSED") {
        stopStream(true);
      }
      if (!finalSyncTriggeredRef.current) {
        handleFinalSync();
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [lifecycle.shouldCloseStream, connectionState, stopStream, handleFinalSync]);

  return {
    lifecycle,
    events: stream.events,
    rawLog: stream.rawLog,
    streamError: stream.streamError,
    retryAttempt: stream.retryAttempt,
    maxRetries: stream.maxRetries,
    reconnect: stream.reconnect,
    report,
    reportLoading,
    reportError,
    refreshReport: () => fetchReport(true),
    retryReport: () => fetchReport(false),
    related,
    relatedLoading,
    relatedError,
    refreshRelated: fetchRelated,
  };
}
