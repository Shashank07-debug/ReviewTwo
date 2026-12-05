import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { checkSession, getToken } from "../api/client";
import {
  BrandMark,
  IconActivity,
  IconArrowRight,
  IconBookOpen,
  IconCheck,
  IconLock,
  IconSparkles,
  IconUpload,
} from "../components/Icons";
import { useDevMode } from "../utils/devMode";

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Upload",
    body: "Drop in a PDF manuscript up to 20 MB or paste structured plain text directly.",
    Icon: IconUpload,
  },
  {
    step: "02",
    title: "Parse",
    body: "Sections, headings, and numbered passages are indexed for pinpoint citation lookup.",
    Icon: IconBookOpen,
  },
  {
    step: "03",
    title: "Multi-agent review",
    body: "Three specialist reviewers evaluate Methods, Novelty, and Writing in parallel over SSE.",
    Icon: IconActivity,
  },
  {
    step: "04",
    title: "Related literature",
    body: "Cross-reference Semantic Scholar literature grounded in your manuscript's claims.",
    Icon: IconSparkles,
  },
];

const FEATURE_CARDS = [
  {
    title: "Three specialist lenses",
    description:
      "Separate deep critiques for Methods rigor, Novelty & positioning, and Writing clarity—never one generic summary.",
    Icon: IconActivity,
  },
  {
    title: "Section-linked evidence",
    description:
      "Every strength and weakness cites section references so you can inspect the exact source passage side-by-side.",
    Icon: IconBookOpen,
  },
  {
    title: "Semantic Scholar context",
    description:
      "Surface closely related prior work automatically alongside the report so missing citations stand out early.",
    Icon: IconSparkles,
  },
  {
    title: "Private encrypted library",
    description:
      "Your manuscripts and evaluations live inside your authenticated workspace with full delete control at any time.",
    Icon: IconLock,
  },
];

