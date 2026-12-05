import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { clearToken, getToken, me } from "./api/client";
import { AppHeader, type BreadcrumbItem } from "./components/AppHeader";
import { AppSidebar } from "./components/AppSidebar";
import { BottomNav } from "./components/BottomNav";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LoadingState } from "./components/LoadingState";
import { NewReviewDialog } from "./components/NewReviewDialog";
import { PasteTextDialog } from "./components/PasteTextDialog";
import { ToastProvider } from "./components/Toast";
import { UploadDialog } from "./components/UploadDialog";
import {
  saveReturnToPath,
  SESSION_ACTIVE_KEY,
} from "./utils/oauthHelpers";
import { getErrorMessage, pickString } from "./utils/paperHelpers";
import {
  ShellContext,
  type ActiveReviewSummary,
} from "./utils/shellContext";
import { useToast } from "./utils/toastContext";

const HomePage = lazy(() => import("./pages/HomePage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignupPage = lazy(() => import("./pages/SignupPage"));
const VerifyOtpPage = lazy(() => import("./pages/VerifyOtpPage"));
const OAuthCallbackPage = lazy(() => import("./pages/OAuthCallbackPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));
const PapersPage = lazy(() => import("./pages/PapersPage"));
const PaperDetailPage = lazy(() => import("./pages/PaperDetailPage"));
const ReviewPage = lazy(() => import("./pages/ReviewPage"));

function AuthRedirectGuard({ children }: { children: ReactNode }) {
  const token = getToken();
  if (!token) {
    return <>{children}</>;
  }
  return <Navigate to="/papers" replace />;
}

function getHeaderMetadata(pathname: string): {
  title: string;
  breadcrumbs: BreadcrumbItem[];
} {
  if (pathname === "/papers") {
    return {
      title: "Papers",
      breadcrumbs: [{ label: "Workspace" }, { label: "Papers" }],
    };
  }
  if (pathname.startsWith("/papers/")) {
    return {
      title: "Manuscript Detail",
      breadcrumbs: [
        { label: "Papers", to: "/papers" },
        { label: "Manuscript Detail" },
      ],
    };
  }
  if (pathname.startsWith("/reviews/")) {
    return {
      title: "Review Report",
      breadcrumbs: [
        { label: "Papers", to: "/papers" },
        { label: "Review Report" },
      ],
    };
  }
  return {
    title: "ReviewerTwo",
    breadcrumbs: [{ label: "Workspace" }],
  };
}

function RouteFallback() {
  return (
    <div className="route-fallback">
      <LoadingState label="Loading view..." />
    </div>
  );
}

function ProtectedLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();

  const token = getToken();
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userLoading, setUserLoading] = useState(true);
  const [userError, setUserError] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [newReviewOpen, setNewReviewOpen] = useState(false);
  const [pasteTarget, setPasteTarget] = useState<{
    paperId: string;
    paperTitle: string;
  } | null>(null);
  const [lastJobId, setLastJobId] = useState<string | null>(null);
  const [activeReviewSummary, setActiveReviewSummary] =
    useState<ActiveReviewSummary | null>(null);

  const papersReloadRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!token) {
      saveReturnToPath(`${location.pathname}${location.search}${location.hash}`);
      return;
    }
    let cancelled = false;
    sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
    setUserLoading(true);
    setUserError(null);
    me()
      .then((data: unknown) => {
        if (cancelled) return;
        const name = pickString(data, ["name", "fullName", "username", "email"]) ?? "";
        const email = pickString(data, ["email"]);
        setUserName(name || email || "Account");
        setUserEmail(email);
      })
      .catch((err) => {
        if (cancelled) return;
        setUserError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setUserLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, location.pathname, location.search, location.hash]);

  const registerPapersReload = useCallback((fn: () => void) => {
    papersReloadRef.current = fn;
  }, []);

  const notifyPapersChanged = useCallback(() => {
    papersReloadRef.current?.();
  }, []);

  const handleLogout = useCallback(() => {
    clearToken();
    sessionStorage.removeItem(SESSION_ACTIVE_KEY);
    navigate("/login", { replace: true });
  }, [navigate]);

  const headerMeta = useMemo(
    () => getHeaderMetadata(location.pathname),
    [location.pathname]
  );

  const shellValue = useMemo(
    () => ({
      lastJobId,
      setLastJobId,
      activeReviewSummary,
      setActiveReviewSummary,
      registerPapersReload,
      notifyPapersChanged,
    }),
    [lastJobId, activeReviewSummary, registerPapersReload, notifyPapersChanged]
  );

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return (
    <ShellContext.Provider value={shellValue}>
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

        <div className="app-shell__content">
          <AppHeader
            title={headerMeta.title}
            breadcrumbs={headerMeta.breadcrumbs}
            userName={userName}
            userEmail={userEmail}
            userLoading={userLoading}
            onOpenSidebar={() => setSidebarOpen(true)}
            onLogout={handleLogout}
          />

          <main className="app-main">
            <Suspense fallback={<RouteFallback />}>
              <Outlet />
            </Suspense>
          </main>
        </div>

        <BottomNav
          onOpenUpload={() => setUploadOpen(true)}
          onOpenNewReview={() => setNewReviewOpen(true)}
        />

        <UploadDialog
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          onSuccess={() => {
            pushToast("Manuscript uploaded", "success");
            notifyPapersChanged();
            if (location.pathname !== "/papers") {
              navigate("/papers");
            }
          }}
          onRequestPasteText={(paperId, paperTitle) => {
            notifyPapersChanged();
            setPasteTarget({ paperId, paperTitle });
          }}
        />

        <PasteTextDialog
          open={Boolean(pasteTarget)}
          paperId={pasteTarget?.paperId ?? ""}
          paperTitle={pasteTarget?.paperTitle ?? ""}
          onClose={() => setPasteTarget(null)}
          onSuccess={() => {
            pushToast("Manuscript text saved and parsed", "success");
            notifyPapersChanged();
          }}
        />

        <NewReviewDialog
          open={newReviewOpen}
          onClose={() => setNewReviewOpen(false)}
        />
      </div>
    </ShellContext.Provider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route
                path="/login"
                element={
                  <AuthRedirectGuard>
                    <LoginPage />
                  </AuthRedirectGuard>
                }
              />
              <Route
                path="/signup"
                element={
                  <AuthRedirectGuard>
                    <SignupPage />
                  </AuthRedirectGuard>
                }
              />
              <Route path="/verify" element={<VerifyOtpPage />} />
              <Route path="/oauth2/callback" element={<OAuthCallbackPage />} />

              <Route element={<ProtectedLayout />}>
                <Route path="/papers" element={<PapersPage />} />
                <Route path="/papers/:paperId" element={<PaperDetailPage />} />
                <Route path="/reviews/:jobId" element={<ReviewPage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </ErrorBoundary>
  );
}
