import { ContentBlock } from "./types";
import { getCategorySlugForArticle } from "./categoryMapping";

export type LinkPreset = "dofollow" | "nofollow" | "sponsored" | "ugc";

export interface LinkConfig {
  href: string;
  text: string;
  preset: LinkPreset;
  nofollow: boolean;
  sponsored: boolean;
  ugc: boolean;
  openInNewTab: boolean;
  title?: string;
}

export interface LinkSeoBadge {
  key: "sponsored" | "ugc" | "nofollow" | "internal" | "dofollow";
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export interface ExtractedArticleLink {
  id: string;
  blockId: string;
  blockType: string;
  fieldKey: string;
  indexInField: number;
  href: string;
  text: string;
  rel: string;
  target: string;
  badge: LinkSeoBadge;
}

const ALLOWED_INLINE_TAGS = new Set([
  "a",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "strike",
  "del",
  "code",
  "mark",
  "sub",
  "sup",
  "span",
  "font",
]);

const STRIP_WITH_CONTENT_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "noscript",
]);

const KNOWN_HTML_TAGS = new Set([
  ...ALLOWED_INLINE_TAGS,
  ...STRIP_WITH_CONTENT_TAGS,
  "br",
  "p",
  "div",
  "ul",
  "ol",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "pre",
  "hr",
  "form",
  "input",
  "textarea",
  "select",
  "option",
  "button",
  "meta",
  "link",
  "base",
  "img",
  "video",
  "audio",
  "source",
  "canvas",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "small",
  "big",
  "center",
  "ins",
  "html",
  "head",
  "body",
]);

const ALLOWED_REL_TOKENS = new Set([
  "nofollow",
  "sponsored",
  "ugc",
  "noopener",
  "noreferrer",
]);

/**
 * Normalizes a URL for safe anchor insertion and rejects dangerous URI schemes.
 */
export function normalizeLinkUrl(raw: string): string {
  const trimmed = (raw || "").trim().replace(/[\u0000-\u001F\u007F]/g, "");
  if (!trimmed) return "";

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:")
  ) {
    return "";
  }

  if (
    lower.startsWith("http://") ||
    lower.startsWith("https://") ||
    lower.startsWith("/") ||
    lower.startsWith("#") ||
    lower.startsWith("mailto:") ||
    lower.startsWith("tel:")
  ) {
    return trimmed;
  }

  return `https://${trimmed}`;
}

export function isExternalUrl(url: string): boolean {
  const lower = (url || "").trim().toLowerCase();
  return lower.startsWith("http://") || lower.startsWith("https://");
}

/**
 * Builds a clean HTML `rel` attribute string.
 * Notice: for dofollow links opened in a new tab, `noopener` is set without `nofollow`
 * or `noreferrer` so referral analytics still pass while window.opener stays protected.
 */
export function buildRelAttribute(opts: {
  nofollow?: boolean;
  sponsored?: boolean;
  ugc?: boolean;
  openInNewTab?: boolean;
}): string {
  const tokens: string[] = [];
  if (opts.sponsored) tokens.push("sponsored");
  if (opts.ugc) tokens.push("ugc");
  if (opts.nofollow) tokens.push("nofollow");
  if (opts.openInNewTab) tokens.push("noopener");
  return tokens.join(" ");
}

