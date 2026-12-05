import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useDevMode } from "../utils/devMode";
import type { ActiveReviewSummary } from "../utils/shellContext";
import {
  BrandMark,
  IconActivity,
  IconBookOpen,
  IconDashboard,
  IconFileText,
  IconHome,
  IconLogOut,
  IconPlay,
  IconUpload,
  IconX,
} from "./Icons";

interface AppSidebarProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  userEmail: string | null;
  userLoading: boolean;
  userError: string | null;
  lastJobId: string | null;
  activeReviewSummary: ActiveReviewSummary | null;
  onOpenUpload: () => void;
  onOpenNewReview: () => void;
  onLogout: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RT";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppSidebar({
  open,
  onClose,
  userName,
  userEmail,
  userLoading,
  userError,
  lastJobId,
  activeReviewSummary,
  onOpenUpload,
  onOpenNewReview,
  onLogout,
}: AppSidebarProps) {
  const location = useLocation();
  const [devMode, setDevMode] = useDevMode();

  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const isPapersRoot = location.pathname === "/papers" && location.hash !== "#library";
  const isPapersLibrary = location.pathname === "/papers" && location.hash === "#library";
  const isPaperDetail = location.pathname.startsWith("/papers/");
  const isReviewTimeline =
    location.pathname.startsWith("/reviews/") && location.hash !== "#related";
  const isReviewRelated =
    location.pathname.startsWith("/reviews/") && location.hash === "#related";

  return (
    <>
      {open && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`app-sidebar${open ? " app-sidebar--open" : ""}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-brand">
          <Link to="/papers" className="brand-link" onClick={onClose}>
            <BrandMark size={22} />
            <span className="brand-wordmark">ReviewerTwo</span>
          </Link>
          <button
            type="button"
            className="icon-btn sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <IconX size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section">
            <div className="sidebar-section__label">Workspace</div>
            <Link to="/" className="sidebar-item" onClick={onClose}>
              <span className="icon-box">
                <IconHome size={16} />
              </span>
              <span>Home</span>
            </Link>
            <Link
              to="/papers"
              className={`sidebar-item${isPapersRoot ? " sidebar-item--active" : ""}`}
              onClick={onClose}
            >
              <span className="icon-box">
                <IconDashboard size={16} />
              </span>
              <span>Papers</span>
            </Link>
            <Link
              to="/papers#library"
              className={`sidebar-item${isPapersLibrary ? " sidebar-item--active" : ""}`}
              onClick={onClose}
            >
              <span className="icon-box">
                <IconFileText size={16} />
              </span>
              <span>Library</span>
            </Link>
            <button
              type="button"
              className="sidebar-item sidebar-item--btn"
              onClick={() => {
                onClose();
                onOpenUpload();
              }}
            >
              <span className="icon-box">
                <IconUpload size={16} />
              </span>
              <span>Upload Paper</span>
            </button>
            <button
              type="button"
              className="sidebar-item sidebar-item--btn"
              onClick={() => {
                onClose();
                onOpenNewReview();
              }}
            >
              <span className="icon-box">
                <IconPlay size={16} />
              </span>
              <span>New Review</span>
            </button>
          </div>

          {(isPaperDetail || lastJobId) && (
            <div className="sidebar-section">
              <div className="sidebar-section__label">Current session</div>
              {isPaperDetail && (
                <Link
                  to={location.pathname}
                  className="sidebar-item sidebar-item--active"
                  onClick={onClose}
                >
                  <span className="icon-box">
                    <IconFileText size={16} />
                  </span>
                  <span>Manuscript</span>
                </Link>
              )}
              {lastJobId && (
                <>
                  <Link
                    to={`/reviews/${encodeURIComponent(lastJobId)}`}
                    className={`sidebar-item${isReviewTimeline ? " sidebar-item--active" : ""}`}
                    onClick={onClose}
                  >
                    <span className="icon-box">
                      <IconActivity size={16} />
                    </span>
                    <span className="sidebar-item__text">Active Review</span>
                    {activeReviewSummary &&
                      activeReviewSummary.jobId === lastJobId && (
                        <span
                          className={`sidebar-status-tag sidebar-status-tag--${activeReviewSummary.status.toLowerCase()}`}
                        >
                          {activeReviewSummary.label}
                        </span>
                      )}
                  </Link>
                  <Link
                    to={`/reviews/${encodeURIComponent(lastJobId)}#related`}
                    className={`sidebar-item${isReviewRelated ? " sidebar-item--active" : ""}`}
                    onClick={onClose}
                  >
                    <span className="icon-box">
                      <IconBookOpen size={16} />
                    </span>
                    <span>Related Research</span>
                  </Link>
                </>
              )}
            </div>
          )}
        </nav>

        <div className="sidebar-footer">
          <label className="sidebar-dev-toggle">
            <input
              type="checkbox"
              checked={devMode}
              onChange={(e) => setDevMode(e.target.checked)}
            />
            <span>Developer mode</span>
          </label>

          <div className="user-card">
            <div className="user-avatar" aria-hidden="true">
              {userLoading ? ".." : getInitials(userName || "Researcher")}
            </div>
            <div className="user-meta">
              <div className="user-name">
                {userLoading ? "Loading..." : userName || "Authenticated user"}
              </div>
              {userEmail && <div className="user-email">{userEmail}</div>}
              {userError && <div className="user-error">{userError}</div>}
            </div>
          </div>

          <button
            type="button"
            className="sidebar-item sidebar-item--btn sidebar-logout"
            onClick={onLogout}
          >
            <span className="icon-box">
              <IconLogOut size={16} />
            </span>
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
