import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { signup } from "../api";
import { GoogleAuthButton } from "../components/GoogleAuthButton";
import { BrandMark, IconEye, IconEyeOff } from "../components/Icons";
import { StatusIndicator } from "../components/StatusIndicator";
import { parseOAuthErrorFromSearch } from "../utils/oauthHelpers";
import { getErrorMessage } from "../utils/paperHelpers";

export default function SignupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(() =>
    parseOAuthErrorFromSearch(location.search)
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    if (!name.trim()) {
      setError("Full name is required.");
      return;
    }
    if (password.length < 8 || password.length > 72) {
      setError("Password must be between 8 and 72 characters.");
      return;
    }
    setLoading(true);
    try {
      await signup(name.trim(), email.trim(), password);
      navigate("/login");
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
            Prepare manuscripts for rigorous peer review
          </h1>
          <p className="auth-subcopy">
            Create an account to manage paper versions, run live multi-reviewer
            evaluations, inspect passage references, and discover related work.
          </p>

          <div className="specimen-card" aria-hidden="true">
            <div className="specimen-card__head">
              <span className="mono-tag">WORKFLOW</span>
              <StatusIndicator label="End-to-end" tone="success" />
            </div>
            <div className="specimen-tracks">
              <div className="specimen-track">
                <span className="specimen-track__name">01. INGEST</span>
                <span className="specimen-track__note">
                  Upload a PDF manuscript or paste structured draft text
                </span>
              </div>
              <div className="specimen-track">
                <span className="specimen-track__name">02. STREAM</span>
                <span className="specimen-track__note">
                  Follow live reviewer progress over Server-Sent Events
                </span>
              </div>
              <div className="specimen-track">
                <span className="specimen-track__name">03. INSPECT</span>
                <span className="specimen-track__note">
                  Review findings linked directly to source passages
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
            <h2 className="auth-card__title">Create account</h2>
            <p className="auth-card__desc">
              Set up your researcher profile to begin submitting papers
            </p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="stack-md">
            <div className="field">
              <label className="field-label" htmlFor="signup-name">
                Full name
              </label>
              <input
                id="signup-name"
                className="input"
                type="text"
                autoComplete="name"
                placeholder="Dr. Ada Lovelace"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="signup-email">
                Email address
              </label>
              <input
                id="signup-email"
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
              <div className="row-between">
                <label className="field-label" htmlFor="signup-password">
                  Password
                </label>
                <span className="mono-meta tabular-nums">8–72 characters</span>
              </div>
              <div className="password-wrap">
                <input
                  id="signup-password"
                  className="input password-wrap__input"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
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

            {loading && <p className="status-text">Creating account...</p>}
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
              {loading ? "Creating account..." : "Create account"}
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
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
