"use client";

import React, { useEffect, useRef } from "react";
import {
  LinkConfig,
  buildRelAttribute,
  escapeHtml,
  normalizeLinkUrl,
  sanitizeRichHtml,
} from "@/lib/richText";

export interface LinkSelectionContext {
  blockId: string;
  fieldKey: string;
  rootEl: HTMLElement;
  range: Range | null;
  anchorEl: HTMLAnchorElement | null;
  selectedText: string;
  initialHref?: string;
  initialRel?: string;
  initialTarget?: string;
  initialTitle?: string;
}

export function findEnclosingAnchor(
  node: Node | null,
  rootEl: HTMLElement
): HTMLAnchorElement | null {
  let curr: Node | null = node;
  while (curr && curr !== rootEl) {
    if (curr.nodeType === Node.ELEMENT_NODE && (curr as HTMLElement).tagName === "A") {
      return curr as HTMLAnchorElement;
    }
    curr = curr.parentNode;
  }
  return null;
}

export function captureLinkContextFromSelection(
  fallbackRootEl?: HTMLElement | null
): LinkSelectionContext | null {
  if (typeof window === "undefined") return null;
  const sel = window.getSelection();

  let rootEl: HTMLElement | null = null;
  let range: Range | null = null;
  let anchorEl: HTMLAnchorElement | null = null;
  let selectedText = "";

  if (sel && sel.rangeCount > 0) {
    const r = sel.getRangeAt(0);
    const startEl =
      r.startContainer.nodeType === Node.ELEMENT_NODE
        ? (r.startContainer as HTMLElement)
        : r.startContainer.parentElement;

    const editable = startEl?.closest?.('[data-rich-editable="true"]') as HTMLElement | null;
    if (editable && (!fallbackRootEl || editable === fallbackRootEl)) {
      rootEl = editable;
      range = r.cloneRange();
      anchorEl = findEnclosingAnchor(r.commonAncestorContainer, rootEl);
      if (!anchorEl) {
        anchorEl = findEnclosingAnchor(r.startContainer, rootEl);
      }
      if (!anchorEl && !r.collapsed) {
        // Check if selection covers an anchor element directly
        const anchors = Array.from(rootEl.querySelectorAll("a"));
        for (const a of anchors) {
          if (sel.containsNode(a, true)) {
            anchorEl = a;
            break;
          }
        }
      }
      selectedText =
        !r.collapsed && sel.toString()
          ? sel.toString()
          : anchorEl
            ? anchorEl.textContent || ""
            : "";
    }
  }

  if (!rootEl && fallbackRootEl) {
    rootEl = fallbackRootEl;
  }

  if (!rootEl) return null;

  const blockId = rootEl.dataset.blockId || "";
  const fieldKey = rootEl.dataset.fieldKey || "content";

  return {
    blockId,
    fieldKey,
    rootEl,
    range,
    anchorEl,
    selectedText,
    initialHref: anchorEl?.getAttribute("href") || "",
    initialRel: anchorEl?.getAttribute("rel") || "",
    initialTarget: anchorEl?.getAttribute("target") || "",
    initialTitle: anchorEl?.getAttribute("title") || "",
  };
}

function unwrapNestedAnchors(fragment: DocumentFragment) {
  const nested = Array.from(fragment.querySelectorAll("a"));
  for (const a of nested) {
    const parent = a.parentNode;
    if (!parent) continue;
    while (a.firstChild) {
      parent.insertBefore(a.firstChild, a);
    }
    parent.removeChild(a);
  }
}

function placeCaretAfterNode(node: Node, ensureTrailingSpace: boolean) {
  const sel = window.getSelection();
  if (!sel) return;

  let targetNode: Node = node;
  let offset = 0;

  if (ensureTrailingSpace) {
    const next = node.nextSibling;
    const nextStartsWithSpace =
      next &&
      next.nodeType === Node.TEXT_NODE &&
      /^[\s.,;:!?)]/.test(next.textContent || "");

    if (!nextStartsWithSpace) {
      const spaceNode = document.createTextNode(" ");
      node.parentNode?.insertBefore(spaceNode, node.nextSibling);
      targetNode = spaceNode;
      offset = 1;
    } else if (next && next.nodeType === Node.TEXT_NODE) {
      targetNode = next;
      offset = 1;
    }
  }

  const range = document.createRange();
  if (targetNode === node) {
    range.setStartAfter(node);
    range.collapse(true);
  } else {
    range.setStart(targetNode, offset);
    range.collapse(true);
  }
  sel.removeAllRanges();
  sel.addRange(range);
}

