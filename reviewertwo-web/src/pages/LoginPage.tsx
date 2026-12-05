import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiError, login, normalizeEmail, requestOtp } from "../api/client";
import { GoogleAuthButton } from "../components/GoogleAuthButton";
import {
  BrandMark,
  IconAlertCircle,
  IconEye,
  IconEyeOff,
  IconMail,
} from "../components/Icons";
import {
  consumeAuthNotice,
  consumeReturnToPath,
  parseOAuthErrorFromSearch,
  saveVerifyState,
  SESSION_ACTIVE_KEY,
} from "../utils/oauthHelpers";
import { getErrorMessage } from "../utils/paperHelpers";
import { useToast } from "../utils/toastContext";

interface LoginLocationState {
  email?: string;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();

  const stateEmail =
    (location.state as LoginLocationState | null)?.email ?? "";

  const [email, setEmail] = useState(stateEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [requestingCode, setRequestingCode] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    const oauthErr = parseOAuthErrorFromSearch(window.location.search);
    if (oauthErr) return oauthErr;
    return consumeAuthNotice();
  });
  const [offerSignupEmail, setOfferSignupEmail] = useState<string | null>(null);
  const [highlightGoogle, setHighlightGoogle] = useState(false);

  function validateEmailField(): string | null {
    const normalized = normalizeEmail(email);
    if (!normalized) {
      return "Enter your email address.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      return "Enter a valid email address.";
    }
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOfferSignupEmail(null);
    setHighlightGoogle(false);

    const emailErr = validateEmailField();
    if (emailErr) {
      setError(emailErr);
      return;
    }
    if (!password) {
      setError("Enter your password, or choose Email me a code instead.");
      return;
    }

    const cleanEmail = normalizeEmail(email);
    setSubmitting(true);
    try {
      await login(cleanEmail, password);
      try {
        sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
      } catch {
        /* ignore */
      }
      navigate(consumeReturnToPath(), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "EMAIL_NOT_VERIFIED") {
          saveVerifyState(cleanEmail);
          pushToast("Please verify your email to finish signing in.", "info");
          navigate("/verify", {
            state: { email: cleanEmail, flow: "unverified" },
          });
          return;
        }
        if (err.code === "USER_NOT_FOUND") {
          setOfferSignupEmail(cleanEmail);
        }
        if (err.code === "USE_GOOGLE_LOGIN") {
          setHighlightGoogle(true);
        }
      }
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmailCodeLogin() {
    setError(null);
    setOfferSignupEmail(null);
    setHighlightGoogle(false);

    const emailErr = validateEmailField();
    if (emailErr) {
      setError(emailErr);
      return;
    }

    const cleanEmail = normalizeEmail(email);
    setRequestingCode(true);
    try {
      const res = await requestOtp(cleanEmail);
      saveVerifyState(cleanEmail, {
        expiresInSeconds: res?.expiresInSeconds,
        resendAfterSeconds: res?.resendAfterSeconds,
      });
      pushToast(`Sign-in code sent to ${cleanEmail}`, "success");
      navigate("/verify", {
        state: {
          email: cleanEmail,
          expiresInSeconds: res?.expiresInSeconds,
          resendAfterSeconds: res?.resendAfterSeconds,
          flow: "login",
        },
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === "USER_NOT_FOUND") {
        setOfferSignupEmail(cleanEmail);
      } else if (err instanceof ApiError && err.code === "USE_GOOGLE_LOGIN") {
        setHighlightGoogle(true);
      }
      setError(getErrorMessage(err));
    } finally {
      setRequestingCode(false);
    }
  }

  const busy = submitting || requestingCode;

  return (
    <div className="auth-split-shell">
      <div className="auth-brand-panel">
        <div className="auth-brand-panel__inner">
          <Link to="/" className="brand-link brand-link--light">
            <BrandMark size={26} />
            <span className="brand-wordmark">ReviewerTwo</span>
          </Link>

          <div className="auth-hero-copy">
            <span className="landing-eyebrow landing-eyebrow--light">
              Pre-Submission Workspace
            </span>
            <h1 className="auth-hero-copy__title">
              Peer review before the real reviewers see it.
            </h1>
            <p className="auth-hero-copy__subtitle">
              Sign in to access your manuscripts, three-perspective evaluations, passage
              citations, and Semantic Scholar comparisons.
            </p>
          </div>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-form-container">
          <div className="auth-mobile-brand">
            <Link to="/" className="brand-link">
              <BrandMark size={24} />
              <span className="brand-wordmark">ReviewerTwo</span>
            </Link>
          </div>

          <div className="auth-card">
            <header className="auth-card__header">
              <h2 className="auth-card__title">Sign in</h2>
              <p className="auth-card__subtitle">
                Enter your workspace credentials or request a one-time email code.
              </p>
            </header>

            <div className={highlightGoogle ? "google-focus-ring" : undefined}>
              <GoogleAuthButton disabled={busy} onError={setError} />
            </div>

            <div className="auth-divider" aria-hidden="true">
              <span>or</span>
            </div>

            <form className="stack-md" onSubmit={handleSubmit} noValidate>
              <div className="form-field">
                <label className="form-label" htmlFor="login-email">
                  Email address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  className="input"
                  autoComplete="email"
                  placeholder="researcher@university.edu"
                  value={email}
                  disabled={busy}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="login-password">
                  Password
                </label>
                <div className="password-input-wrap">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    className="input input--with-toggle"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    disabled={busy}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="inline-alert inline-alert--error" role="alert">
                  <IconAlertCircle size={16} />
                  <div className="inline-alert__content">
                    <span>{error}</span>
                    {offerSignupEmail && (
                      <div className="inline-alert__actions">
                        <Link
                          to="/signup"
                          state={{ email: offerSignupEmail }}
                          className="btn btn--secondary btn--sm"
                        >
                          Create account with {offerSignupEmail}
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="btn btn--primary btn--full"
                disabled={busy}
              >
                {submitting ? "Signing in..." : "Sign in"}
              </button>

              <button
                type="button"
                className="btn btn--secondary btn--full"
                disabled={busy}
                onClick={() => void handleEmailCodeLogin()}
              >
                <IconMail size={16} />
                <span>
                  {requestingCode ? "Sending code..." : "Email me a code instead"}
                </span>
              </button>
            </form>

            <div className="auth-card__footer">
              <span>New to ReviewerTwo?</span>{" "}
              <Link to="/signup" className="auth-inline-link">
                Create an account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
