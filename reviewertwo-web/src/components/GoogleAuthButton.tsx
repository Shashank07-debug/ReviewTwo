import { useState } from "react";
import { getGoogleOAuthInitiationUrl } from "../utils/oauthHelpers";
import { GoogleLogo } from "./Icons";

interface GoogleAuthButtonProps {
  disabled?: boolean;
  onError?: (message: string) => void;
}

export function GoogleAuthButton({
  disabled = false,
  onError,
}: GoogleAuthButtonProps) {
  const [redirecting, setRedirecting] = useState(false);

  function handleClick() {
    if (disabled || redirecting) return;
    setRedirecting(true);
    try {
      const targetUrl = getGoogleOAuthInitiationUrl();
      window.location.assign(targetUrl);
    } catch {
      setRedirecting(false);
      onError?.("Unable to initiate Google authentication.");
    }
  }

  return (
    <button
      type="button"
      className="btn btn--google btn--full"
      onClick={handleClick}
      disabled={disabled || redirecting}
    >
      <GoogleLogo size={18} />
      <span>{redirecting ? "Redirecting to Google..." : "Continue with Google"}</span>
    </button>
  );
}