/**
 * Applies or updates a link on a captured DOM context and returns the updated innerHTML.
 */
export function applyLinkToContext(
  ctx: LinkSelectionContext,
  config: LinkConfig
): string | null {
  const safeHref = normalizeLinkUrl(config.href);
  if (!safeHref || !ctx.rootEl) return null;

  const rel = buildRelAttribute({
    nofollow: config.nofollow,
    sponsored: config.sponsored,
    ugc: config.ugc,
    openInNewTab: config.openInNewTab,
  });

  // Case 1: Editing an existing <a> tag
  if (ctx.anchorEl && ctx.rootEl.contains(ctx.anchorEl)) {
    const a = ctx.anchorEl;
    a.setAttribute("href", safeHref);
    if (rel) a.setAttribute("rel", rel);
    else a.removeAttribute("rel");

    if (config.openInNewTab) a.setAttribute("target", "_blank");
    else a.removeAttribute("target");

    if (config.title?.trim()) a.setAttribute("title", config.title.trim());
    else a.removeAttribute("title");

    if (config.text.trim() && config.text !== (a.textContent || "")) {
      a.textContent = config.text.trim();
    }

    ctx.rootEl.focus();
    placeCaretAfterNode(a, false);
    return ctx.rootEl.innerHTML;
  }

  // Case 2: Inserting/wrapping at a saved DOM Range inside rootEl
  if (ctx.range && ctx.rootEl.contains(ctx.range.commonAncestorContainer)) {
    const a = document.createElement("a");
    a.setAttribute("href", safeHref);
    if (rel) a.setAttribute("rel", rel);
    if (config.openInNewTab) a.setAttribute("target", "_blank");
    if (config.title?.trim()) a.setAttribute("title", config.title.trim());

    const range = ctx.range.cloneRange();

    if (!range.collapsed) {
      if (config.text === ctx.selectedText) {
        const frag = range.extractContents();
        unwrapNestedAnchors(frag);
        a.appendChild(frag);
      } else {
        range.deleteContents();
        a.textContent = config.text.trim() || safeHref;
      }
      range.insertNode(a);
      ctx.rootEl.focus();
      placeCaretAfterNode(a, false);
    } else {
      a.textContent = config.text.trim() || safeHref;
      range.insertNode(a);
      ctx.rootEl.focus();
      placeCaretAfterNode(a, true);
    }

    ctx.rootEl.normalize();
    return ctx.rootEl.innerHTML;
  }

  // Case 3: Fallback append to rootEl
  const a = document.createElement("a");
  a.setAttribute("href", safeHref);
  if (rel) a.setAttribute("rel", rel);
  if (config.openInNewTab) a.setAttribute("target", "_blank");
  if (config.title?.trim()) a.setAttribute("title", config.title.trim());
  a.textContent = config.text.trim() || safeHref;

  const existingText = (ctx.rootEl.textContent || "").trim();
  if (existingText === "Start typing..." || existingText === "") {
    ctx.rootEl.innerHTML = "";
  } else if (!/\s$/.test(ctx.rootEl.textContent || "")) {
    ctx.rootEl.appendChild(document.createTextNode(" "));
  }
  ctx.rootEl.appendChild(a);
  ctx.rootEl.focus();
  placeCaretAfterNode(a, true);
  return ctx.rootEl.innerHTML;
}

export function unlinkContext(ctx: LinkSelectionContext): string | null {
  if (!ctx.rootEl) return null;

  if (ctx.anchorEl && ctx.rootEl.contains(ctx.anchorEl)) {
    const a = ctx.anchorEl;
    const parent = a.parentNode;
    if (!parent) return null;
    const lastInserted = a.lastChild;
    while (a.firstChild) {
      parent.insertBefore(a.firstChild, a);
    }
    parent.removeChild(a);
    ctx.rootEl.normalize();
    if (lastInserted) {
      placeCaretAfterNode(lastInserted, false);
    }
    return ctx.rootEl.innerHTML;
  }

  if (ctx.range && !ctx.range.collapsed && ctx.rootEl.contains(ctx.range.commonAncestorContainer)) {
    const sel = window.getSelection();
    const anchors = Array.from(ctx.rootEl.querySelectorAll("a"));
    let changed = false;
    for (const a of anchors) {
      if (ctx.range.intersectsNode(a) || sel?.containsNode(a, true)) {
        const parent = a.parentNode;
        if (!parent) continue;
        while (a.firstChild) {
          parent.insertBefore(a.firstChild, a);
        }
        parent.removeChild(a);
        changed = true;
      }
    }
    if (changed) {
      ctx.rootEl.normalize();
      return ctx.rootEl.innerHTML;
    }
  }

  return null;
}

