import { useDevMode } from "../utils/devMode";
import { isRecord, pickString } from "../utils/paperHelpers";
import { extractRelatedList } from "../utils/reviewHelpers";
import { ErrorState } from "./ErrorState";
import { IconBookOpen, IconRefresh } from "./Icons";
import { JsonViewer } from "./JsonViewer";

interface RelatedPapersProps {
  related: unknown;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export function RelatedPapers({
  related,
  loading,
  error,
  onRefresh,
}: RelatedPapersProps) {
  const [devMode] = useDevMode();
  const relatedList = extractRelatedList(related);
  const relatedObj = isRecord(related) ? related : null;
  const status = relatedObj
    ? (pickString(relatedObj, ["status", "state"]) ?? "").toUpperCase()
    : "";
  const reason = relatedObj
    ? pickString(relatedObj, ["reason", "message", "detail"])
    : null;
  const isSkipped = status === "SKIPPED";

  return (
    <section id="related" className="surface-card">
      <div className="section-header">
        <div>
          <h2 className="section-heading">Related research</h2>
          <p className="section-subcopy">
            Related literature returned from Semantic Scholar for this manuscript.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={onRefresh}
          disabled={loading}
        >
          <IconRefresh size={14} />
          <span>{loading ? "Loading..." : "Refresh"}</span>
        </button>
      </div>

      {loading && related === null && (
        <div className="skeleton-stack" aria-busy="true" aria-label="Loading related research">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      )}

      {error && <ErrorState message={error} onRetry={onRefresh} />}

      {!loading && !error && isSkipped && (
        <div className="empty-state empty-state--editorial">
          <div className="empty-state__icon">
            <IconBookOpen size={20} />
          </div>
          <h3 className="empty-state__title">Semantic Scholar search skipped</h3>
          <p className="empty-state__desc">
            {reason ?? "Related literature search was skipped for this job."}
          </p>
        </div>
      )}

      {!loading && !error && !isSkipped && related === null && (
        <div className="empty-state empty-state--editorial">
          <div className="empty-state__icon">
            <IconBookOpen size={20} />
          </div>
          <h3 className="empty-state__title">Related literature pending</h3>
          <p className="empty-state__desc">
            Literature matches appear automatically once the review finishes.
          </p>
        </div>
      )}

      {!loading && !error && !isSkipped && related !== null && relatedList.length === 0 && (
        <div className="empty-state empty-state--editorial">
          <div className="empty-state__icon">
            <IconBookOpen size={20} />
          </div>
          <h3 className="empty-state__title">No closely related papers found</h3>
          <p className="empty-state__desc">
            Semantic Scholar did not return high-confidence literature matches for this draft.
          </p>
        </div>
      )}

      {relatedList.length > 0 && (
        <div className="related-grid">
          {relatedList.map((item, idx) => {
            const title =
              pickString(item, ["title", "name", "paperTitle"]) ??
              `Related paper ${idx + 1}`;
            const authors = Array.isArray(item.authors)
              ? item.authors
                  .map((a) =>
                    typeof a === "string" ? a : pickString(a, ["name", "fullName"])
                  )
                  .filter(Boolean)
                  .join(", ")
              : pickString(item, ["authors", "author"]);
            const year = pickString(item, ["year", "publishedYear", "publishedAt"]);
            const venue = pickString(item, ["venue", "journal", "conference", "source"]);
            const url = pickString(item, ["url", "link", "arxivUrl", "doiUrl"]);
            const summary = pickString(item, ["abstract", "summary", "snippet", "reason", "relevance"]);
            const id = pickString(item, ["id", "paperId"]);

            return (
              <article key={id ?? `${title}-${idx}`} className="related-card">
                <div className="related-card__head">
                  <h3 className="related-card__title">
                    {url ? (
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        {title}
                      </a>
                    ) : (
                      title
                    )}
                  </h3>
                  {(year || venue) && (
                    <span className="pill pill--neutral">
                      {[venue, year].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </div>

                {authors && <p className="related-card__authors">{authors}</p>}
                {summary && <p className="related-card__summary">{summary}</p>}
              </article>
            );
          })}
        </div>
      )}

      {devMode && related !== null && (
        <div className="library-debug">
          <JsonViewer data={related} title="Raw /related JSON" />
        </div>
      )}
    </section>
  );
}
