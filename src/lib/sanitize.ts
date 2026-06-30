import DOMPurify from "dompurify";

/**
 * Sanitize HTML coming from DB/admin-authored content before rendering with
 * dangerouslySetInnerHTML. Blocks <script>, inline event handlers, javascript: URLs, etc.
 */
export function sanitizeHtml(dirty: string | null | undefined): string {
  if (!dirty) return "";
  return DOMPurify.sanitize(String(dirty), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["script", "style", "iframe", "object", "embed"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "onfocus", "onblur"],
  });
}

/** Convenience helper to build the dangerouslySetInnerHTML prop. */
export function safeHtml(dirty: string | null | undefined) {
  return { __html: sanitizeHtml(dirty) };
}

/**
 * Convert HTML / rich-text content to clean plain text.
 * Strips tags, decodes entities (&nbsp;, &amp;, &lt; etc.), collapses whitespace.
 */
export function htmlToText(raw: string | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  const s = String(raw);
  if (!s.trim()) return "";
  const clean = sanitizeHtml(s);
  if (typeof document !== "undefined") {
    const div = document.createElement("div");
    div.innerHTML = clean;
    return (div.textContent || div.innerText || "").replace(/\s+/g, " ").trim();
  }
  return clean
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&[a-z0-9#]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
