import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError, clearToken, me, setToken } from "../api/client";
import { BrandMark, IconAlert, IconArrowLeft } from "../components/Icons";
import {
  AUTH_NOTICE_KEY,
  consumeReturnToPath,
  parseOAuthCallbackFragment,
  parseOAuthErrorFromSearch,
  saveAuthNotice,
  SESSION_ACTIVE_KEY,
} from "../utils/oauthHelpers";
import { getErrorMessage } from "../utils/paperHelpers";

const COLD_START_HINT_MS = 3000;
const CALLBACK_TIMEOUT_MS = 30000;

export default function OAuthCallbackPage() {
  const navigate = useNavigate();

  const [parsed] = useState(() => parseOAuthCallbackFragment(window.location.hash));
  const [searchError] = useState(() => parseOAuthErrorFromSearch(window.location.search));
  const [error, setError] = useState<string | null>(searchError ?? parsed.errorMessage);
  const [coldStartHint, setColdStartHint] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${window.location.search}`
      );
    }

    if (searchError || !parsed.token) {
      clearToken();
      saveAuthNotice("oauth_failed");
      navigate("/login", { replace: true });
      return;
    }

    const token = parsed.token;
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
          saveAuthNotice("invalid_token");
          navigate("/login", { replace: true });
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
  }, [parsed.token, searchError, navigate, retryCount]);

  return (
    <div className="oauth-callback-page">
      <div className="oauth-callback-card" role="main">
        <div className="auth-brand">
          <BrandMark size={24} />
          <span className="brand-wordmark">ReviewerTwo</span>
        </div>

        {error ? (
          <div className="stack-md">
            <div className="inline-alert inline-alert--error" role="alert">
              <IconAlert size={16} />
              <span>{error}</span>
            </div>
            <div className="oauth-callback-actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  setError(null);
                  setRetryCount((c) => c + 1);
                }}
              >
                Try again
              </button>
              <Link to="/login" className="btn btn--secondary">
                <IconArrowLeft size={15} />
                <span>Back to Sign in</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="oauth-verifying-state" aria-live="polite">
            <span className="spinner-lg" aria-hidden="true" />
            <h1 className="oauth-verifying-state__title">
              Completing Google sign-in...
            </h1>
            <p className="oauth-verifying-state__desc">
              Verifying your workspace session. You will be redirected automatically.
            </p>
            {coldStartHint && (
              <p className="oauth-verifying-state__hint">
                Waking up the review server — this can take a few seconds.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