export default function HomePage() {
  const [hasValidSession, setHasValidSession] = useState<boolean>(false);
  const [checkingSession, setCheckingSession] = useState<boolean>(() => Boolean(getToken()));
  const [devMode, setDevMode] = useDevMode();

  useEffect(() => {
    let cancelled = false;
    if (!getToken()) {
      setCheckingSession(false);
      return;
    }
    checkSession()
      .then((user) => {
        if (!cancelled) {
          setHasValidSession(Boolean(user));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingSession(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <div className="landing-container landing-nav__inner">
          <Link to="/" className="brand-link">
            <BrandMark size={24} />
            <span className="brand-wordmark">ReviewerTwo</span>
          </Link>

          <nav className="landing-nav__links" aria-label="Home navigation">
            <a href="#how-it-works" className="landing-nav__link">
              How it works
            </a>
            <a href="#features" className="landing-nav__link">
              Features
            </a>
            <a href="#sample-output" className="landing-nav__link">
              Sample report
            </a>
          </nav>

          <div className="landing-nav__actions">
            {hasValidSession ? (
              <Link to="/papers" className="btn btn--primary btn--sm">
                <span>Go to Papers</span>
                <IconArrowRight size={15} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn--ghost btn--sm">
                  Sign in
                </Link>
                <Link to="/signup" className="btn btn--primary btn--sm">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-container landing-hero__inner">
            <div className="landing-hero__copy">
              <span className="landing-eyebrow">Automated Academic Pre-Review</span>
              <h1 className="landing-hero__title">
                Peer review before the real reviewers see it
              </h1>
              <p className="landing-hero__subtext">
                Upload a research manuscript and receive structured, section-cited critiques
                across Methods, Novelty, and Writing plus Semantic Scholar context.
              </p>

              <div className="landing-hero__ctas">
                {hasValidSession ? (
                  <Link to="/papers" className="btn btn--primary">
                    <span>Go to Papers</span>
                    <IconArrowRight size={16} />
                  </Link>
                ) : (
                  <>
                    <Link to="/signup" className="btn btn--primary">
                      <span>Get started</span>
                      <IconArrowRight size={16} />
                    </Link>
                    <Link to="/login" className="btn btn--secondary">
                      {checkingSession ? "Checking session..." : "Sign in"}
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="landing-hero__preview" id="sample-output">
              <article
                className="sample-report-card"
                aria-label="Sample peer review output"
              >
                <div className="sample-report-card__top">
                  <div>
                    <span className="sample-report-card__label">Sample Report</span>
                    <h2 className="sample-report-card__title">
                      Sparse Attention Routing in Long-Context Biomedical Transformers
                    </h2>
                  </div>
                  <div className="sample-report-card__badges">
                    <span className="verdict-badge">Minor Revision</span>
                    <span className="score-pill">8.2 / 10</span>
                  </div>
                </div>

                <div className="sample-report-card__tabs" aria-hidden="true">
                  <span className="sample-tab sample-tab--active">Methods</span>
                  <span className="sample-tab">Novelty</span>
                  <span className="sample-tab">Writing</span>
                </div>

                <div className="sample-report-card__body">
                  <div className="sample-finding">
                    <div className="sample-finding__head">
                      <span className="severity-badge severity-badge--medium">
                        Medium severity
                      </span>
                      <span className="section-chip">§3.2 Ablations</span>
                    </div>
                    <p className="sample-finding__text">
                      Baseline memory footprint is reported at batch size 16, whereas the
                      proposed sparse router is benchmarked at batch size 32 without
                      FLOP-matched controls.
                    </p>
                  </div>

                  <div className="sample-strength">
                    <IconCheck size={15} />
                    <span>
                      Strong statistical power across three clinical benchmarks with
                      confidence intervals reported in Table 2.
                    </span>
                  </div>

                  <blockquote className="sample-quote">
                    &ldquo;Our block-sparse kernel reduces peak VRAM by 41% on 64k-token
                    discharge summaries compared with dense FlashAttention.&rdquo;
                  </blockquote>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="landing-section">
          <div className="landing-container">
            <div className="landing-section__head">
              <span className="landing-eyebrow">Workflow</span>
              <h2 className="landing-section__title">How it works</h2>
              <p className="landing-section__subcopy">
                Four structured stages take a draft manuscript to an actionable pre-review dossier.
              </p>
            </div>

            <div className="steps-grid">
              {HOW_IT_WORKS.map(({ step, title, body, Icon }) => (
                <article key={step} className="step-card">
                  <div className="step-card__header">
                    <span className="step-card__num">{step}</span>
                    <span className="step-card__icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                  </div>
                  <h3 className="step-card__title">{title}</h3>
                  <p className="step-card__body">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="landing-section landing-section--alt">
          <div className="landing-container">
            <div className="landing-section__head">
              <span className="landing-eyebrow">Capabilities</span>
              <h2 className="landing-section__title">Built for rigorous revision</h2>
              <p className="landing-section__subcopy">
                Designed around how authors actually address referee critiques before submission.
              </p>
            </div>

            <div className="features-grid">
              {FEATURE_CARDS.map(({ title, description, Icon }) => (
                <article key={title} className="feature-card">
                  <div className="feature-card__icon" aria-hidden="true">
                    <Icon size={18} />
                  </div>
                  <h3 className="feature-card__title">{title}</h3>
                  <p className="feature-card__desc">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-disclaimer-wrap">
          <div className="landing-container">
            <div className="disclaimer-banner" role="note">
              <strong>Editorial disclaimer:</strong> ReviewerTwo provides automated AI
              pre-review feedback and literature discovery to help authors catch gaps before
              submission. It is not a substitute for formal human peer review or editorial
              judgment.
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer__inner">
          <div className="landing-footer__brand">
            <div className="brand-link">
              <BrandMark size={20} />
              <span className="brand-wordmark">ReviewerTwo</span>
            </div>
            <p className="landing-footer__note">
              Private academic pre-review workspace. Manuscripts remain within your account.
            </p>
          </div>

          <div className="landing-footer__meta">
            <div className="landing-footer__links">
              <Link to="/signup">Create account</Link>
              <Link to="/login">Sign in</Link>
              {hasValidSession && <Link to="/papers">Library</Link>}
            </div>

            <label className="dev-toggle">
              <input
                type="checkbox"
                checked={devMode}
                onChange={(e) => setDevMode(e.target.checked)}
              />
              <span>Developer mode</span>
            </label>
          </div>
        </div>
      </footer>
    </div>
  );
}
