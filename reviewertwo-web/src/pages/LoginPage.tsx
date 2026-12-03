import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getToken, login } from "../api";
import { GoogleAuthButton } from "../components/GoogleAuthButton";
import { BrandMark, IconEye, IconEyeOff } from "../components/Icons";
import { StatusIndicator } from "../components/StatusIndicator";
import {
  consumeAuthNotice,
  consumeReturnToPath,
  parseOAuthErrorFromSearch,
  SESSION_ACTIVE_KEY,
} from "../utils/oauthHelpers";
import { getErrorMessage } from "../utils/paperHelpers";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    () => parseOAuthErrorFromSearch(location.search) ?? consumeAuthNotice()
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      if (!getToken()) {
        setError("Login succeeded, but no auth token was found in the response.");
        return;
      }
      sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
      navigate(consumeReturnToPath(), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-layout">
      <section className="auth-editorial" aria-label="About ReviewerTwo">
        <div className="auth-brand">
          <BrandMark size={24} />
          <span className="brand-wordmark">ReviewerTwo</span>
        </div>

        <div className="auth-editorial__body">
          <h1 className="auth-headline">
            Simulated peer review grounded in your manuscript
          </h1>
          <p className="auth-subcopy">
            Upload PDF manuscripts or submit draft text, stream multi-perspective
            reviewer progress in real time, and inspect passage-level critique
            before formal submission.
          </p>

          <div className="specimen-card" aria-hidden="true">
            <div className="specimen-card__head">
              <span className="mono-tag">REVIEW SPECIMEN</span>
              <StatusIndicator label="3 perspectives" tone="accent" />
            </div>
            <div className="specimen-tracks">
              <div className="specimen-track">
                <span className="specimen-track__name">NOVELTY</span>
                <span className="specimen-track__note">
                  Contribution framing and differentiation against prior work
                </span>
              </div>
              <div className="specimen-track">
                <span className="specimen-track__name">WRITING</span>
                <span className="specimen-track__note">
                  Section flow, clarity, and claim precision
                </span>
              </div>
              <div className="specimen-track">
                <span className="specimen-track__name">METHODS</span>
                <span className="specimen-track__note">
                  Experimental controls, baselines, and reproducibility
                </span>
              </div>
            </div>
          </div>
        </div>

        <p className="auth-footnote">
          Academic manuscript evaluation workspace
        </p>
      </section>

      <section className="auth-form-panel">
        <div className="auth-card">
          <div className="auth-card__header">
            <h2 className="auth-card__title">Sign in</h2>
            <p className="auth-card__desc">
              Enter your account credentials to open your research library
            </p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="stack-md">
            <div className="field">
              <label className="field-label" htmlFor="login-email">
                Email address
              </label>
              <input
                id="login-email"
                className="input"
                type="email"
                autoComplete="email"
                placeholder="researcher@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="login-password">
                Password
              </label>
              <div className="password-wrap">
                <input
                  id="login-password"
                  className="input password-wrap__input"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                </button>
              </div>
            </div>

            {loading && <p className="status-text">Signing in...</p>}
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="btn btn--primary btn--full"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="auth-divider" role="separator">
            <span>OR</span>
          </div>

          <GoogleAuthButton
            disabled={loading}
            onError={(msg) => setError(msg)}
          />

          <p className="auth-switch">
            New to ReviewerTwo? <Link to="/signup">Create an account</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
