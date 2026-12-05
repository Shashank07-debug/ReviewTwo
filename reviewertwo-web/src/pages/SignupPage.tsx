import { useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiError, normalizeEmail, signup } from "../api/client";
import { GoogleAuthButton } from "../components/GoogleAuthButton";
import {
  BrandMark,
  IconAlertCircle,
  IconEye,
  IconEyeOff,
} from "../components/Icons";
import {
  parseOAuthErrorFromSearch,
  saveVerifyState,
} from "../utils/oauthHelpers";
import { getErrorMessage } from "../utils/paperHelpers";
import { useToast } from "../utils/toastContext";

interface SignupLocationState {
  email?: string;
}

function getPasswordStrength(pw: string): {
  label: string;
  tone: "weak" | "fair" | "strong" | "idle";
} {
  if (!pw) return { label: "Use 8 to 72 characters.", tone: "idle" };
  if (pw.length < 8) {
    return {
      label: `Too short (${pw.length}/8 characters minimum).`,
      tone: "weak",
    };
  }
  if (pw.length > 72) {
    return {
      label: `Exceeds maximum length (${pw.length}/72 characters).`,
      tone: "weak",
    };
  }
  let variety = 0;
  if (/[a-z]/.test(pw)) variety += 1;
  if (/[A-Z]/.test(pw)) variety += 1;
  if (/\d/.test(pw)) variety += 1;
  if (/[^a-zA-Z\d]/.test(pw)) variety += 1;

  if (pw.length >= 12 && variety >= 3) {
    return { label: "Strong password.", tone: "strong" };
  }
  if (variety >= 2) {
    return { label: "Good password — adding a symbol or extra words makes it stronger.", tone: "fair" };
  }
  return { label: "Acceptable length — mix uppercase, numbers, or symbols to strengthen.", tone: "fair" };
}

export default function SignupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();

  const stateEmail =
    (location.state as SignupLocationState | null)?.email ?? "";

  const [name, setName] = useState("");
  const [email, setEmail] = useState(stateEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(() =>
    parseOAuthErrorFromSearch(window.location.search)
  );
  const [existingEmail, setExistingEmail] = useState<string | null>(null);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setExistingEmail(null);

    const cleanName = name.trim();
    const cleanEmail = normalizeEmail(email);

    if (!cleanName) {
      setError("Enter your name.");
      return;
    }
    if (cleanName.length > 100) {
      setError("Name must be 100 characters or fewer.");
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8 || password.length > 72) {
      setError("Password must be between 8 and 72 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await signup(cleanName, cleanEmail, password);
      saveVerifyState(cleanEmail, {
        expiresInSeconds: res?.expiresInSeconds,
        resendAfterSeconds: res?.resendAfterSeconds,
      });
      pushToast(`Verification code sent to ${cleanEmail}`, "success");
      navigate("/verify", {
        state: {
          email: cleanEmail,
          expiresInSeconds: res?.expiresInSeconds,
          resendAfterSeconds: res?.resendAfterSeconds,
          flow: "signup",
        },
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_TAKEN") {
        setExistingEmail(cleanEmail);
      }
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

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
              Researcher Account
            </span>
            <h1 className="auth-hero-copy__title">
              Catch methodological gaps before referee reports arrive.
            </h1>
            <p className="auth-hero-copy__subtitle">
              Create an account, verify your email with a quick 4-digit code, and run
              multi-agent evaluations on your draft manuscripts.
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
              <h2 className="auth-card__title">Create account</h2>
              <p className="auth-card__subtitle">
                Start reviewing manuscripts with structured evidence citations.
              </p>
            </header>

            <GoogleAuthButton disabled={submitting} onError={setError} />

            <div className="auth-divider" aria-hidden="true">
              <span>or</span>
            </div>

            <form className="stack-md" onSubmit={handleSubmit} noValidate>
              <div className="form-field">
                <label className="form-label" htmlFor="signup-name">
                  Full name
                </label>
                <input
                  id="signup-name"
                  name="name"
                  type="text"
                  className="input"
                  autoComplete="name"
                  maxLength={100}
                  placeholder="Dr. Ada Lovelace"
                  value={name}
                  disabled={submitting}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="signup-email">
                  Email address
                </label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  className="input"
                  autoComplete="email"
                  placeholder="researcher@university.edu"
                  value={email}
                  disabled={submitting}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="signup-password">
                  Password
                </label>
                <div className="password-input-wrap">
                  <input
                    id="signup-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    className="input input--with-toggle"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    placeholder="8–72 characters"
                    value={password}
                    disabled={submitting}
                    onChange={(e) => setPassword(e.target.value)}
                    required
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
                <p className={`form-hint form-hint--${strength.tone}`}>
                  {strength.label}
                </p>
              </div>

              {error && (
                <div className="inline-alert inline-alert--error" role="alert">
                  <IconAlertCircle size={16} />
                  <div className="inline-alert__content">
                    <span>{error}</span>
                    {existingEmail && (
                      <div className="inline-alert__actions">
                        <Link
                          to="/login"
                          state={{ email: existingEmail }}
                          className="btn btn--secondary btn--sm"
                        >
                          Sign in as {existingEmail}
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="btn btn--primary btn--full"
                disabled={submitting}
              >
                {submitting ? "Creating account..." : "Create account"}
              </button>
            </form>

            <div className="auth-card__footer">
              <span>Already have an account?</span>{" "}
              <Link to="/login" className="auth-inline-link">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
