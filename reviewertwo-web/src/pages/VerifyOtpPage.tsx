import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError, OTP_LENGTH, requestOtp, verifyOtp } from "../api/client";
import { BrandMark, IconAlertCircle, IconArrowRight } from "../components/Icons";
import { SESSION_ACTIVE_KEY } from "../utils/oauthHelpers";
import {
  clearVerifyState,
  consumeReturnToPath,
  readVerifyEmail,
  readVerifyTiming,
  saveVerifyState,
} from "../utils/oauthHelpers";
import { getErrorMessage } from "../utils/paperHelpers";
import { useToast } from "../utils/toastContext";

interface VerifyRouteState {
  email?: string;
  expiresInSeconds?: number;
  resendAfterSeconds?: number;
  flow?: "signup" | "login" | "unverified";
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const routeState = (location.state as VerifyRouteState | null) ?? null;
  const email = useMemo(() => readVerifyEmail(routeState?.email), [routeState?.email]);
  const initialTiming = useMemo(
    () =>
      readVerifyTiming({
        expiresInSeconds: routeState?.expiresInSeconds,
        resendAfterSeconds: routeState?.resendAfterSeconds,
      }),
    [routeState?.expiresInSeconds, routeState?.resendAfterSeconds]
  );

  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);

  const [expiresLeft, setExpiresLeft] = useState<number>(() => {
    const total = initialTiming?.expiresInSeconds ?? 600;
    const elapsed = initialTiming ? Math.floor((Date.now() - initialTiming.issuedAt) / 1000) : 0;
    return Math.max(0, total - elapsed);
  });

  const [resendLeft, setResendLeft] = useState<number>(() => {
    const total = initialTiming?.resendAfterSeconds ?? 30;
    const elapsed = initialTiming ? Math.floor((Date.now() - initialTiming.issuedAt) / 1000) : 0;
    return Math.max(0, total - elapsed);
  });

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const autoSubmittedCodeRef = useRef<string | null>(null);

  useEffect(() => {
    if (!email) return;
    const timer = window.setInterval(() => {
      setExpiresLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setResendLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [email]);

  useEffect(() => {
    if (email) {
      inputRefs.current[0]?.focus();
    }
  }, [email]);

  const triggerShakeAndReset = useCallback(() => {
    setShake(true);
    setDigits(Array(OTP_LENGTH).fill(""));
    autoSubmittedCodeRef.current = null;
    window.setTimeout(() => {
      setShake(false);
      inputRefs.current[0]?.focus();
    }, 420);
  }, []);

  const submitCode = useCallback(
    async (code: string) => {
      if (!email || submitting || code.length !== OTP_LENGTH) return;
      setSubmitting(true);
      setError(null);
      try {
        await verifyOtp(email, code);
        try {
          sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
        } catch {
          /* ignore */
        }
        clearVerifyState();
        pushToast("Email verified — welcome to ReviewerTwo", "success");
        const returnTo = consumeReturnToPath();
        navigate(returnTo, { replace: true });
      } catch (err) {
        if (err instanceof ApiError && err.code === "INVALID_OTP") {
          setError(err.message);
          triggerShakeAndReset();
        } else {
          setError(getErrorMessage(err));
          autoSubmittedCodeRef.current = null;
        }
      } finally {
        setSubmitting(false);
      }
    },
    [email, navigate, pushToast, submitting, triggerShakeAndReset]
  );

  // Auto-submit once all boxes contain digits
  useEffect(() => {
    const joined = digits.join("");
    if (
      joined.length === OTP_LENGTH &&
      /^\d+$/.test(joined) &&
      !submitting &&
      autoSubmittedCodeRef.current !== joined
    ) {
      autoSubmittedCodeRef.current = joined;
      void submitCode(joined);
    }
  }, [digits, submitCode, submitting]);

  if (!email) {
    return <Navigate to="/login" replace />;
  }

  function handleDigitChange(index: number, rawValue: string) {
    const onlyDigits = rawValue.replace(/\D/g, "");
    setError(null);

    if (!onlyDigits) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    // Handle multi-digit autocomplete or mobile SMS fill
    if (onlyDigits.length > 1) {
      const next = [...digits];
      for (let i = 0; i < OTP_LENGTH; i += 1) {
        if (onlyDigits[i]) {
          next[i] = onlyDigits[i];
        }
      }
      setDigits(next);
      const focusIdx = Math.min(OTP_LENGTH - 1, onlyDigits.length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = onlyDigits;
      return next;
    });

    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      if (digits[index]) {
        setDigits((prev) => {
          const next = [...prev];
          next[index] = "";
          return next;
        });
      } else if (index > 0) {
        setDigits((prev) => {
          const next = [...prev];
          next[index - 1] = "";
          return next;
        });
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    e.preventDefault();
    setError(null);
    const next = Array(OTP_LENGTH).fill("");
    for (let i = 0; i < OTP_LENGTH && i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setDigits(next);
    const focusIdx = Math.min(OTP_LENGTH - 1, pasted.length - 1);
    inputRefs.current[focusIdx]?.focus();
  }

  async function handleResend() {
    if (resending || resendLeft > 0) return;
    setResending(true);
    setError(null);
    try {
      const res = await requestOtp(email);
      const nextExp = res?.expiresInSeconds ?? 600;
      const nextResend = res?.resendAfterSeconds ?? 30;
      setExpiresLeft(nextExp);
      setResendLeft(nextResend);
      saveVerifyState(email, {
        expiresInSeconds: nextExp,
        resendAfterSeconds: nextResend,
      });
      setDigits(Array(OTP_LENGTH).fill(""));
      autoSubmittedCodeRef.current = null;
      inputRefs.current[0]?.focus();
      pushToast(`Verification code sent to ${email}`, "success");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setResending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const joined = digits.join("");
    if (joined.length !== OTP_LENGTH) {
      setError(`Enter all ${OTP_LENGTH} digits from your verification email.`);
      return;
    }
    void submitCode(joined);
  }

  function handleChangeEmail() {
    clearVerifyState();
    navigate(routeState?.flow === "signup" ? "/signup" : "/login");
  }

  const codeComplete = digits.every((d) => d.length === 1);

  return (
    <div className="auth-split-shell">
      <div className="auth-brand-panel">
        <div className="auth-brand-panel__inner">
          <Link to="/" className="brand-link brand-link--light">
            <BrandMark size={26} />
            <span className="brand-wordmark">ReviewerTwo</span>
          </Link>

          <div className="auth-hero-copy">
            <h1 className="auth-hero-copy__title">
              Verify your email to enter your research workspace.
            </h1>
            <p className="auth-hero-copy__subtitle">
              We sent a {OTP_LENGTH}-digit one-time code to keep your manuscripts and
              evaluations private.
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
              <h2 className="auth-card__title">Check your email</h2>
              <p className="auth-card__subtitle">
                Enter the {OTP_LENGTH}-digit code sent to{" "}
                <strong className="otp-email-highlight">{email}</strong>.
              </p>
            </header>

            <form className="stack-md" onSubmit={handleSubmit} noValidate>
              <div
                className={`otp-grid${shake ? " otp-grid--shake" : ""}`}
                role="group"
                aria-label="Verification code"
              >
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={index === 0 ? OTP_LENGTH : 1}
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                    className={`otp-box${error ? " otp-box--error" : ""}`}
                    value={digit}
                    disabled={submitting}
                    onChange={(e) => handleDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onPaste={handlePaste}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                ))}
              </div>

              <div className="otp-meta-row">
                <span className="otp-expiry">
                  {expiresLeft > 0
                    ? `Code expires in ${formatCountdown(expiresLeft)}`
                    : "Code expired — request a new one below."}
                </span>
                <button
                  type="button"
                  className="text-action-btn"
                  onClick={handleChangeEmail}
                >
                  Change email
                </button>
              </div>

              {error && (
                <div className="inline-alert inline-alert--error" role="alert">
                  <IconAlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                className="btn btn--primary btn--full"
                disabled={submitting || !codeComplete}
              >
                <span>{submitting ? "Verifying code..." : "Verify & continue"}</span>
                {!submitting && <IconArrowRight size={16} />}
              </button>

              <div className="otp-resend-row">
                <span className="muted-text">Didn&rsquo;t get the email?</span>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => void handleResend()}
                  disabled={resending || resendLeft > 0}
                >
                  {resending
                    ? "Sending..."
                    : resendLeft > 0
                      ? `Resend code in ${resendLeft}s`
                      : "Resend code"}
                </button>
              </div>
            </form>

            <div className="auth-card__footer">
              <Link to="/login" className="auth-inline-link">
                Back to sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
