import {
  API_ORIGIN,
  AUTH_NOTICE_KEY,
  RETURN_TO_KEY,
  SESSION_ACTIVE_KEY,
} from "../api/client";

const OAUTH_AUTHORIZATION_PATH = "/oauth2/authorization/google";
const VERIFY_EMAIL_KEY = "rt_verify_email";
const VERIFY_TIMING_KEY = "rt_verify_timing";

export { AUTH_NOTICE_KEY, RETURN_TO_KEY, SESSION_ACTIVE_KEY };

export interface VerifyTimingInfo {
  expiresInSeconds?: number;
  resendAfterSeconds?: number;
  issuedAt: number;
}

export function getGoogleOAuthInitiationUrl(): string {
  return `${API_ORIGIN}${OAUTH_AUTHORIZATION_PATH}`;
}

export function mapOAuthErrorCode(code: string): string {
  const normalized = code.trim().toLowerCase();
  switch (normalized) {
    case "access_denied":
    case "cancelled":
    case "canceled":
      return "Google sign-in was cancelled. You can try again anytime.";
    case "invalid_token":
    case "expired_token":
    case "session_expired":
      return "Your session expired. Please sign in again.";
    case "unauthorized":
    case "invalid_session":
    case "missing_session":
      return "Please sign in to continue.";
    case "server_error":
    case "temporarily_unavailable":
      return "Google sign-in is temporarily unavailable. Please try again shortly.";
    case "missing_token":
    case "oauth_failed":
    case "authentication_failed":
    case "malformed_callback":
    default:
      return "Google sign-in failed. Please try again.";
  }
}

export function parseOAuthErrorFromSearch(search: string): string | null {
  const searchParams = new URLSearchParams(search);
  const errorCode =
    searchParams.get("error") ?? searchParams.get("oauth_error");
  if (!errorCode) {
    return null;
  }
  return mapOAuthErrorCode(errorCode);
}

export interface ParsedOAuthFragment {
  token: string | null;
  errorMessage: string | null;
}

export function parseOAuthCallbackFragment(hash: string): ParsedOAuthFragment {
  if (!hash || hash === "#") {
    return { token: null, errorMessage: mapOAuthErrorCode("missing_token") };
  }

  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw.trim()) {
    return { token: null, errorMessage: mapOAuthErrorCode("missing_token") };
  }

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(raw);
  } catch {
    return { token: null, errorMessage: mapOAuthErrorCode("malformed_callback") };
  }

  const errorCode = params.get("error") ?? params.get("oauth_error");
  if (errorCode) {
    return { token: null, errorMessage: mapOAuthErrorCode(errorCode) };
  }

  const token = params.get("token")?.trim() ?? "";
  if (!token) {
    return { token: null, errorMessage: mapOAuthErrorCode("missing_token") };
  }

  if (/[\s\r\n]/.test(token)) {
    return { token: null, errorMessage: mapOAuthErrorCode("malformed_callback") };
  }

  return { token, errorMessage: null };
}

export function saveReturnToPath(path: string): void {
  if (
    path.startsWith("/") &&
    !path.startsWith("/login") &&
    !path.startsWith("/signup") &&
    !path.startsWith("/verify") &&
    !path.startsWith("/oauth2/callback")
  ) {
    sessionStorage.setItem(RETURN_TO_KEY, path);
  }
}

export function consumeReturnToPath(): string {
  const saved = sessionStorage.getItem(RETURN_TO_KEY);
  sessionStorage.removeItem(RETURN_TO_KEY);
  if (
    saved &&
    saved.startsWith("/") &&
    !saved.startsWith("/login") &&
    !saved.startsWith("/signup") &&
    !saved.startsWith("/verify") &&
    !saved.startsWith("/oauth2/callback")
  ) {
    return saved;
  }
  return "/papers";
}

export function saveAuthNotice(code: string): void {
  try {
    sessionStorage.setItem(AUTH_NOTICE_KEY, code);
  } catch {
    /* ignore */
  }
}

export function consumeAuthNotice(): string | null {
  const notice = sessionStorage.getItem(AUTH_NOTICE_KEY);
  if (notice) {
    sessionStorage.removeItem(AUTH_NOTICE_KEY);
    return mapOAuthErrorCode(notice);
  }
  const wasActive = sessionStorage.getItem(SESSION_ACTIVE_KEY);
  if (wasActive) {
    sessionStorage.removeItem(SESSION_ACTIVE_KEY);
    return "Your session expired. Please sign in again.";
  }
  return null;
}

export function saveVerifyState(
  email: string,
  timing?: { expiresInSeconds?: number; resendAfterSeconds?: number }
): void {
  const cleanEmail = email.trim().toLowerCase();
  try {
    if (cleanEmail) {
      sessionStorage.setItem(VERIFY_EMAIL_KEY, cleanEmail);
    }
    if (timing) {
      const payload: VerifyTimingInfo = {
        expiresInSeconds: timing.expiresInSeconds,
        resendAfterSeconds: timing.resendAfterSeconds,
        issuedAt: Date.now(),
      };
      sessionStorage.setItem(VERIFY_TIMING_KEY, JSON.stringify(payload));
    }
  } catch {
    /* ignore */
  }
}

export function readVerifyEmail(stateEmail?: unknown): string {
  if (typeof stateEmail === "string" && stateEmail.trim() !== "") {
    return stateEmail.trim().toLowerCase();
  }
  try {
    return sessionStorage.getItem(VERIFY_EMAIL_KEY)?.trim().toLowerCase() ?? "";
  } catch {
    return "";
  }
}

export function readVerifyTiming(stateTiming?: {
  expiresInSeconds?: number;
  resendAfterSeconds?: number;
}): VerifyTimingInfo | null {
  if (
    stateTiming &&
    (typeof stateTiming.expiresInSeconds === "number" ||
      typeof stateTiming.resendAfterSeconds === "number")
  ) {
    return {
      expiresInSeconds: stateTiming.expiresInSeconds,
      resendAfterSeconds: stateTiming.resendAfterSeconds,
      issuedAt: Date.now(),
    };
  }
  try {
    const raw = sessionStorage.getItem(VERIFY_TIMING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VerifyTimingInfo;
    if (typeof parsed?.issuedAt === "number") {
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function clearVerifyState(): void {
  try {
    sessionStorage.removeItem(VERIFY_EMAIL_KEY);
    sessionStorage.removeItem(VERIFY_TIMING_KEY);
  } catch {
    /* ignore */
  }
}
