import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ApiError,
  getPassage,
  getSections,
  listPapers,
  startReview,
} from "../api/client";
import { ConfirmationDialog } from "../components/ConfirmationDialog";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import {
  IconActivity,
  IconAlertCircle,
  IconArrowLeft,
  IconBookOpen,
  IconChevronDown,
  IconChevronRight,
  IconEdit,
  IconPlay,
  IconRefresh,
  IconTrash,
} from "../components/Icons";
import { JsonViewer } from "../components/JsonViewer";
import { PageContainer } from "../components/PageContainer";
import { PasteTextDialog } from "../components/PasteTextDialog";
import { StatusIndicator } from "../components/StatusIndicator";
import { useDevMode } from "../utils/devMode";
import {
  extractPapersList,
  extractSectionsList,
  formatDateLabel,
  getErrorMessage,
  getPaperCreatedAt,
  getPaperId,
  getPaperReviewJobId,
  getPaperStatus,
  getPaperTitle,
  getPaperVersionId,
  isRecord,
  pickString,
} from "../utils/paperHelpers";
import { deletePaper } from "../api/client";
import { useShellContext } from "../utils/shellContext";
import { useToast } from "../utils/toastContext";

interface SectionPassageState {
  loading: boolean;
  error: string | null;
  text: string | null;
  raw: unknown;
}

