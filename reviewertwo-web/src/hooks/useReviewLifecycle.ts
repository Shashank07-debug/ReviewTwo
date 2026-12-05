import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getRelated, getReport } from "../api/client";
import { getErrorMessage } from "../utils/paperHelpers";
import { deriveReviewLifecycle } from "../utils/reviewStatus";
import { useReviewStream } from "./useReviewStream";

const POLL_INTERVAL_MS = 3000;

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
    async (opts: { notify?: boolean; silent?: boolean } = {}) => {
      if (!jobId) return;
      const reqId = ++reportReqSeqRef.current;
      if (!opts.silent) {
        setReportLoading(true);
      }
      setReportError(null);
      try {
        const data: unknown = await getReport(jobId);
        if (!mountedRef.current || reqId !== reportReqSeqRef.current) return;
        setReport(data);
        if (opts.notify) onReportRefreshedRef.current?.();
      } catch (err) {
        if (!mountedRef.current || reqId !== reportReqSeqRef.current) return;
        if (!opts.silent) {
          setReportError(getErrorMessage(err));
        }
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
    void fetchReport({ silent: true });
    void fetchRelated();
  }, [fetchReport, fetchRelated]);

  const handleStreamEvent = useCallback(() => {
    // Re-fetch GET /reviews/{jobId} on every SSE event so the report stays synchronized
    void fetchReport({ silent: true });
  }, [fetchReport]);

  const stream = useReviewStream(jobId, {
    onEvent: handleStreamEvent,
    onTerminalEvent: handleFinalSync,
    onStreamClosed: () => {
      void fetchReport({ silent: true });
    },
  });

  // Initial load on mount / jobId change
  useEffect(() => {
    if (!jobId) return;
    finalSyncTriggeredRef.current = false;

    const reportReqId = ++reportReqSeqRef.current;
    setReportLoading(true);
    setReportError(null);
    getReport(jobId)
      .then((data: unknown) => {
        if (!mountedRef.current || reportReqId !== reportReqSeqRef.current) return;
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
    setRelatedLoading(true);
    setRelatedError(null);
    getRelated(jobId)
      .then((data: unknown) => {
        if (!mountedRef.current || relatedReqId !== relatedReqSeqRef.current) return;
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

  const streamStoppedBeforeFinish =
    stream.connectionState === "RECONNECTING" ||
    stream.connectionState === "DISCONNECTED" ||
    stream.connectionState === "CLOSED" ||
    stream.connectionState === "FAILED";

  const prePollingLifecycle = useMemo(
    () =>
      deriveReviewLifecycle({
        events: stream.events,
        report,
        connectionState: stream.connectionState,
        reportError,
      }),
    [stream.events, report, stream.connectionState, reportError]
  );

  const isPollingFallback =
    !prePollingLifecycle.isComplete &&
    !prePollingLifecycle.isFailed &&
    streamStoppedBeforeFinish;

  const lifecycle = useMemo(
    () =>
      deriveReviewLifecycle({
        events: stream.events,
        report,
        connectionState: stream.connectionState,
        isPollingFallback,
        reportError,
      }),
    [stream.events, report, stream.connectionState, isPollingFallback, reportError]
  );

  const { connectionState, stopStream } = stream;

  // 3-second polling fallback when SSE drops/closes before job finishes
  useEffect(() => {
    if (!jobId || !isPollingFallback) return;
    const timer = window.setInterval(() => {
      void fetchReport({ silent: true });
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [jobId, isPollingFallback, fetchReport]);

  // Close stream and fetch final report + related when terminal state reached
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
    refreshReport: () => fetchReport({ notify: true }),
    retryReport: () => fetchReport({ notify: false }),
    related,
    relatedLoading,
    relatedError,
    refreshRelated: fetchRelated,
  };
}
