import { useCallback, useEffect, useReducer, useRef } from "react";
import { ApiError, streamReview, type SseEvent } from "../api/client";
import { getErrorMessage } from "../utils/paperHelpers";
import { parseSseEvent, type ParsedSseEvent } from "../utils/reviewHelpers";
import {
  isOverallFailureEvent,
  isOverallTerminalEvent,
  type SseConnectionState,
} from "../utils/reviewStatus";

export const MAX_STREAM_RETRIES = 4;
const RETRY_DELAYS_MS = [2000, 4000, 8000, 12000];

interface StreamState {
  events: ParsedSseEvent[];
  seenKeys: Set<string>;
  rawLog: string;
  connectionState: SseConnectionState;
  streamError: string | null;
  retryAttempt: number;
  reconnectTick: number;
}

type StreamAction =
  | { type: "RESET" }
  | { type: "CONNECTING" }
  | { type: "CONNECTED" }
  | { type: "EVENT"; parsed: ParsedSseEvent; dedupKey: string; rawLine: string }
  | { type: "RECONNECTING"; error: string; retryAttempt: number }
  | { type: "DISCONNECTED"; error: string }
  | { type: "CLOSED" }
  | { type: "MANUAL_RECONNECT" };

function createInitialState(): StreamState {
  return {
    events: [],
    seenKeys: new Set<string>(),
    rawLog: "",
    connectionState: "IDLE",
    streamError: null,
    retryAttempt: 0,
    reconnectTick: 0,
  };
}

function streamReducer(state: StreamState, action: StreamAction): StreamState {
  switch (action.type) {
    case "RESET":
      return {
        ...createInitialState(),
        connectionState: "CONNECTING",
        reconnectTick: state.reconnectTick,
      };
    case "CONNECTING":
      if (state.connectionState === "CONNECTING" && state.streamError === null) {
        return state;
      }
      return {
        ...state,
        connectionState: "CONNECTING",
        streamError: null,
      };
    case "CONNECTED":
      return {
        ...state,
        connectionState:
          state.events.length > 0 ? "RECEIVING_EVENTS" : "CONNECTED",
        streamError: null,
        retryAttempt: 0,
      };
    case "EVENT": {
      if (state.seenKeys.has(action.dedupKey)) {
        return state;
      }
      const nextSeen = new Set(state.seenKeys);
      nextSeen.add(action.dedupKey);
      return {
        ...state,
        events: [...state.events, action.parsed],
        seenKeys: nextSeen,
        rawLog: state.rawLog ? `${state.rawLog}\n${action.rawLine}` : action.rawLine,
        connectionState: "RECEIVING_EVENTS",
        streamError: null,
        retryAttempt: 0,
      };
    }
    case "RECONNECTING":
      return {
        ...state,
        connectionState: "RECONNECTING",
        streamError: action.error,
        retryAttempt: action.retryAttempt,
      };
    case "DISCONNECTED":
      return {
        ...state,
        connectionState: "DISCONNECTED",
        streamError: action.error,
      };
    case "CLOSED":
      if (state.connectionState === "CLOSED") return state;
      return {
        ...state,
        connectionState: "CLOSED",
        streamError: null,
      };
    case "MANUAL_RECONNECT":
      return {
        ...state,
        connectionState: "CONNECTING",
        streamError: null,
        retryAttempt: 0,
        reconnectTick: state.reconnectTick + 1,
      };
  }
}

export interface UseReviewStreamOptions {
  onEvent?: (ev: ParsedSseEvent) => void;
  onTerminalEvent?: () => void;
  onStreamClosed?: () => void;
}

