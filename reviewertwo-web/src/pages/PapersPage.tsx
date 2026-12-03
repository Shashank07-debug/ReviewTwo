import { useCallback, useEffect, useMemo, useState } from "react";
import { deletePaper, listPapers } from "../api";
import { ConfirmationDialog } from "../components/ConfirmationDialog";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import {
  IconGrid,
  IconList,
  IconPlay,
  IconRefresh,
  IconSearch,
  IconUpload,
} from "../components/Icons";
import { JsonViewer } from "../components/JsonViewer";
import { LoadingState } from "../components/LoadingState";
import { PageContainer } from "../components/PageContainer";
import { PaperCard } from "../components/PaperCard";
import { PaperTable } from "../components/PaperTable";
import { PasteTextDialog } from "../components/PasteTextDialog";
import { StatCard } from "../components/StatCard";
import { useToast } from "../utils/toastContext";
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

type SortKey = "created_desc" | "created_asc" | "title_asc" | "id_asc";
type ViewMode = "table" | "cards";

export default function PapersPage() {
  const { pushToast } = useToast();
  const { papersRefreshTick, openUploadDialog, openNewReviewDialog } = useShellContext();

  const [rawResponse, setRawResponse] = useState<unknown>(null);
  const [papers, setPapers] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("created_desc");
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  // Paste text modal state
  const [pasteTarget, setPasteTarget] = useState<{ id: string; title: string } | null>(
    null
  );

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(
    null
  );
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchPapers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data: unknown = await listPapers();
      setRawResponse(data);
      setPapers(extractPapersList(data));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    listPapers()
      .then((data: unknown) => {
        if (cancelled) return;
        setError(null);
        setRawResponse(data);
        setPapers(extractPapersList(data));
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [papersRefreshTick]);

  const hasCreatedDates = useMemo(
    () => papers.some((p) => getPaperCreatedAt(p) !== null),
    [papers]
  );

  const stats = useMemo(() => {
    const total = papers.length;
    const withVersion = papers.filter((p) => getPaperVersionId(p) !== null).length;
    const withReviewInfo = papers.filter(
      (p) => getPaperStatus(p) !== null || getPaperReviewJobId(p) !== null
    ).length;
    return { total, withVersion, withReviewInfo };
  }, [papers]);

  const filteredPapers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = q
      ? papers.filter((p) => {
        const id = getPaperId(p).toLowerCase();
        const title = getPaperTitle(p).toLowerCase();
        const version = (getPaperVersionId(p) ?? "").toLowerCase();
        return id.includes(q) || title.includes(q) || version.includes(q);
      })
      : [...papers];

    matched.sort((a, b) => {
      if (sortBy === "title_asc") {
        return getPaperTitle(a).localeCompare(getPaperTitle(b));
      }
      if (sortBy === "id_asc") {
        return getPaperId(a).localeCompare(getPaperId(b));
      }
      const timeA = Date.parse(getPaperCreatedAt(a) ?? "") || 0;
      const timeB = Date.parse(getPaperCreatedAt(b) ?? "") || 0;
      return sortBy === "created_asc" ? timeA - timeB : timeB - timeA;
    });

    return matched;
  }, [papers, query, sortBy]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await deletePaper(deleteTarget.id);
      pushToast(`Deleted "${deleteTarget.title}"`, "success");
      setDeleteTarget(null);
      await fetchPapers();
    } catch (err) {
      setDeleteError(getErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <PageContainer>
      <section className="hero-banner">
        <div className="hero-banner__copy">
          <h1 className="page-heading">Research manuscripts</h1>
          <p className="page-subtitle">
            Manage uploaded PDFs, submit manuscript drafts, and launch live
            multi-perspective peer reviews.
          </p>
        </div>
        <div className="hero-banner__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={openUploadDialog}
          >
            <IconUpload size={15} />
            <span>Upload paper</span>
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={openNewReviewDialog}
            disabled={papers.length === 0}
          >
            <IconPlay size={14} />
            <span>New review</span>
          </button>
        </div>
      </section>

      <section className="stats-grid" aria-label="Library statistics">
        <StatCard
          label="Total papers"
          value={loading && papers.length === 0 ? "—" : stats.total}
          meta="Loaded from library"
        />
        <StatCard
          label="Parsed versions"
          value={loading && papers.length === 0 ? "—" : stats.withVersion}
          meta="Ready for section inspection"
        />
        <StatCard
          label="With review metadata"
          value={loading && papers.length === 0 ? "—" : stats.withReviewInfo}
          meta="Papers with status or job ID"
        />
      </section>

      <section id="library" className="surface-card">
        <div className="library-toolbar">
          <div className="library-toolbar__left">
            <h2 className="section-heading">Paper library</h2>
            {!loading && (
              <span className="mono-meta tabular-nums">
                {filteredPapers.length} of {papers.length}
              </span>
            )}
          </div>

          <div className="library-toolbar__controls">
            <div className="search-field">
              <span className="search-field__icon">
                <IconSearch size={15} />
              </span>
              <input
                type="search"
                className="input search-field__input"
                placeholder="Search title or ID"
                aria-label="Search papers"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <select
              className="select select--compact"
              aria-label="Sort papers"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
            >
              {hasCreatedDates && (
                <>
                  <option value="created_desc">Newest first</option>
                  <option value="created_asc">Oldest first</option>
                </>
              )}
              <option value="title_asc">Title A–Z</option>
              <option value="id_asc">Paper ID</option>
            </select>

            <div className="segmented" role="group" aria-label="View mode">
              <button
                type="button"
                className={`segmented__btn${viewMode === "table" ? " segmented__btn--active" : ""}`}
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
              >
                <IconList size={15} />
              </button>
              <button
                type="button"
                className={`segmented__btn${viewMode === "cards" ? " segmented__btn--active" : ""}`}
                onClick={() => setViewMode("cards")}
                aria-label="Card view"
                aria-pressed={viewMode === "cards"}
              >
                <IconGrid size={15} />
              </button>
            </div>

            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => void fetchPapers()}
              disabled={loading}
            >
              <IconRefresh size={14} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {loading && <LoadingState label="Loading..." />}
        {error && <ErrorState message={error} onRetry={() => void fetchPapers()} />}

        {!loading && !error && papers.length === 0 && (
          <EmptyState
            title="No papers uploaded yet"
            description="Upload a PDF manuscript to start inspecting sections and running simulated peer reviews."
            action={
              <button
                type="button"
                className="btn btn--primary"
                onClick={openUploadDialog}
              >
                <IconUpload size={15} />
                <span>Upload first paper</span>
              </button>
            }
          />
        )}

        {!loading && !error && papers.length > 0 && filteredPapers.length === 0 && (
          <EmptyState
            title="No matching manuscripts"
            description={`No papers match "${query}".`}
            action={
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setQuery("")}
              >
                Clear search
              </button>
            }
          />
        )}

        {!loading && !error && filteredPapers.length > 0 && (
          <>
            {viewMode === "table" ? (
              <PaperTable
                papers={filteredPapers}
                onPasteText={(id, title) => setPasteTarget({ id, title })}
                onDelete={(id, title) => {
                  setDeleteError(null);
                  setDeleteTarget({ id, title });
                }}
              />
            ) : (
              <div className="paper-cards-grid">
                {filteredPapers.map((paper, idx) => (
                  <PaperCard
                    key={getPaperId(paper) || String(idx)}
                    paper={paper}
                    onPasteText={(id, title) => setPasteTarget({ id, title })}
                    onDelete={(id, title) => {
                      setDeleteError(null);
                      setDeleteTarget({ id, title });
                    }}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {rawResponse !== null && (
          <div className="library-debug">
            <JsonViewer data={rawResponse} title="Raw listPapers() response" />
          </div>
        )}
      </section>

      <PasteTextDialog
        open={pasteTarget !== null}
        paperId={pasteTarget?.id ?? ""}
        paperTitle={pasteTarget?.title ?? ""}
        onClose={() => setPasteTarget(null)}
        onSuccess={() => {
          pushToast("Manuscript text saved", "success");
          void fetchPapers();
        }}
      />

      <ConfirmationDialog
        open={deleteTarget !== null}
        title="Delete manuscript"
        description={`Delete "${deleteTarget?.title ?? ""}" (${deleteTarget?.id ?? ""})? This action cannot be undone.`}
        confirmLabel="Delete paper"
        danger
        loading={deleteLoading}
        error={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => {
          if (!deleteLoading) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
      />
    </PageContainer>
  );
}