export function buildAnchorHtml(config: LinkConfig): string {
  const safeHref = normalizeLinkUrl(config.href);
  if (!safeHref) return escapeHtml(config.text);
  const rel = buildRelAttribute({
    nofollow: config.nofollow,
    sponsored: config.sponsored,
    ugc: config.ugc,
    openInNewTab: config.openInNewTab,
  });
  const attrs = [`href="${escapeHtml(safeHref)}"`];
  if (config.openInNewTab) attrs.push(`target="_blank"`);
  if (rel) attrs.push(`rel="${escapeHtml(rel)}"`);
  if (config.title?.trim()) attrs.push(`title="${escapeHtml(config.title.trim())}"`);
  return `<a ${attrs.join(" ")}>${escapeHtml(config.text.trim() || safeHref)}</a>`;
}

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  onFocus?: () => void;
  onBlur?: (html: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLElement>) => void;
  onEnterPress?: () => void;
  onOpenLinkModal?: (ctx: LinkSelectionContext) => void;
  onSelectionCapture?: (ctx: LinkSelectionContext | null) => void;
  tagName?: "div" | "p" | "blockquote" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  disabled?: boolean;
  blockId: string;
  fieldKey?: string;
  singleLine?: boolean;
}

export default function RichTextEditor({
  value,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  onEnterPress,
  onOpenLinkModal,
  onSelectionCapture,
  tagName = "div",
  className = "",
  style,
  placeholder,
  disabled = false,
  blockId,
  fieldKey = "content",
  singleLine = false,
}: RichTextEditorProps) {
  const elRef = useRef<HTMLElement | null>(null);
  const isFocusedRef = useRef(false);
  const lastEmittedRef = useRef<string>(value || "");

  useEffect(() => {
    if (disabled) return;
    const el = elRef.current;
    if (!el) return;

    const normalized = value || "";
    // Only overwrite DOM from props when editor is not actively focused,
    // preventing cursor resets during typing.
    if (!isFocusedRef.current && el.innerHTML !== normalized) {
      el.innerHTML = normalized;
      lastEmittedRef.current = normalized;
    }
  }, [value, disabled, tagName]);

  const Tag = tagName;

  if (disabled) {
    return (
      <Tag
        className={className}
        style={style}
        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(value || "") }}
      />
    );
  }

  const handleCapture = (el: HTMLElement | null) => {
    if (!el || !onSelectionCapture) return;
    const ctx = captureLinkContextFromSelection(el);
    if (ctx) onSelectionCapture(ctx);
  };

  return (
    <Tag
      ref={elRef as React.RefObject<never>}
      contentEditable
      suppressContentEditableWarning
      data-rich-editable="true"
      data-block-id={blockId}
      data-field-key={fieldKey}
      data-placeholder={placeholder || ""}
      className={`${className} cms-rich-editor`}
      style={style}
      onFocus={(e: React.FocusEvent<HTMLElement>) => {
        isFocusedRef.current = true;
        onFocus?.();
        handleCapture(e.currentTarget);
      }}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        isFocusedRef.current = false;
        const html = e.currentTarget.innerHTML;
        lastEmittedRef.current = html;
        onBlur?.(html);
      }}
      onInput={(e: React.FormEvent<HTMLElement>) => {
        const html = e.currentTarget.innerHTML;
        lastEmittedRef.current = html;
        onChange(html);
        handleCapture(e.currentTarget);
      }}
      onMouseUp={(e: React.MouseEvent<HTMLElement>) => {
        handleCapture(e.currentTarget);
      }}
      onKeyUp={(e: React.KeyboardEvent<HTMLElement>) => {
        handleCapture(e.currentTarget);
      }}
      onClick={(e: React.MouseEvent<HTMLElement>) => {
        const targetAnchor = (e.target as HTMLElement)?.closest?.("a");
        if (targetAnchor) {
          e.preventDefault();
        }
        handleCapture(e.currentTarget);
      }}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          const ctx = captureLinkContextFromSelection(e.currentTarget);
          if (ctx && onOpenLinkModal) {
            onOpenLinkModal(ctx);
          }
          return;
        }
        if (singleLine && e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          onEnterPress?.();
          return;
        }
        onKeyDown?.(e);
      }}
    />
  );
}
