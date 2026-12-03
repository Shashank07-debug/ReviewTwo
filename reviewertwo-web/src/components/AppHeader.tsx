import { Fragment } from "react";
import { Link } from "react-router-dom";
import { IconChevronRight, IconMenu } from "./Icons";

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface AppHeaderProps {
  title: string;
  breadcrumbs: BreadcrumbItem[];
  userName: string;
  userLoading: boolean;
  onOpenSidebar: () => void;
}

export function AppHeader({
  title,
  breadcrumbs,
  userName,
  userLoading,
  onOpenSidebar,
}: AppHeaderProps) {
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
        <div className="header-user-pill">
          <span className="header-user-dot" aria-hidden="true" />
          <span>{userLoading ? "Loading..." : userName || "Account"}</span>
        </div>
      </div>
    </header>
  );
}
