import { Component, type ErrorInfo, type ReactNode } from "react";
import { clearToken } from "../api/client";
import { BrandMark, IconAlert, IconRefresh } from "./Icons";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "An unexpected application error occurred.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error.message, info.componentStack);
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: "" });
    window.location.assign("/papers");
  };

  handleResetSession = () => {
    clearToken();
    this.setState({ hasError: false, message: "" });
    window.location.assign("/login");
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="oauth-callback-page">
          <div className="oauth-callback-card" role="alert">
            <div className="auth-brand">
              <BrandMark size={24} />
              <span className="brand-wordmark">ReviewerTwo</span>
            </div>
            <div className="oauth-callback-body">
              <div className="oauth-callback-error">
                <span className="icon-box">
                  <IconAlert size={18} />
                </span>
                <div>
                  <h1 className="oauth-callback-title">Something went wrong</h1>
                  <p className="oauth-callback-desc">{this.state.message}</p>
                </div>
              </div>
              <div className="oauth-callback-actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={this.handleRecover}
                >
                  <IconRefresh size={15} />
                  <span>Reload workspace</span>
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={this.handleResetSession}
                >
                  Back to sign in
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
