import { useMemo, useState, type ReactNode } from "react";
import { IconCheck, IconChevronDown, IconChevronRight, IconCode, IconCopy } from "./Icons";

interface JsonViewerProps {
  data: unknown;
  title?: string;
  defaultOpen?: boolean;
}

function renderJsonNode(value: unknown, depth: number, path: string): ReactNode {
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
    return <span className="json-string">{JSON.stringify(value)}</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="json-punct">[]</span>;
    }
    return (
      <>
        <span className="json-punct">{"[\n"}</span>
        {value.map((item, idx) => (
          <span key={`${path}-${idx}`}>
            {nextIndent}
            {renderJsonNode(item, depth + 1, `${path}[${idx}]`)}
            {idx < value.length - 1 ? <span className="json-punct">,</span> : null}
            {"\n"}
          </span>
        ))}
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
            {renderJsonNode(val, depth + 1, `${path}.${key}`)}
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
  const [wrapLines, setWrapLines] = useState(true);
  const [copied, setCopied] = useState(false);

  const formatted = useMemo(() => JSON.stringify(data, null, 2) ?? "null", [data]);

  const highlighted = useMemo(() => {
    if (!open) return null;
    if (formatted.length > 60000) {
      return formatted;
    }
    return renderJsonNode(data, 0, "$");
  }, [open, data, formatted]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formatted);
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
          <code>{highlighted}</code>
        </pre>
      )}
    </div>
  );
}