export function parseLinkAttributes(
  href: string,
  rel?: string | null,
  target?: string | null,
  text?: string,
  title?: string | null
): LinkConfig {
  const relTokens = (rel || "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const sponsored = relTokens.includes("sponsored");
  const ugc = relTokens.includes("ugc");
  const nofollow = relTokens.includes("nofollow");

  let preset: LinkPreset = "dofollow";
  if (sponsored) preset = "sponsored";
  else if (ugc) preset = "ugc";
  else if (nofollow) preset = "nofollow";

  const openInNewTab = target === "_blank";

  return {
    href: href || "",
    text: text || "",
    preset,
    nofollow,
    sponsored,
    ugc,
    openInNewTab,
    title: title || "",
  };
}

export function getLinkSeoBadge(rel?: string | null, href?: string | null): LinkSeoBadge {
  const tokens = (rel || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.includes("sponsored")) {
    return {
      key: "sponsored",
      label: "Sponsored",
      shortLabel: "SPONSORED",
      badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    };
  }
  if (tokens.includes("ugc")) {
    return {
      key: "ugc",
      label: "UGC",
      shortLabel: "UGC",
      badgeClass: "bg-violet-100 text-violet-800 border-violet-200",
    };
  }
  if (tokens.includes("nofollow")) {
    return {
      key: "nofollow",
      label: "Nofollow",
      shortLabel: "NOFOLLOW",
      badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
    };
  }
  const cleanHref = (href || "").trim();
  if (cleanHref.startsWith("/") || cleanHref.startsWith("#")) {
    return {
      key: "internal",
      label: "Internal · Dofollow",
      shortLabel: "INTERNAL",
      badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200",
    };
  }
  return {
    key: "dofollow",
    label: "Dofollow",
    shortLabel: "DOFOLLOW",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  };
}

export function getArticleCanonicalPath(article: {
  slug: string;
  category_name?: string | null;
  isNews?: boolean;
}): string {
  if (article.isNews) {
    return `/news/${article.slug}`;
  }
  if (article.category_name) {
    return `/${getCategorySlugForArticle(article.category_name)}/${article.slug}`;
  }
  return `/article/${article.slug}`;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function escapeTextSegment(segment: string): string {
  // Preserve already-valid HTML character references while escaping bare '<' or '>'
  return segment.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function parseTagAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrString)) !== null) {
    const name = match[1].toLowerCase();
    const rawVal = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[name] = decodeHtmlEntities(rawVal);
  }
  return attrs;
}

function sanitizeInlineStyle(rawStyle: string): string {
  const allowedProps = new Set([
    "color",
    "background-color",
    "font-weight",
    "font-style",
    "text-decoration",
    "font-size",
  ]);
  const parts = rawStyle.split(";").map((p) => p.trim()).filter(Boolean);
  const safeParts: string[] = [];

  for (const part of parts) {
    const colonIdx = part.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim();
    const valLower = val.toLowerCase();

    if (!allowedProps.has(prop)) continue;
    if (
      valLower.includes("url(") ||
      valLower.includes("expression(") ||
      valLower.includes("javascript:") ||
      valLower.includes("vbscript:")
    ) {
      continue;
    }
    if (/^[#a-zA-Z0-9\s.,()%/-]+$/.test(val)) {
      safeParts.push(`${prop}: ${val}`);
    }
  }
  return safeParts.join("; ");
}

/**
 * Pure-JS SSR-and-client-identical rich HTML sanitizer for article blocks.
 * Preserves safe inline formatting and SEO anchor attributes (`href`, `rel`, `target`, `title`),
 * normalizes contentEditable block wrappers (`<div>`, `<p>`) to `<br />` so paragraphs stay valid,
 * and escapes stray `<`/`>` in plain prose.
 */
export function sanitizeRichHtml(input: unknown): string {
  if (input === null || input === undefined) return "";
  let html = String(input);
  if (!html) return "";

  // Strip dangerous tags and their inner contents
  html = html.replace(
    /<(script|style|iframe|object|embed|svg|math|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,
    ""
  );

  const tagRegex = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let result = "";
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(html)) !== null) {
    if (match.index > lastIndex) {
      result += escapeTextSegment(html.slice(lastIndex, match.index));
    }
    lastIndex = tagRegex.lastIndex;

    const fullTag = match[0];
    const isClosing = fullTag.startsWith("</");
    const tag = match[1].toLowerCase();
    const attrStr = match[2] || "";

    if (!KNOWN_HTML_TAGS.has(tag)) {
      // Unknown pseudo-tag like Vector<String> in plain prose: preserve as escaped text
      result += escapeTextSegment(fullTag);
      continue;
    }

    if (tag === "br") {
      if (!isClosing) {
        result += "<br />";
      }
      continue;
    }

    if (tag === "p" || tag === "div") {
      if (!isClosing && result.trim().length > 0 && !result.endsWith("<br />")) {
        result += "<br />";
      }
      continue;
    }

    if (!ALLOWED_INLINE_TAGS.has(tag)) {
      // Strip disallowed known HTML tags while keeping inner text
      continue;
    }

    if (isClosing) {
      result += `</${tag}>`;
      continue;
    }

    if (tag === "a") {
      const attrs = parseTagAttributes(attrStr);
      const safeHref = normalizeLinkUrl(attrs.href || "");
      const outAttrs: string[] = [];

      if (safeHref) {
        outAttrs.push(`href="${escapeAttr(safeHref)}"`);
      }

      const safeTarget = attrs.target === "_blank" ? "_blank" : attrs.target === "_self" ? "_self" : "";
      if (safeTarget) {
        outAttrs.push(`target="${safeTarget}"`);
      }

      const relTokens = (attrs.rel || "")
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => ALLOWED_REL_TOKENS.has(t));
      if (safeTarget === "_blank" && !relTokens.includes("noopener")) {
        relTokens.push("noopener");
      }
      const uniqueRel = Array.from(new Set(relTokens));
      if (uniqueRel.length > 0) {
        outAttrs.push(`rel="${escapeAttr(uniqueRel.join(" "))}"`);
      }

      if (attrs.title) {
        outAttrs.push(`title="${escapeAttr(attrs.title)}"`);
      }

      result += outAttrs.length > 0 ? `<a ${outAttrs.join(" ")}>` : "<a>";
      continue;
    }

    if (tag === "font") {
      const attrs = parseTagAttributes(attrStr);
      const outAttrs: string[] = [];
      if (attrs.size && /^[1-7]$/.test(attrs.size.trim())) {
        outAttrs.push(`size="${attrs.size.trim()}"`);
      }
      if (attrs.color && /^[#a-zA-Z0-9(),.\s]+$/.test(attrs.color.trim())) {
        outAttrs.push(`color="${escapeAttr(attrs.color.trim())}"`);
      }
      result += outAttrs.length > 0 ? `<font ${outAttrs.join(" ")}>` : "<font>";
      continue;
    }

    if (tag === "span") {
      const attrs = parseTagAttributes(attrStr);
      const safeStyle = attrs.style ? sanitizeInlineStyle(attrs.style) : "";
      result += safeStyle ? `<span style="${escapeAttr(safeStyle)}">` : "<span>";
      continue;
    }

    result += `<${tag}>`;
  }

  if (lastIndex < html.length) {
    result += escapeTextSegment(html.slice(lastIndex));
  }

  return result;
}

