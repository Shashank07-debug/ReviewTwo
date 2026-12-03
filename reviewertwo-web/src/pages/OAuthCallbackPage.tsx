import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError, clearToken, me, setToken } from "../api";
import { BrandMark, IconAlert, IconArrowLeft } from "../components/Icons";
import {
  AUTH_NOTICE_KEY,
  consumeReturnToPath,
  parseOAuthCallbackFragment,
  SESSION_ACTIVE_KEY,
} from "../utils/oauthHelpers";
import { getErrorMessage } from "../utils/paperHelpers";

const COLD_START_HINT_MS = 3000;
const CALLBACK_TIMEOUT_MS = 30000;

export default function OAuthCallbackPage() {
  const navigate = useNavigate();

  // Parse the fragment exactly once across React StrictMode remounts
  const parsedRef = useRef<ReturnType<typeof parseOAuthCallbackFragment> | null>(
    null
  );
  if (parsedRef.current === null) {
    parsedRef.current = parseOAuthCallbackFragment(window.location.hash);
  }

  const [error, setError] = useState<string | null>(parsedRef.current.errorMessage);
  const [coldStartHint, setColdStartHint] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    // Always clear URL fragment before any async call
    if (window.location.hash) {
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${window.location.search}`
      );
    }

    const token = parsedRef.current?.token ?? null;
    if (!token) {
      clearToken();
      return;
    }

    let cancelled = false;
    setToken(token);
    sessionStorage.setItem(AUTH_NOTICE_KEY, "invalid_token");

    const coldStartTimer = window.setTimeout(() => {
      if (!cancelled) setColdStartHint(true);
    }, COLD_START_HINT_MS);

    const timeoutTimer = window.setTimeout(() => {
      if (cancelled) return;
      cancelled = true;
      clearToken();
      sessionStorage.removeItem(AUTH_NOTICE_KEY);
      setError(
        "The server took too long to respond while verifying your sign-in. Please try again."
      );
    }, CALLBACK_TIMEOUT_MS);

    me()
      .then(() => {
        if (cancelled) return;
        sessionStorage.removeItem(AUTH_NOTICE_KEY);
        sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
        navigate(consumeReturnToPath(), { replace: true });
      })
      .catch((err) => {
        if (cancelled) return;
        clearToken();
        sessionStorage.removeItem(AUTH_NOTICE_KEY);
        if (err instanceof ApiError && err.status === 401) {
          setError(
            "Your authentication token is invalid or expired. Please sign in again."
          );
          return;
        }
        setError(getErrorMessage(err));
      })
      .finally(() => {
        window.clearTimeout(coldStartTimer);
        window.clearTimeout(timeoutTimer);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(coldStartTimer);
      window.clearTimeout(timeoutTimer);
    };
  }, [navigate, retryCount]);

  const canRetry = Boolean(parsedRef.current?.token) && Boolean(error);

  return (
    <div className="oauth-callback-page">
      <div className="oauth-callback-card" role="main">
        <div className="auth-brand">
          <BrandMark size={24} />
          <span className="brand-wordmark">ReviewerTwo</span>
        </div>

        {!error ? (
          <div className="oauth-callback-body" role="status" aria-live="polite">
            <div className="oauth-callback-status">
              <span className="spinner-dot" aria-hidden="true" />
              <h1 className="oauth-callback-title">Completing Google sign-in</h1>
            </div>
            <p className="oauth-callback-desc">
              {coldStartHint
                ? "Waking up the server… This first request may take a few seconds."
                : "Verifying your session with ReviewerTwo…"}
            </p>
          </div>
        ) : (
          <div className="oauth-callback-body">
            <div className="oauth-callback-error" role="alert">
              <span className="icon-box">
                <IconAlert size={18} />
              </span>
              <div>
                <h1 className="oauth-callback-title">Sign-in could not be completed</h1>
                <p className="oauth-callback-desc">{error}</p>
              </div>
            </div>

            <div className="oauth-callback-actions">
              <Link to="/login" className="btn btn--primary">
                <IconArrowLeft size={15} />
                <span>Back to sign in</span>
              </Link>
              {canRetry && (
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    setError(null);
                    setColdStartHint(false);
                    setRetryCount((c) => c + 1);
                  }}
                >
                  Retry verification
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
