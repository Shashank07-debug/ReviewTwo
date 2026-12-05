import { useCallback, useEffect, useMemo, useState } from "react";
import { deletePaper, listPapers } from "../api/client";
import { ConfirmationDialog } from "../components/ConfirmationDialog";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import {
  IconFileText,
  IconGrid,
  IconList,
  IconRefresh,
  IconSearch,
  IconUpload,
} from "../components/Icons";
import { JsonViewer } from "../components/JsonViewer";
import { PageContainer } from "../components/PageContainer";
import { PaperCard } from "../components/PaperCard";
import { PaperTable } from "../components/PaperTable";
import { PasteTextDialog } from "../components/PasteTextDialog";
import { StatCard } from "../components/StatCard";
import { UploadDialog } from "../components/UploadDialog";
import { useDevMode } from "../utils/devMode";
import {
  extractPapersList,
  getErrorMessage,
  getPaperCreatedAt,
  getPaperId,
  getPaperReviewJobId,
  getPaperStatus,
  getPaperTitle,
  getPaperVersionId,
} from "../utils/paperHelpers";
import { useShellContext } from "../utils/shellContext";
import { useToast } from "../utils/toastContext";

type ViewMode = "table" | "cards";
type SortOrder = "newest" | "oldest" | "title";

export default function PapersPage() {
  const { pushToast } = useToast();
  const { registerPapersReload } = useShellContext();
  const [devMode] = useDevMode();

  const [rawResponse, setRawResponse] = useState<unknown>(null);
  const [papers, setPapers] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  const [localUploadOpen, setLocalUploadOpen] = useState(false);
  const [pasteTarget, setPasteTarget] = useState<{
    paperId: string;
    paperTitle: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    paperId: string;
    paperTitle: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPapers = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);
    try {
      const data: unknown = await listPapers();
      setRawResponse(data);
      setPapers(extractPapersList(data));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadPapers(true);
  }, [loadPapers]);

  useEffect(() => {
    registerPapersReload(() => {
      void loadPapers(false);
    });
  }, [registerPapersReload, loadPapers]);

  const parsedCount = useMemo(
    () =>
      papers.filter((p) => {
        const status = (getPaperStatus(p) ?? "").toUpperCase();
        return Boolean(getPaperVersionId(p)) || status === "PARSED" || status === "COMPLETED";
      }).length,
    [papers]
  );

  const reviewedCount = useMemo(
    () =>
      papers.filter((p) => {
        const status = (getPaperStatus(p) ?? "").toUpperCase();
        return Boolean(getPaperReviewJobId(p)) || status === "COMPLETED" || status === "REVIEWED";
      }).length,
    [papers]
  );

  const filteredPapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = papers.filter((p) => {
      if (!q) return true;
      const title = getPaperTitle(p).toLowerCase();
      const id = getPaperId(p).toLowerCase();
      return title.includes(q) || id.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortOrder === "title") {
        return getPaperTitle(a).localeCompare(getPaperTitle(b));
      }
      const ta = Date.parse(getPaperCreatedAt(a) ?? "") || 0;
      const tb = Date.parse(getPaperCreatedAt(b) ?? "") || 0;
      return sortOrder === "newest" ? tb - ta : ta - tb;
    });
  }, [papers, searchQuery, sortOrder]);

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    const target = deleteTarget;
    const previous = papers;

    setDeleting(true);
    // Optimistically remove the deleted manuscript
    setPapers((prev) => prev.filter((item) => getPaperId(item) !== target.paperId));
    setDeleteTarget(null);

    try {
      await deletePaper(target.paperId);
      pushToast(`Deleted "${target.paperTitle}"`, "success");
      void loadPapers(false);
    } catch (err) {
      // Restore list on failure
      setPapers(previous);
      setError(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <PageContainer>
      <section className="hero-banner">
        <div className="hero-banner__copy">
          <h1 className="page-heading">Research manuscripts</h1>
          <p className="page-subtitle">
            Upload manuscripts, parse structured sections, and launch multi-perspective peer
            reviews.
          </p>
        </div>
        <div className="hero-banner__actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => void loadPapers(false)}
            disabled={loading || refreshing}
          >
            <IconRefresh size={15} />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setLocalUploadOpen(true)}
          >
            <IconUpload size={15} />
            <span>Upload manuscript</span>
          </button>
        </div>
      </section>

      <section className="stats-row" aria-label="Library overview metrics">
        <StatCard label="Manuscripts" value={papers.length} accent="accent" />
        <StatCard label="Parsed" value={parsedCount} accent="success" />
        <StatCard label="Reviewed" value={reviewedCount} />
      </section>

      <section id="library" className="surface-card library-card">
        <div className="library-toolbar">
          <div className="search-input-wrap">
            <IconSearch size={15} className="search-input-icon" />
            <input
              type="search"
              className="input input--search"
              placeholder="Search manuscripts by title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search papers"
            />
          </div>

          <div className="library-toolbar__right">
            <label className="sr-only" htmlFor="paper-sort-select">
              Sort manuscripts
            </label>
            <select
              id="paper-sort-select"
              className="select select--sm"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title A–Z</option>
            </select>

            <div className="segmented-control library-view-toggle" role="group" aria-label="View mode">
              <button
                type="button"
                className={`segmented-btn${viewMode === "table" ? " segmented-btn--active" : ""}`}
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                title="Table view"
              >
                <IconList size={15} />
                <span>Table</span>
              </button>
              <button
                type="button"
                className={`segmented-btn${viewMode === "cards" ? " segmented-btn--active" : ""}`}
                onClick={() => setViewMode("cards")}
                aria-pressed={viewMode === "cards"}
                title="Cards view"
              >
                <IconGrid size={15} />
                <span>Cards</span>
              </button>
            </div>
          </div>
        </div>

        {loading && (
          <div className="skeleton-stack" aria-busy="true" aria-label="Loading manuscripts">
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
          </div>
        )}

        {!loading && error && (
          <ErrorState message={error} onRetry={() => void loadPapers(true)} />
        )}

        {!loading && !error && papers.length === 0 && (
          <EmptyState
            icon={<IconFileText size={24} />}
            title="Upload your first paper"
            description="Drop in a manuscript PDF to extract sections and run Methods, Novelty, and Writing pre-review."
            action={
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setLocalUploadOpen(true)}
              >
                <IconUpload size={15} />
                <span>Upload manuscript</span>
              </button>
            }
          />
        )}

        {!loading && !error && papers.length > 0 && filteredPapers.length === 0 && (
          <EmptyState
            icon={<IconSearch size={22} />}
            title="No matching manuscripts"
            description={`No uploaded papers match "${searchQuery}".`}
            action={
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => setSearchQuery("")}
              >
                Clear search
              </button>
            }
          />
        )}

        {!loading && !error && filteredPapers.length > 0 && (
          <>
            <div className="library-desktop-view">
              {viewMode === "table" ? (
                <PaperTable
                  papers={filteredPapers}
                  onPasteText={(paperId, paperTitle) =>
                    setPasteTarget({ paperId, paperTitle })
                  }
                  onDelete={(paperId, paperTitle) =>
                    setDeleteTarget({ paperId, paperTitle })
                  }
                />
              ) : (
                <div className="papers-card-grid">
                  {filteredPapers.map((paper, idx) => (
                    <PaperCard
                      key={getPaperId(paper) || idx}
                      paper={paper}
                      onPasteText={(paperId, paperTitle) =>
                        setPasteTarget({ paperId, paperTitle })
                      }
                      onDelete={(paperId, paperTitle) =>
                        setDeleteTarget({ paperId, paperTitle })
                      }
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="library-mobile-view">
              <div className="papers-card-grid">
                {filteredPapers.map((paper, idx) => (
                  <PaperCard
                    key={getPaperId(paper) || idx}
                    paper={paper}
                    onPasteText={(paperId, paperTitle) =>
                      setPasteTarget({ paperId, paperTitle })
                    }
                    onDelete={(paperId, paperTitle) =>
                      setDeleteTarget({ paperId, paperTitle })
                    }
                  />
                ))}
              </div>
            </div>
          </>
        )}

        {devMode && rawResponse !== null && (
          <div className="library-debug">
            <JsonViewer data={rawResponse} title="Raw /papers JSON response" />
          </div>
        )}
      </section>

      <UploadDialog
        open={localUploadOpen}
        onClose={() => setLocalUploadOpen(false)}
        onSuccess={() => {
          pushToast("Manuscript uploaded", "success");
          void loadPapers(false);
        }}
        onRequestPasteText={(paperId, paperTitle) => {
          void loadPapers(false);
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
          void loadPapers(false);
        }}
      />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete manuscript?"
        description={`This permanently removes "${deleteTarget?.paperTitle ?? ""}" and its parsed versions.`}
        confirmLabel="Delete manuscript"
        danger
        loading={deleting}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </PageContainer>
  );
}
