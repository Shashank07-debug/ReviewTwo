import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getSections, listPapers, startReview } from "../api";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import {
  IconArrowLeft,
  IconEdit,
  IconPlay,
  IconRefresh,
} from "../components/Icons";
import { JsonViewer } from "../components/JsonViewer";
import { LoadingState } from "../components/LoadingState";
import { PageContainer } from "../components/PageContainer";
import { PasteTextDialog } from "../components/PasteTextDialog";
import { StatusIndicator } from "../components/StatusIndicator";
import { useToast } from "../utils/toastContext";
import {
  extractPapersList,
  extractSectionsList,
  formatDateLabel,
  getErrorMessage,
  getPaperCreatedAt,
  getPaperId,
  getPaperStatus,
  getPaperTitle,
  getPaperVersionId,
  isRecord,
  pickString,
} from "../utils/paperHelpers";

export default function PaperDetailPage() {
  const { paperId = "" } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [paper, setPaper] = useState<Record<string, unknown> | null>(null);
  const [paperLoading, setPaperLoading] = useState(true);
  const [paperError, setPaperError] = useState<string | null>(null);

  const [sectionsRaw, setSectionsRaw] = useState<unknown>(null);
  const [sectionsLoading, setSectionsLoading] = useState(false);
  const [sectionsError, setSectionsError] = useState<string | null>(null);

  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);

  const loadPaperAndSections = useCallback(async () => {
    setPaperLoading(true);
    setPaperError(null);
    setSectionsError(null);

    try {
      const data: unknown = await listPapers();
      const list = extractPapersList(data);
      const found = list.find((p) => getPaperId(p) === paperId) ?? null;
      if (!found) {
        setPaper(null);
        setPaperError(`Paper "${paperId}" not found.`);
        return;
      }
      setPaper(found);

      const versionId = getPaperVersionId(found);
      if (versionId) {
        setSectionsLoading(true);
        try {
          const sec: unknown = await getSections(versionId);
          setSectionsRaw(sec);
        } catch (err) {
          setSectionsError(getErrorMessage(err));
        } finally {
          setSectionsLoading(false);
        }
      } else {
        setSectionsRaw(null);
      }
    } catch (err) {
      setPaperError(getErrorMessage(err));
    } finally {
      setPaperLoading(false);
    }
  }, [paperId]);

  useEffect(() => {
    let cancelled = false;
    listPapers()
      .then(async (data: unknown) => {
        if (cancelled) return;
        const list = extractPapersList(data);
        const found = list.find((p) => getPaperId(p) === paperId) ?? null;
        if (!found) {
          setPaper(null);
          setPaperError(`Paper "${paperId}" not found.`);
          return;
        }
        setPaperError(null);
        setPaper(found);

        const versionId = getPaperVersionId(found);
        if (versionId) {
          setSectionsLoading(true);
          try {
            const sec: unknown = await getSections(versionId);
            if (!cancelled) {
              setSectionsError(null);
              setSectionsRaw(sec);
            }
          } catch (err) {
            if (!cancelled) setSectionsError(getErrorMessage(err));
          } finally {
            if (!cancelled) setSectionsLoading(false);
          }
        } else {
          setSectionsRaw(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setPaperError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setPaperLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [paperId]);

  async function handleStartReview() {
    if (reviewLoading) return;
    setReviewLoading(true);
    setReviewError(null);
    try {
      const res: unknown = await startReview(paperId);
      const jobId =
        pickString(res, ["jobId", "id", "reviewId"]) ??
        (isRecord(res) ? pickString(res.data, ["jobId", "id"]) : null);
      if (!jobId) {
        setReviewError(
          `Review started, but could not find jobId or id in response: ${JSON.stringify(res)}`
        );
        return;
      }
      pushToast("Peer review initiated", "success");
      navigate(`/reviews/${encodeURIComponent(jobId)}`);
    } catch (err) {
      setReviewError(getErrorMessage(err));
    } finally {
      setReviewLoading(false);
    }
  }

  const title = paper ? getPaperTitle(paper) : `Paper ${paperId}`;
  const createdAt = paper ? getPaperCreatedAt(paper) : null;
  const versionId = paper ? getPaperVersionId(paper) : null;
  const status = paper ? getPaperStatus(paper) : null;
  const sections = extractSectionsList(sectionsRaw);

  return (
    <PageContainer>
      <div className="back-row">
        <Link to="/papers" className="back-link">
          <IconArrowLeft size={15} />
          <span>Back to papers</span>
        </Link>
      </div>

      {paperLoading && <LoadingState label="Loading..." />}
      {paperError && (
        <ErrorState
          message={paperError}
          onRetry={() => void loadPaperAndSections()}
        />
      )}

      {paper && (
        <div className="stack-lg">
          <section className="surface-card manuscript-hero">
            <div className="manuscript-hero__top">
              <div className="manuscript-hero__meta">
                <span className="mono-tag">{paperId}</span>
                {versionId && (
                  <span className="mono-meta">version: {versionId}</span>
                )}
                {status && <StatusIndicator label={status} tone="accent" />}
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => void loadPaperAndSections()}
                disabled={paperLoading}
              >
                <IconRefresh size={14} />
                <span>Refresh</span>
              </button>
            </div>

            <h1 className="manuscript-title">{title}</h1>

            <dl className="meta-strip">
              <div>
                <dt>Created</dt>
                <dd className="tabular-nums">{formatDateLabel(createdAt)}</dd>
              </div>
              <div>
                <dt>Paper ID</dt>
                <dd className="mono-meta">{paperId}</dd>
              </div>
              {versionId && (
                <div>
                  <dt>Active version</dt>
                  <dd className="mono-meta">{versionId}</dd>
                </div>
              )}
            </dl>

            <div className="manuscript-hero__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void handleStartReview()}
                disabled={reviewLoading}
              >
                <IconPlay size={14} />
                <span>{reviewLoading ? "Starting review..." : "Start review"}</span>
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setPasteOpen(true)}
                disabled={reviewLoading}
              >
                <IconEdit size={15} />
                <span>Add pasted text</span>
              </button>
            </div>

            {reviewLoading && (
              <div className="progress-banner" role="status">
                <span className="spinner-dot" aria-hidden="true" />
                <span>Loading... Initiating review pipeline for this manuscript.</span>
              </div>
            )}
            {reviewError && <ErrorState message={reviewError} />}

            <JsonViewer data={paper} title="Paper raw JSON" />
          </section>

          <section className="surface-card">
            <div className="section-header">
              <div>
                <h2 className="section-heading">Manuscript sections</h2>
                <p className="section-subcopy">
                  Parsed structural sections returned for the active version
                </p>
              </div>
              {sections.length > 0 && (
                <span className="mono-meta tabular-nums">
                  {sections.length} {sections.length === 1 ? "section" : "sections"}
                </span>
              )}
            </div>

            {!versionId && (
              <EmptyState
                title="No version ID on this paper"
                description="Upload a PDF or submit pasted text to generate a parsed manuscript version."
              />
            )}

            {versionId && sectionsLoading && <LoadingState label="Loading..." />}
            {versionId && sectionsError && (
              <ErrorState
                message={sectionsError}
                onRetry={() => void loadPaperAndSections()}
              />
            )}

            {versionId && !sectionsLoading && !sectionsError && sections.length === 0 && (
              <EmptyState
                title="No structured sections returned"
                description="Inspect the raw response JSON below for the full payload."
              />
            )}

            {sections.length > 1 && (
              <nav className="sections-jump-nav" aria-label="Manuscript sections">
                {sections.map((sec, idx) => {
                  const secTitle =
                    pickString(sec, ["title", "heading", "name", "label"]) ??
                    `Section ${idx + 1}`;
                  return (
                    <a
                      key={`nav-${idx}`}
                      href={`#manuscript-section-${idx}`}
                      className="sections-jump-link"
                    >
                      <span className="mono-meta tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span>{secTitle}</span>
                    </a>
                  );
                })}
              </nav>
            )}

            {sections.length > 0 && (
              <div className="sections-list">
                {sections.map((sec, idx) => {
                  const secTitle =
                    pickString(sec, ["title", "heading", "name", "label"]) ??
                    `Section ${idx + 1}`;
                  const secRef = pickString(sec, ["ref", "sectionRef", "id", "index"]);
                  const secBody = pickString(sec, [
                    "text",
                    "content",
                    "body",
                    "summary",
                    "excerpt",
                  ]);
                  return (
                    <article
                      id={`manuscript-section-${idx}`}
                      key={secRef ?? idx}
                      className="section-item"
                    >
                      <div className="section-item__head">
                        <span className="section-item__num tabular-nums">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <h3 className="section-item__title">{secTitle}</h3>
                        {secRef && <span className="mono-tag">{secRef}</span>}
                      </div>
                      {secBody && <p className="section-item__body">{secBody}</p>}
                    </article>
                  );
                })}
              </div>
            )}

            {sectionsRaw !== null && (
              <div className="section-json-wrap">
                <JsonViewer
                  data={sectionsRaw}
                  title="Sections raw JSON"
                  defaultOpen={sections.length === 0}
                />
              </div>
            )}
          </section>
        </div>
      )}

      <PasteTextDialog
        open={pasteOpen}
        paperId={paperId}
        paperTitle={title}
        onClose={() => setPasteOpen(false)}
        onSuccess={() => {
          pushToast("Manuscript text saved", "success");
          void loadPaperAndSections();
        }}
      />
    </PageContainer>
  );
}
