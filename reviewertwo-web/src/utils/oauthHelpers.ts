const OAUTH_AUTHORIZATION_PATH = "/oauth2/authorization/google";
const DEFAULT_OAUTH_BASE_URL = "https://reviewertwo-api-44836213961.asia-south1.run.app";

export const RETURN_TO_KEY = "rt_return_to";
export const SESSION_ACTIVE_KEY = "rt_session_active";
export const AUTH_NOTICE_KEY = "rt_auth_notice";

export function getGoogleOAuthInitiationUrl(): string {
  const rawBase = import.meta.env.VITE_OAUTH_BASE_URL as string | undefined;
  const base =
    rawBase && rawBase.trim() !== "" ? rawBase.trim() : DEFAULT_OAUTH_BASE_URL;
  return `${base.replace(/\/+$/, "")}${OAUTH_AUTHORIZATION_PATH}`;
}

export function mapOAuthErrorCode(code: string): string {
  const normalized = code.trim().toLowerCase();
  switch (normalized) {
    case "access_denied":
    case "cancelled":
    case "canceled":
      return "Google sign-in was cancelled or access was denied.";
    case "invalid_token":
    case "expired_token":
    case "session_expired":
      return "Your session or authentication token is invalid or expired. Please sign in again.";
    case "unauthorized":
    case "invalid_session":
    case "missing_session":
      return "Authentication could not be verified. Please sign in again.";
    case "server_error":
    case "temporarily_unavailable":
      return "Authentication service is temporarily unavailable. Please try again shortly.";
    case "oauth_failed":
    case "authentication_failed":
      return "Google authentication failed. Please try again.";
    case "missing_token":
      return "No authentication token was returned from Google sign-in.";
    case "malformed_callback":
      return "The authentication callback response was malformed. Please sign in again.";
    default:
      return "Google authentication could not be completed. Please try again.";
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

  // Basic sanity check against malformed/control-character payloads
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
    !saved.startsWith("/oauth2/callback")
  ) {
    return saved;
  }
  return "/papers";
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