export default function PaperDetailPage() {
  const { paperId = "" } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { notifyPapersChanged } = useShellContext();
  const [devMode] = useDevMode();

  const [paper, setPaper] = useState<Record<string, unknown> | null>(null);
  const [paperLoading, setPaperLoading] = useState(true);
  const [paperError, setPaperError] = useState<string | null>(null);

  const [sectionsRaw, setSectionsRaw] = useState<unknown>(null);
  const [sections, setSections] = useState<Record<string, unknown>[]>([]);
  const [sectionsLoading, setSectionsLoading] = useState(false);
  const [sectionsError, setSectionsError] = useState<string | null>(null);

  const [expandedRefs, setExpandedRefs] = useState<Record<string, boolean>>({});
  const [passagesByRef, setPassagesByRef] = useState<Record<string, SectionPassageState>>({});

  const [startingReview, setStartingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewNeedsText, setReviewNeedsText] = useState(false);

  const [pasteOpen, setPasteOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadDetail = useCallback(async () => {
    setPaperLoading(true);
    setPaperError(null);
    setSections([]);
    setSectionsRaw(null);
    setSectionsError(null);

    try {
      const data: unknown = await listPapers();
      const papers = extractPapersList(data);
      const found = papers.find((p) => getPaperId(p) === paperId) ?? null;

      if (!found) {
        setPaperError("Manuscript not found in your workspace.");
        setPaper(null);
        return;
      }

      setPaper(found);
      const versionId = getPaperVersionId(found);
      if (versionId) {
        setSectionsLoading(true);
        try {
          const secData: unknown = await getSections(versionId);
          setSectionsRaw(secData);
          setSections(extractSectionsList(secData));
        } catch (err) {
          setSectionsError(getErrorMessage(err));
        } finally {
          setSectionsLoading(false);
        }
      }
    } catch (err) {
      setPaperError(getErrorMessage(err));
    } finally {
      setPaperLoading(false);
    }
  }, [paperId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const title = paper ? getPaperTitle(paper) : "Manuscript";
  const createdAt = paper ? getPaperCreatedAt(paper) : null;
  const versionId = paper ? getPaperVersionId(paper) : null;
  const status = paper ? getPaperStatus(paper) : null;
  const latestReviewJobId = paper ? getPaperReviewJobId(paper) : null;

  const sectionEntries = useMemo(
    () =>
      sections.map((sec, idx) => {
        const heading =
          pickString(sec, ["heading", "title", "name", "section"]) ??
          `Section ${idx + 1}`;
        const ref = pickString(sec, ["ref", "sectionRef", "id"]) ?? `s${idx + 1}`;
        const wordCount = pickString(sec, ["wordCount", "words"]);
        const preview = pickString(sec, ["preview", "snippet", "excerpt", "text"]);
        return { sec, idx, heading, ref, wordCount, preview };
      }),
    [sections]
  );

  const loadSectionPassage = useCallback(
    async (ref: string) => {
      if (!versionId || !ref) return;
      setPassagesByRef((prev) => ({
        ...prev,
        [ref]: {
          loading: true,
          error: null,
          text: prev[ref]?.text ?? null,
          raw: prev[ref]?.raw ?? null,
        },
      }));
      try {
        const data = await getPassage(versionId, ref);
        const text =
          typeof data === "string"
            ? data
            : pickString(data, ["text", "content", "passage", "excerpt", "quote", "body"]);
        setPassagesByRef((prev) => ({
          ...prev,
          [ref]: { loading: false, error: null, text, raw: data },
        }));
      } catch (err) {
        setPassagesByRef((prev) => ({
          ...prev,
          [ref]: {
            loading: false,
            error: getErrorMessage(err),
            text: null,
            raw: null,
          },
        }));
      }
    },
    [versionId]
  );

  function toggleSection(ref: string, forceOpen = false) {
    setExpandedRefs((prev) => {
      const next = forceOpen ? true : !prev[ref];
      if (next && !passagesByRef[ref]?.text && !passagesByRef[ref]?.loading) {
        void loadSectionPassage(ref);
      }
      return { ...prev, [ref]: next };
    });
  }

  function jumpToSection(ref: string, idx: number) {
    toggleSection(ref, true);
    const el = document.getElementById(`sec-row-${idx}`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function handleStartReview() {
    if (!paperId || startingReview) return;
    setStartingReview(true);
    setReviewError(null);
    setReviewNeedsText(false);
    try {
      const res: unknown = await startReview(paperId);
      const jobId =
        pickString(res, ["jobId", "id", "reviewId", "reviewJobId"]) ??
        (isRecord(res) ? pickString(res.data, ["jobId", "id"]) : null);
      if (!jobId) {
        setReviewError("Could not start the review job. Please try again.");
        return;
      }
      pushToast("Multi-agent peer review started", "success");
      navigate(`/reviews/${encodeURIComponent(jobId)}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVALID_STATE") {
        setReviewNeedsText(true);
      }
      setReviewError(getErrorMessage(err));
    } finally {
      setStartingReview(false);
    }
  }

  async function handleDelete() {
    if (!paperId || deleting) return;
    setDeleting(true);
    try {
      await deletePaper(paperId);
      notifyPapersChanged();
      pushToast(`Deleted "${title}"`, "success");
      navigate("/papers", { replace: true });
    } catch (err) {
      setReviewError(getErrorMessage(err));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <PageContainer>
      <div className="back-row">
        <Link to="/papers" className="back-link">
          <IconArrowLeft size={15} />
          <span>Back to papers</span>
        </Link>
      </div>

      {paperLoading && (
        <div className="skeleton-stack" aria-busy="true" aria-label="Loading manuscript">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      )}

      {!paperLoading && paperError && (
        <ErrorState message={paperError} onRetry={() => void loadDetail()} />
      )}

      {!paperLoading && !paperError && paper && (
        <div className="stack-lg detail-with-sticky-bar">
          <section className="surface-card paper-hero-card">
            <div className="paper-hero__top">
              <div className="paper-hero__meta">
                {status && <StatusIndicator label={status} tone="accent" />}
                <span className="muted-text tabular-nums">
                  Uploaded {formatDateLabel(createdAt)}
                </span>
              </div>

              <div className="paper-hero__actions">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => void loadDetail()}
                >
                  <IconRefresh size={14} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => setPasteOpen(true)}
                >
                  <IconEdit size={14} />
                  <span>Paste text</span>
                </button>
                <button
                  type="button"
                  className="btn btn--ghost-danger btn--sm"
                  onClick={() => setDeleteOpen(true)}
                >
                  <IconTrash size={14} />
                  <span>Delete</span>
                </button>
              </div>
            </div>

            <h1 className="page-heading">{title}</h1>

            <div className="paper-meta-strip">
              {versionId && (
                <div className="meta-kv">
                  <span className="meta-kv__k">Parse status</span>
                  <span className="meta-kv__v">
                    {sections.length > 0
                      ? `${sections.length} parsed sections`
                      : status ?? "Version ready"}
                  </span>
                </div>
              )}
              {latestReviewJobId && (
                <div className="meta-kv">
                  <span className="meta-kv__k">Latest review</span>
                  <Link
                    to={`/reviews/${encodeURIComponent(latestReviewJobId)}`}
                    className="btn btn--secondary btn--sm"
                  >
                    <IconActivity size={14} />
                    <span>Open review report</span>
                  </Link>
                </div>
              )}
              <div className="meta-kv meta-kv--cta detail-desktop-start-cta">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => void handleStartReview()}
                  disabled={startingReview}
                >
                  <IconPlay size={15} />
                  <span>{startingReview ? "Starting review..." : "Start review"}</span>
                </button>
              </div>
            </div>

            {reviewError && (
              <div className="inline-alert inline-alert--error" role="alert">
                <IconAlertCircle size={16} />
                <div className="inline-alert__content">
                  <span>{reviewError}</span>
                  {reviewNeedsText && (
                    <div className="inline-alert__actions">
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={() => setPasteOpen(true)}
                      >
                        <IconEdit size={14} />
                        <span>Paste manuscript text</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {devMode && (
              <div className="paper-hero__json">
                <JsonViewer data={paper} title="Manuscript metadata JSON" />
              </div>
            )}
          </section>

          <section className="surface-card">
            <div className="section-header">
              <div>
                <h2 className="section-heading">Extracted sections</h2>
                <p className="section-subcopy">
                  Tap any section below to inspect the exact parsed passage sent to reviewers.
                </p>
              </div>
              {versionId && (
                <span className="pill pill--neutral tabular-nums">
                  {sections.length} {sections.length === 1 ? "section" : "sections"}
                </span>
              )}
            </div>

            {!versionId && (
              <EmptyState
                icon={<IconBookOpen size={22} />}
                title="No parsed version yet"
                description="Paste manuscript text to parse sections and start peer review."
                action={
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => setPasteOpen(true)}
                  >
                    <IconEdit size={15} />
                    <span>Paste text</span>
                  </button>
                }
              />
            )}

            {versionId && sectionsLoading && (
              <div className="skeleton-stack" aria-busy="true" aria-label="Loading sections">
                <div className="skeleton-card" />
                <div className="skeleton-card" />
              </div>
            )}

            {versionId && !sectionsLoading && sectionsError && (
              <ErrorState message={sectionsError} onRetry={() => void loadDetail()} />
            )}

            {versionId && !sectionsLoading && !sectionsError && sectionEntries.length === 0 && (
              <EmptyState
                icon={<IconBookOpen size={22} />}
                title="No sections extracted"
                description="Paste structured manuscript text so headings and passages can be indexed."
                action={
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setPasteOpen(true)}
                  >
                    <IconEdit size={15} />
                    <span>Paste text</span>
                  </button>
                }
              />
            )}

            {versionId && !sectionsLoading && !sectionsError && sectionEntries.length > 0 && (
              <>
                <div className="section-chips-strip" aria-label="Section quick jump">
                  {sectionEntries.map((item) => (
                    <button
                      key={`chip-${item.ref}-${item.idx}`}
                      type="button"
                      className={`section-chip${
                        expandedRefs[item.ref] ? " section-chip--active" : ""
                      }`}
                      onClick={() => jumpToSection(item.ref, item.idx)}
                    >
                      <span className="mono-meta">{item.ref}</span>
                      <span>{item.heading}</span>
                    </button>
                  ))}
                </div>

                <div className="accordion-list">
                  {sectionEntries.map((item) => {
                    const isOpen = Boolean(expandedRefs[item.ref]);
                    const passageState = passagesByRef[item.ref];
                    return (
                      <div
                        key={`sec-${item.ref}-${item.idx}`}
                        id={`sec-row-${item.idx}`}
                        className={`accordion-item${isOpen ? " accordion-item--open" : ""}`}
                      >
                        <button
                          type="button"
                          className="accordion-trigger"
                          aria-expanded={isOpen}
                          onClick={() => toggleSection(item.ref)}
                        >
                          <div className="accordion-trigger__left">
                            <span className="mono-tag">{item.ref}</span>
                            <span className="accordion-trigger__title">
                              {item.heading}
                            </span>
                          </div>
                          <div className="accordion-trigger__right">
                            {item.wordCount && (
                              <span className="muted-text tabular-nums">
                                {item.wordCount} words
                              </span>
                            )}
                            {isOpen ? (
                              <IconChevronDown size={16} />
                            ) : (
                              <IconChevronRight size={16} />
                            )}
                          </div>
                        </button>

                        {!isOpen && item.preview && (
                          <p className="accordion-preview">{item.preview}</p>
                        )}

                        {isOpen && (
                          <div className="accordion-body">
                            {passageState?.loading && (
                              <div className="skeleton-card" aria-busy="true" />
                            )}
                            {passageState?.error && (
                              <ErrorState
                                message={passageState.error}
                                onRetry={() => void loadSectionPassage(item.ref)}
                              />
                            )}
                            {!passageState?.loading && !passageState?.error && (
                              <div className="stack-sm">
                                {passageState?.text ? (
                                  <blockquote className="passage-quote">
                                    {passageState.text}
                                  </blockquote>
                                ) : item.preview ? (
                                  <blockquote className="passage-quote">
                                    {item.preview}
                                  </blockquote>
                                ) : (
                                  <p className="muted-text">
                                    No passage excerpt returned for {item.ref}.
                                  </p>
                                )}
                                {devMode && passageState?.raw ? (
                                  <JsonViewer
                                    data={passageState.raw}
                                    title="Passage JSON"
                                  />
                                ) : null}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {devMode && sectionsRaw !== null && (
              <div className="library-debug">
                <JsonViewer data={sectionsRaw} title="Raw sections JSON" />
              </div>
            )}
          </section>
        </div>
      )}

      {!paperLoading && !paperError && paper && (
        <div className="mobile-sticky-cta-bar">
          <button
            type="button"
            className="btn btn--primary btn--full"
            onClick={() => void handleStartReview()}
            disabled={startingReview}
          >
            <IconPlay size={16} />
            <span>{startingReview ? "Starting review..." : "Start review"}</span>
          </button>
        </div>
      )}

      <PasteTextDialog
        open={pasteOpen}
        paperId={paperId}
        paperTitle={title}
        onClose={() => setPasteOpen(false)}
        onSuccess={() => {
          pushToast("Manuscript text saved and parsed", "success");
          notifyPapersChanged();
          void loadDetail();
        }}
      />

      <ConfirmationDialog
        open={deleteOpen}
        title="Delete manuscript?"
        description={`This permanently removes "${title}" and its parsed versions.`}
        confirmLabel="Delete manuscript"
        danger
        loading={deleting}
        onClose={() => {
          if (!deleting) setDeleteOpen(false);
        }}
        onConfirm={() => void handleDelete()}
      />
    </PageContainer>
  );
}
