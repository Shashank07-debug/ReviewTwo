import { Fragment, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDevMode } from "../utils/devMode";
import {
  IconChevronDown,
  IconChevronRight,
  IconHome,
  IconLogOut,
  IconMenu,
} from "./Icons";

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface AppHeaderProps {
  title: string;
  breadcrumbs: BreadcrumbItem[];
  userName: string;
  userEmail: string | null;
  userLoading: boolean;
  onOpenSidebar: () => void;
  onLogout: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RT";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppHeader({
  title,
  breadcrumbs,
  userName,
  userEmail,
  userLoading,
  onOpenSidebar,
  onLogout,
}: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [devMode, setDevMode] = useDevMode();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  const displayName = userLoading ? "Loading..." : userName || "Account";

  return (
    <header className="app-header">
      <div className="app-header__left">
        <button
          type="button"
          className="icon-btn header-menu-btn"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
        >
          <IconMenu size={18} />
        </button>

        <div className="header-titles">
          {breadcrumbs.length > 0 && (
            <nav className="breadcrumbs" aria-label="Breadcrumb">
              {breadcrumbs.map((crumb, idx) => (
                <Fragment key={`${crumb.label}-${idx}`}>
                  {idx > 0 && (
                    <span className="breadcrumb-sep" aria-hidden="true">
                      <IconChevronRight size={13} />
                    </span>
                  )}
                  {crumb.to ? (
                    <Link to={crumb.to} className="breadcrumb-link">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="breadcrumb-current">{crumb.label}</span>
                  )}
                </Fragment>
              ))}
            </nav>
          )}
          <div className="header-page-title">{title}</div>
        </div>
      </div>

      <div className="app-header__right">
        <div className="user-menu-wrap" ref={menuRef}>
          <button
            type="button"
            className="header-avatar-btn"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
          >
            <span className="header-avatar-circle" aria-hidden="true">
              {userLoading ? ".." : getInitials(userName || "User")}
            </span>
            <span className="header-avatar-name">{displayName}</span>
            <IconChevronDown size={14} className="header-avatar-chevron" />
          </button>

          {menuOpen && (
            <div className="user-menu-dropdown" role="menu">
              <div className="user-menu-dropdown__identity">
                <strong>{displayName}</strong>
                {userEmail && <span>{userEmail}</span>}
              </div>

              <div className="user-menu-dropdown__divider" />

              <Link
                to="/"
                role="menuitem"
                className="user-menu-dropdown__item"
                onClick={() => setMenuOpen(false)}
              >
                <IconHome size={15} />
                <span>Home page</span>
              </Link>

              <label className="user-menu-dropdown__toggle">
                <input
                  type="checkbox"
                  checked={devMode}
                  onChange={(e) => setDevMode(e.target.checked)}
                />
                <span>Developer mode</span>
              </label>

              <div className="user-menu-dropdown__divider" />

              <button
                type="button"
                role="menuitem"
                className="user-menu-dropdown__item user-menu-dropdown__item--danger"
                onClick={() => {
                  setMenuOpen(false);
                  onLogout();
                }}
              >
                <IconLogOut size={15} />
                <span>Log out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
