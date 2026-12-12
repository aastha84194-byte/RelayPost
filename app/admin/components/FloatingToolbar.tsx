"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Bold, Italic, Link as LinkIcon, Type,
  ChevronDown, Sparkles, ExternalLink, Unlink, Edit2
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getLinkSeoBadge, normalizeLinkUrl } from "@/lib/richText";
import {
  LinkSelectionContext,
  captureLinkContextFromSelection,
  findEnclosingAnchor,
} from "./RichTextEditor";

interface FloatingToolbarProps {
  onFormat: (command: string, value?: string) => void;
  onAIRewrite: (intent: string) => void;
  onOpenLinkModal: (ctx: LinkSelectionContext) => void;
  onUnlink: (ctx: LinkSelectionContext) => void;
  disabled?: boolean;
}

const FONT_SIZES = [
  { label: "Small", value: "2" },
  { label: "Normal", value: "3" },
  { label: "Large", value: "5" },
  { label: "Title", value: "7" },
];

export default function FloatingToolbar({
  onFormat,
  onAIRewrite,
  onOpenLinkModal,
  onUnlink,
  disabled = false,
}: FloatingToolbarProps) {
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [mode, setMode] = useState<"hidden" | "selection" | "link-inspector">("hidden");
  const [showSizes, setShowSizes] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [inspectedAnchor, setInspectedAnchor] = useState<{
    href: string;
    rel: string;
    target: string;
  } | null>(null);

  const updatePosition = useCallback(() => {
    if (disabled) {
      setMode("hidden");
      setShowSizes(false);
      return;
    }

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      setMode("hidden");
      setShowSizes(false);
      return;
    }

    const range = sel.getRangeAt(0);
    const startEl =
      range.startContainer.nodeType === Node.ELEMENT_NODE
        ? (range.startContainer as HTMLElement)
        : range.startContainer.parentElement;

    const editable = startEl?.closest?.('[data-rich-editable="true"]') as HTMLElement | null;
    if (!editable) {
      setMode("hidden");
      setShowSizes(false);
      return;
    }

    const enclosingAnchor =
      findEnclosingAnchor(range.commonAncestorContainer, editable) ||
      findEnclosingAnchor(range.startContainer, editable);

    // Collapsed caret inside an existing <a> tag -> show Link Inspector bar
    if (sel.isCollapsed || !sel.toString().trim()) {
      if (enclosingAnchor) {
        const rect = enclosingAnchor.getBoundingClientRect();
        setPosition({
          top: Math.max(12, rect.top - 52),
          left: Math.min(window.innerWidth - 180, Math.max(180, rect.left + rect.width / 2)),
        });
        setInspectedAnchor({
          href: enclosingAnchor.getAttribute("href") || "",
          rel: enclosingAnchor.getAttribute("rel") || "",
          target: enclosingAnchor.getAttribute("target") || "",
        });
        setMode("link-inspector");
        setShowSizes(false);
        return;
      }

      setMode("hidden");
      setShowSizes(false);
      return;
    }

    // Non-collapsed text selection -> show full formatting toolbar
    const rect = range.getBoundingClientRect();
    setPosition({
      top: Math.max(12, rect.top - 60),
      left: Math.min(window.innerWidth - 200, Math.max(200, rect.left + rect.width / 2)),
    });
    setInspectedAnchor(
      enclosingAnchor
        ? {
            href: enclosingAnchor.getAttribute("href") || "",
            rel: enclosingAnchor.getAttribute("rel") || "",
            target: enclosingAnchor.getAttribute("target") || "",
          }
        : null
    );
    setMode("selection");
  }, [disabled]);

  useEffect(() => {
    const handleEvents = (e: Event) => {
      const toolbar = document.getElementById("floating-toolbar");
      if (toolbar && e.target && toolbar.contains(e.target as Node)) return;
      requestAnimationFrame(updatePosition);
    };

    document.addEventListener("mouseup", handleEvents);
    document.addEventListener("keyup", handleEvents);
    document.addEventListener("selectionchange", handleEvents);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      document.removeEventListener("mouseup", handleEvents);
      document.removeEventListener("keyup", handleEvents);
      document.removeEventListener("selectionchange", handleEvents);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [updatePosition]);

  const handleAIRewrite = async (intent: string) => {
    setIsAiLoading(true);
    await onAIRewrite(intent);
    setIsAiLoading(false);
  };

  if (mode === "hidden" || disabled) return null;

  const badge = inspectedAnchor
    ? getLinkSeoBadge(inspectedAnchor.rel, inspectedAnchor.href)
    : null;

  return (
    <AnimatePresence>
      <motion.div
        id="floating-toolbar"
        initial={{ opacity: 0, y: 10, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.94 }}
        style={{
          position: "fixed",
          top: position.top,
          left: position.left,
          transform: "translateX(-50%)",
        }}
        className="z-[180] flex items-center bg-slate-900 text-white rounded-2xl shadow-2xl p-1.5 border border-white/10 backdrop-blur-md"
      >
        {mode === "link-inspector" && inspectedAnchor ? (
          <div className="flex items-center gap-2 px-2 py-0.5 max-w-[460px]">
            {badge && (
              <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider border ${badge.badgeClass}`}>
                {badge.shortLabel}
              </span>
            )}
            <span className="text-xs font-mono text-slate-300 truncate max-w-[180px]" title={inspectedAnchor.href}>
              {inspectedAnchor.href}
            </span>
            <div className="w-px h-5 bg-white/15" />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const ctx = captureLinkContextFromSelection();
                if (ctx) onOpenLinkModal(ctx);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-wider text-indigo-300 transition-colors"
              title="Edit Link"
            >
              <Edit2 size={12} /> Edit
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const safe = normalizeLinkUrl(inspectedAnchor.href);
                if (safe) window.open(safe, "_blank", "noopener");
              }}
              className="p-1.5 hover:bg-white/10 rounded-lg text-slate-300 hover:text-white transition-colors"
              title="Open URL in new tab"
            >
              <ExternalLink size={13} />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const ctx = captureLinkContextFromSelection();
                if (ctx) {
                  onUnlink(ctx);
                  setMode("hidden");
                }
              }}
              className="p-1.5 hover:bg-rose-500/20 rounded-lg text-rose-400 hover:text-rose-300 transition-colors"
              title="Remove Link"
            >
              <Unlink size={13} />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1 px-1">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onFormat("bold")}
                className="p-2 hover:bg-white/10 rounded-xl transition-all"
                title="Bold"
              >
                <Bold size={16} className="text-white" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onFormat("italic")}
                className="p-2 hover:bg-white/10 rounded-xl transition-all"
                title="Italic"
              >
                <Italic size={16} className="text-white" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  const ctx = captureLinkContextFromSelection();
                  if (ctx) onOpenLinkModal(ctx);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl transition-all ${
                  inspectedAnchor
                    ? "bg-indigo-600 text-white"
                    : "hover:bg-white/10 text-white"
                }`}
                title="Insert / Edit Link (Ctrl+K)"
              >
                <LinkIcon size={15} />
                <span className="text-[10px] font-black uppercase tracking-wider">
                  {inspectedAnchor ? "Edit Link" : "Link"}
                </span>
              </button>
              {inspectedAnchor && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const ctx = captureLinkContextFromSelection();
                    if (ctx) {
                      onUnlink(ctx);
                      setMode("hidden");
                    }
                  }}
                  className="p-2 hover:bg-rose-500/20 rounded-xl text-rose-400 transition-all"
                  title="Remove Link"
                >
                  <Unlink size={15} />
                </button>
              )}
            </div>

            <div className="w-px h-6 bg-white/10 mx-1" />

            <div className="flex items-center gap-1 px-1 relative">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setShowSizes(!showSizes)}
                className="flex items-center gap-2 px-3 py-2 hover:bg-white/10 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest text-slate-300"
              >
                <Type size={14} /> Size <ChevronDown size={10} />
              </button>

              {showSizes && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="absolute bottom-full mb-3 left-0 bg-slate-900 border border-white/10 rounded-xl overflow-hidden shadow-2xl min-w-[100px]"
                >
                  {FONT_SIZES.map((s) => (
                    <button
                      type="button"
                      key={s.value}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onFormat("fontSize", s.value);
                        setShowSizes(false);
                      }}
                      className="w-full text-left px-4 py-2 text-[10px] font-black uppercase hover:bg-indigo-600 transition-colors"
                    >
                      {s.label}
                    </button>
                  ))}
                </motion.div>
              )}

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleAIRewrite("professional")}
                disabled={isAiLoading}
                className="flex items-center gap-2 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest text-white shadow-lg shadow-indigo-500/20 disabled:opacity-50"
              >
                <Sparkles size={14} className={isAiLoading ? "animate-spin" : ""} />
                {isAiLoading ? "Intellectualizing..." : "AI Rewrite"}
              </button>
            </div>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
