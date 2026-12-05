import { Link, useLocation } from "react-router-dom";
import { IconFileText, IconHome, IconPlay, IconUpload } from "./Icons";

interface BottomNavProps {
  onOpenUpload: () => void;
  onOpenNewReview: () => void;
}

export function BottomNav({ onOpenUpload, onOpenNewReview }: BottomNavProps) {
  const location = useLocation();
  const onPapers =
    location.pathname === "/papers" || location.pathname.startsWith("/papers/");

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <Link to="/" className="mobile-bottom-nav__item">
        <IconHome size={19} />
        <span>Home</span>
      </Link>

      <Link
        to="/papers"
        className={`mobile-bottom-nav__item${
          onPapers ? " mobile-bottom-nav__item--active" : ""
        }`}
        aria-current={onPapers ? "page" : undefined}
      >
        <IconFileText size={19} />
        <span>Papers</span>
      </Link>

      <button
        type="button"
        className="mobile-bottom-nav__item"
        onClick={onOpenUpload}
      >
        <IconUpload size={19} />
        <span>Upload</span>
      </button>

      <button
        type="button"
        className="mobile-bottom-nav__item"
        onClick={onOpenNewReview}
      >
        <IconPlay size={19} />
        <span>Review</span>
      </button>
    </nav>
  );
}