export function stripHtmlToText(input: unknown): string {
  if (input === null || input === undefined) return "";
  const stripped = String(input)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(div|p|li)>/gi, " ")
    .replace(/<[^>]*>?/gm, "");
  return decodeHtmlEntities(stripped).replace(/\s+/g, " ").trim();
}

function collectAnchorsFromHtml(
  html: string,
  blockId: string,
  blockType: string,
  fieldKey: string,
  out: ExtractedArticleLink[]
) {
  if (!html || !html.includes("<a")) return;
  const anchorRegex = /<a\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = anchorRegex.exec(html)) !== null) {
    const attrs = parseTagAttributes(match[1] || "");
    const href = attrs.href || "";
    const rel = attrs.rel || "";
    const target = attrs.target || "";
    const text = stripHtmlToText(match[2] || "") || href;
    out.push({
      id: `${blockId}:${fieldKey}:${idx}`,
      blockId,
      blockType,
      fieldKey,
      indexInField: idx++,
      href,
      text,
      rel,
      target,
      badge: getLinkSeoBadge(rel, href),
    });
  }
}

export function extractLinksFromBlocks(blocks: ContentBlock[]): ExtractedArticleLink[] {
  const links: ExtractedArticleLink[] = [];
  for (const block of blocks || []) {
    if (typeof block.content === "string") {
      collectAnchorsFromHtml(block.content, block.id, block.type, "content", links);
    }
    if (Array.isArray(block.metadata?.items)) {
      block.metadata!.items.forEach((item, i) => {
        if (typeof item === "string") {
          collectAnchorsFromHtml(item, block.id, block.type, `item-${i}`, links);
        }
      });
    }
    if (Array.isArray(block.metadata?.questions)) {
      block.metadata!.questions.forEach((faq, i) => {
        if (typeof faq?.answer === "string") {
          collectAnchorsFromHtml(faq.answer, block.id, block.type, `faq-answer-${i}`, links);
        }
      });
    }
    if (block.type === "cta_block" && block.metadata?.url) {
      const href = block.metadata.url;
      const rel = block.metadata.rel || "";
      const target = block.metadata.target || "";
      links.push({
        id: `${block.id}:cta-url`,
        blockId: block.id,
        blockType: "cta_block",
        fieldKey: "cta-url",
        indexInField: 0,
        href,
        text: block.metadata.buttonText || block.metadata.title || href,
        rel,
        target,
        badge: getLinkSeoBadge(rel, href),
      });
    }
  }
  return links;
}
