import { pickString } from "../utils/paperHelpers";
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
  const relatedList = extractRelatedList(related);

  return (
    <section id="related" className="surface-card">
      <div className="section-header">
        <div>
          <h2 className="section-heading">Related research</h2>
          <p className="section-subcopy">
            Related literature returned for this review job
          </p>
        </div>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={onRefresh}
          disabled={loading}
        >
          <IconRefresh size={14} />
          <span>{loading ? "Loading..." : "Refresh related"}</span>
        </button>
      </div>

      {loading && related === null && (
        <div className="skeleton-stack" aria-busy="true" aria-label="Loading related research">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      )}

      {error && <ErrorState message={error} onRetry={onRefresh} />}

      {!loading && !error && related === null && (
        <div className="empty-state empty-state--editorial">
          <div className="empty-state__icon">
            <IconBookOpen size={20} />
          </div>
          <h3 className="empty-state__title">Related literature unavailable</h3>
          <p className="empty-state__desc">
            No related research payload has been returned yet for this job.
          </p>
        </div>
      )}

      {!loading && !error && related !== null && relatedList.length === 0 && (
        <div className="empty-state empty-state--editorial">
          <div className="empty-state__icon">
            <IconBookOpen size={20} />
          </div>
          <h3 className="empty-state__title">No related papers returned</h3>
          <p className="empty-state__desc">
            The backend returned an empty related-research list for this manuscript.
            Inspect the JSON payload below to view the raw response.
          </p>
        </div>
      )}

      {relatedList.length > 0 && (
        <div className="related-grid">
          {relatedList.map((item, idx) => {
            const title =
              pickString(item, ["title", "name", "paperTitle"]) ??
              pickString(item, ["paperId", "id"]) ??
              `Related work ${idx + 1}`;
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
            const summary = pickString(item, ["abstract", "summary", "snippet", "reason"]);
            const id = pickString(item, ["id", "paperId"]);

            return (
              <article key={id ?? `${title}-${idx}`} className="related-card">
                <div className="related-card__head">
                  <h3 className="related-card__title">
                    {url ? (
                      <a href={url} target="_blank" rel="noreferrer">
                        {title}
                      </a>
                    ) : (
                      title
                    )}
                  </h3>
                  {(venue || year || id) && (
                    <div className="related-card__meta">
                      {venue && <span>{venue}</span>}
                      {year && <span className="mono-meta tabular-nums">{year}</span>}
                      {id && <span className="mono-tag">{id}</span>}
                    </div>
                  )}
                </div>
                {authors && <p className="related-card__authors">{authors}</p>}
                {summary && <p className="related-card__summary">{summary}</p>}
                <JsonViewer data={item} title="Paper metadata JSON" />
              </article>
            );
          })}
        </div>
      )}

      {related !== null && (
        <div className="section-json-wrap">
          <JsonViewer
            data={related}
            title="Related research raw JSON"
            defaultOpen={false}
          />
        </div>
      )}
    </section>
  );
}
