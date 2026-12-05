import { Link } from "react-router-dom";
import { getToken } from "../api/client";
import { BrandMark, IconArrowLeft } from "../components/Icons";

export default function NotFoundPage() {
  const hasToken = Boolean(getToken());

  return (
    <div className="not-found-page">
      <div className="not-found-card">
        <Link to="/" className="brand-link">
          <BrandMark size={24} />
          <span className="brand-wordmark">ReviewerTwo</span>
        </Link>
        <p className="not-found-card__code">404</p>
        <h1 className="not-found-card__title">Page not found</h1>
        <p className="not-found-card__desc">
          The page you&rsquo;re looking for doesn&rsquo;t exist or may have moved.
        </p>
        <div className="not-found-card__actions">
          <Link to={hasToken ? "/papers" : "/"} className="btn btn--primary">
            <IconArrowLeft size={16} />
            <span>{hasToken ? "Back to Papers" : "Back to Home"}</span>
          </Link>
          {hasToken && (
            <Link to="/" className="btn btn--secondary">
              Go to Home
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