export function useReviewStream(jobId: string, options: UseReviewStreamOptions = {}) {
  const [state, dispatch] = useReducer(streamReducer, undefined, createInitialState);

  const onEventRef = useRef(options.onEvent);
  const onTerminalRef = useRef(options.onTerminalEvent);
  const onClosedRef = useRef(options.onStreamClosed);

  useEffect(() => {
    onEventRef.current = options.onEvent;
    onTerminalRef.current = options.onTerminalEvent;
    onClosedRef.current = options.onStreamClosed;
  }, [options.onEvent, options.onTerminalEvent, options.onStreamClosed]);

  const activeControllerRef = useRef<AbortController | null>(null);
  const retryTimerRef = useRef<number | undefined>(undefined);
  const stoppedRef = useRef(false);
  const terminalReachedRef = useRef(false);
  const lastEventIdRef = useRef<string | undefined>(undefined);

  const stopStream = useCallback((markClosed = true) => {
    terminalReachedRef.current = true;
    stoppedRef.current = true;
    if (retryTimerRef.current !== undefined) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = undefined;
    }
    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
      activeControllerRef.current = null;
    }
    if (markClosed) {
      dispatch({ type: "CLOSED" });
    }
  }, []);

  const reconnect = useCallback(() => {
    terminalReachedRef.current = false;
    stoppedRef.current = false;
    dispatch({ type: "MANUAL_RECONNECT" });
  }, []);

  useEffect(() => {
    if (!jobId) return;

    stoppedRef.current = false;
    terminalReachedRef.current = false;
    lastEventIdRef.current = undefined;
    dispatch({ type: "RESET" });

    let retryCount = 0;

    async function connect() {
      if (stoppedRef.current || terminalReachedRef.current) return;

      const controller = new AbortController();
      activeControllerRef.current = controller;
      const attemptFingerprints = new Map<string, number>();

      dispatch({ type: "CONNECTING" });

      try {
        await streamReview(
          jobId,
          (e: SseEvent) => {
            if (stoppedRef.current || controller.signal.aborted) return;

            retryCount = 0;
            if (e.id) {
              lastEventIdRef.current = e.id;
            }

            let dedupKey: string;
            if (e.id) {
              dedupKey = `id:${e.id}`;
            } else {
              const baseFp = `${e.event}|${e.data}`;
              const occ = attemptFingerprints.get(baseFp) ?? 0;
              attemptFingerprints.set(baseFp, occ + 1);
              dedupKey = `fp:${occ}:${baseFp}`;
            }

            const parsed = parseSseEvent(e, dedupKey);
            const rawLine = `[${e.event}]${e.id ? ` (id=${e.id})` : ""} ${e.data}`;

            dispatch({ type: "EVENT", parsed, dedupKey, rawLine });
            onEventRef.current?.(parsed);

            if (isOverallTerminalEvent(parsed) || isOverallFailureEvent(parsed)) {
              terminalReachedRef.current = true;
              stoppedRef.current = true;
              controller.abort();
              dispatch({ type: "CLOSED" });
              onTerminalRef.current?.();
            }
          },
          {
            lastEventId: lastEventIdRef.current,
            signal: controller.signal,
            onOpen: () => {
              if (!stoppedRef.current && !controller.signal.aborted) {
                retryCount = 0;
                dispatch({ type: "CONNECTED" });
              }
            },
          }
        );

        if (stoppedRef.current || controller.signal.aborted || terminalReachedRef.current) {
          return;
        }

        stoppedRef.current = true;
        dispatch({ type: "CLOSED" });
        onClosedRef.current?.();
      } catch (err) {
        if (stoppedRef.current || controller.signal.aborted || terminalReachedRef.current) {
          return;
        }

        const msg = getErrorMessage(err);

        if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
          stoppedRef.current = true;
          dispatch({ type: "DISCONNECTED", error: msg });
          return;
        }

        if (retryCount >= MAX_STREAM_RETRIES) {
          stoppedRef.current = true;
          dispatch({ type: "DISCONNECTED", error: msg });
          return;
        }

        const delayMs = RETRY_DELAYS_MS[retryCount] ?? 12000;
        retryCount += 1;
        dispatch({ type: "RECONNECTING", error: msg, retryAttempt: retryCount });

        retryTimerRef.current = window.setTimeout(() => {
          retryTimerRef.current = undefined;
          void connect();
        }, delayMs);
      }
    }

    void connect();

    return () => {
      stoppedRef.current = true;
      if (retryTimerRef.current !== undefined) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = undefined;
      }
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
        activeControllerRef.current = null;
      }
    };
  }, [jobId, state.reconnectTick]);

  return {
    events: state.events,
    rawLog: state.rawLog,
    connectionState: state.connectionState,
    streamError: state.streamError,
    retryAttempt: state.retryAttempt,
    maxRetries: MAX_STREAM_RETRIES,
    stopStream,
    reconnect,
  };
}
