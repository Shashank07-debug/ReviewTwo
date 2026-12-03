import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { clearToken, getToken, me } from "./api";
import { AppHeader, type BreadcrumbItem } from "./components/AppHeader";
import { AppSidebar } from "./components/AppSidebar";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LoadingState } from "./components/LoadingState";
import { NewReviewDialog } from "./components/NewReviewDialog";
import { ToastProvider } from "./components/Toast";
import { UploadDialog } from "./components/UploadDialog";
import { saveReturnToPath, SESSION_ACTIVE_KEY } from "./utils/oauthHelpers";
import { getErrorMessage, pickString } from "./utils/paperHelpers";
import type { ActiveReviewSummary, ShellContextValue } from "./utils/shellContext";
import { useToast } from "./utils/toastContext";

const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignupPage = lazy(() => import("./pages/SignupPage"));
const OAuthCallbackPage = lazy(() => import("./pages/OAuthCallbackPage"));
const PapersPage = lazy(() => import("./pages/PapersPage"));
const PaperDetailPage = lazy(() => import("./pages/PaperDetailPage"));
const ReviewPage = lazy(() => import("./pages/ReviewPage"));

const LAST_JOB_KEY = "rt_last_job_id";

function RouteFallback() {
  return (
    <div className="route-loading-wrap">
      <LoadingState label="Loading view..." />
    </div>
  );
}

function RedirectToLogin({ returnPath }: { returnPath: string }) {
  useEffect(() => {
    saveReturnToPath(returnPath);
  }, [returnPath]);

  return <Navigate to="/login" replace />;
}

function ProtectedLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const { pushToast } = useToast();
  const token = getToken();

  const [user, setUser] = useState<unknown>(null);
  const [userLoading, setUserLoading] = useState(Boolean(token));
  const [userError, setUserError] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [newReviewOpen, setNewReviewOpen] = useState(false);
  const [papersRefreshTick, setPapersRefreshTick] = useState(0);
  const [lastJobId, setLastJobIdState] = useState<string | null>(() =>
    sessionStorage.getItem(LAST_JOB_KEY)
  );
  const [activeReviewSummary, setActiveReviewSummaryState] =
    useState<ActiveReviewSummary | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");

    me()
      .then((data: unknown) => {
        if (!cancelled) {
          setUserError(null);
          setUser(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setUserError(getErrorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setUserLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const triggerPapersRefresh = useCallback(() => {
    setPapersRefreshTick((t) => t + 1);
  }, []);

  const setLastJobId = useCallback((jobId: string) => {
    sessionStorage.setItem(LAST_JOB_KEY, jobId);
    setLastJobIdState(jobId);
  }, []);

  const setActiveReviewSummary = useCallback(
    (next: ActiveReviewSummary | null) => {
      setActiveReviewSummaryState((prev) => {
        if (
          prev?.jobId === next?.jobId &&
          prev?.status === next?.status &&
          prev?.label === next?.label
        ) {
          return prev;
        }
        return next;
      });
    },
    []
  );

  if (!token) {
    return (
      <RedirectToLogin
        returnPath={`${location.pathname}${location.search}${location.hash}`}
      />
    );
  }

  function handleLogout() {
    sessionStorage.removeItem(SESSION_ACTIVE_KEY);
    sessionStorage.removeItem(LAST_JOB_KEY);
    clearToken();
    setActiveReviewSummaryState(null);
    navigate("/login", { replace: true });
  }

  const userName =
    pickString(user, ["name", "fullName", "username", "email"]) ?? "";
  const userEmail = pickString(user, ["email"]);

  let pageTitle = "Papers";
  let breadcrumbs: BreadcrumbItem[] = [{ label: "Papers" }];

  if (location.pathname.startsWith("/papers/") && params.paperId) {
    pageTitle = "Manuscript Workspace";
    breadcrumbs = [
      { label: "Papers", to: "/papers" },
      { label: params.paperId },
    ];
  } else if (location.pathname.startsWith("/reviews/") && params.jobId) {
    pageTitle = "Peer Review";
    breadcrumbs = [
      { label: "Papers", to: "/papers" },
      { label: `Review ${params.jobId}` },
    ];
  } else if (location.hash === "#library") {
    pageTitle = "All Papers";
    breadcrumbs = [{ label: "Workspace", to: "/papers" }, { label: "All Papers" }];
  }

  const outletContext: ShellContextValue = {
    papersRefreshTick,
    triggerPapersRefresh,
    openUploadDialog: () => setUploadOpen(true),
    openNewReviewDialog: () => setNewReviewOpen(true),
    setLastJobId,
    setActiveReviewSummary,
  };

  return (
    <div className="app-shell">
      <AppSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        userName={userName}
        userEmail={userEmail}
        userLoading={userLoading}
        userError={userError}
        lastJobId={lastJobId}
        activeReviewSummary={activeReviewSummary}
        onOpenUpload={() => setUploadOpen(true)}
        onOpenNewReview={() => setNewReviewOpen(true)}
        onLogout={handleLogout}
      />

      <div className="app-main">
        <AppHeader
          title={pageTitle}
          breadcrumbs={breadcrumbs}
          userName={userName}
          userLoading={userLoading}
          onOpenSidebar={() => setSidebarOpen(true)}
        />
        <main className="app-content">
          <Suspense fallback={<RouteFallback />}>
            <Outlet context={outletContext} />
          </Suspense>
        </main>
      </div>

      <UploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={() => {
          pushToast("Paper uploaded", "success");
          triggerPapersRefresh();
          if (location.pathname !== "/papers") {
            navigate("/papers");
          }
        }}
      />

      <NewReviewDialog
        open={newReviewOpen}
        onClose={() => setNewReviewOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/oauth2/callback" element={<OAuthCallbackPage />} />
              <Route element={<ProtectedLayout />}>
                <Route path="/papers" element={<PapersPage />} />
                <Route path="/papers/:paperId" element={<PaperDetailPage />} />
                <Route path="/reviews/:jobId" element={<ReviewPage />} />
                <Route path="/" element={<Navigate to="/papers" replace />} />
                <Route path="*" element={<Navigate to="/papers" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </ErrorBoundary>
  );
}
