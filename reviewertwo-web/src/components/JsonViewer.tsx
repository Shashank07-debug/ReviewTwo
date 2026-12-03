import { useMemo, useState, type ReactNode } from "react";
import { IconCheck, IconChevronDown, IconChevronRight, IconCode, IconCopy } from "./Icons";

const MAX_RENDER_DEPTH = 5;
const MAX_ARRAY_PREVIEW = 50;
const MAX_HIGHLIGHT_CHARS = 16000;

interface JsonViewerProps {
  data: unknown;
  title?: string;
  defaultOpen?: boolean;
}

function renderJsonNode(
  value: unknown,
  depth: number,
  path: string,
  expandedFull: boolean
): ReactNode {
  const indent = "  ".repeat(depth);
  const nextIndent = "  ".repeat(depth + 1);

  if (value === null) {
    return <span className="json-null">null</span>;
  }
  if (typeof value === "boolean") {
    return <span className="json-bool">{String(value)}</span>;
  }
  if (typeof value === "number") {
    return <span className="json-number">{String(value)}</span>;
  }
  if (typeof value === "string") {
    const display =
      !expandedFull && value.length > 400
        ? `${value.slice(0, 400)}… (${value.length.toLocaleString()} chars)`
        : value;
    return <span className="json-string">{JSON.stringify(display)}</span>;
  }

  if (!expandedFull && depth >= MAX_RENDER_DEPTH) {
    if (Array.isArray(value)) {
      return <span className="json-punct">{`[Array(${value.length})]`}</span>;
    }
    const keys = Object.keys(value as Record<string, unknown>);
    return <span className="json-punct">{`{Object(${keys.length} keys)}`}</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="json-punct">[]</span>;
    }
    const limit = expandedFull ? value.length : Math.min(value.length, MAX_ARRAY_PREVIEW);
    const hidden = value.length - limit;

    return (
      <>
        <span className="json-punct">{"[\n"}</span>
        {value.slice(0, limit).map((item, idx) => (
          <span key={`${path}-${idx}`}>
            {nextIndent}
            {renderJsonNode(item, depth + 1, `${path}[${idx}]`, expandedFull)}
            {idx < limit - 1 || hidden > 0 ? <span className="json-punct">,</span> : null}
            {"\n"}
          </span>
        ))}
        {hidden > 0 && (
          <span>
            {nextIndent}
            <span className="json-null">{`// … ${hidden} more items`}</span>
            {"\n"}
          </span>
        )}
        {indent}
        <span className="json-punct">]</span>
      </>
    );
  }

  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) {
      return <span className="json-punct">{"{}"}</span>;
    }
    return (
      <>
        <span className="json-punct">{"{\n"}</span>
        {entries.map(([key, val], idx) => (
          <span key={`${path}.${key}`}>
            {nextIndent}
            <span className="json-key">{JSON.stringify(key)}</span>
            <span className="json-punct">: </span>
            {renderJsonNode(val, depth + 1, `${path}.${key}`, expandedFull)}
            {idx < entries.length - 1 ? <span className="json-punct">,</span> : null}
            {"\n"}
          </span>
        ))}
        {indent}
        <span className="json-punct">{"}"}</span>
      </>
    );
  }

  return <span>{String(value)}</span>;
}

export function JsonViewer({
  data,
  title = "Raw JSON",
  defaultOpen = false,
}: JsonViewerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [expandedFull, setExpandedFull] = useState(false);
  const [wrapLines, setWrapLines] = useState(true);
  const [copied, setCopied] = useState(false);

  const formatted = useMemo(() => {
    if (!open && !copied) return "";
    return JSON.stringify(data, null, 2) ?? "null";
  }, [open, copied, data]);

  const isTruncatedBySize = formatted.length > MAX_HIGHLIGHT_CHARS;

  const content = useMemo(() => {
    if (!open) return null;
    if (isTruncatedBySize && !expandedFull) {
      return `${formatted.slice(0, MAX_HIGHLIGHT_CHARS)}\n\n// … truncated (${formatted.length.toLocaleString()} chars total)`;
    }
    if (formatted.length > 50000) {
      return formatted;
    }
    return renderJsonNode(data, 0, "$", expandedFull);
  }, [open, data, formatted, isTruncatedBySize, expandedFull]);

  async function handleCopy() {
    try {
      const text = formatted || JSON.stringify(data, null, 2) || "null";
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard may be unavailable in non-HTTPS contexts */
    }
  }

  return (
    <div className="json-viewer">
      <div className="json-viewer__bar">
        <button
          type="button"
          className="json-viewer__toggle"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          <span className="icon-box">
            {open ? <IconChevronDown size={15} /> : <IconChevronRight size={15} />}
          </span>
          <span className="icon-box">
            <IconCode size={15} />
          </span>
          <span>{title}</span>
        </button>
        {open && (
          <div className="json-viewer__actions">
            {(isTruncatedBySize || expandedFull) && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setExpandedFull((v) => !v)}
              >
                {expandedFull ? "Show less" : "Show more"}
              </button>
            )}
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setWrapLines((w) => !w)}
            >
              {wrapLines ? "No wrap" : "Wrap"}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => void handleCopy()}
            >
              {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
        )}
      </div>
      {open && (
        <pre
          className={`json-viewer__pre${wrapLines ? " json-viewer__pre--wrap" : ""}`}
        >
          <code>{content}</code>
        </pre>
      )}
    </div>
  );
}
