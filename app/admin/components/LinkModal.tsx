"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X, Link as LinkIcon, Search, ExternalLink, ShieldCheck,
  Sparkles, Trash2, Check, Globe, Newspaper, FileText, Loader2
} from "lucide-react";
import { motion } from "framer-motion";
import { API_BASE, NEWS_API_BASE } from "@/lib/config";
import {
  LinkConfig,
  LinkPreset,
  buildRelAttribute,
  getArticleCanonicalPath,
  isExternalUrl,
  normalizeLinkUrl,
  parseLinkAttributes,
} from "@/lib/richText";

interface RawArticleItem {
  id: string | number;
  title: string;
  slug: string;
  category_name?: string | null;
  excerpt?: string | null;
}

interface RawNewsItem {
  id: string | number;
  title: string;
  slug?: string;
  category?: string | null;
  description?: string | null;
}

interface RelatedCandidate {
  id: string | number;
  title: string;
  slug: string;
  category_name?: string | null;
  excerpt?: string | null;
  isNews?: boolean;
}

interface LinkModalProps {
  open: boolean;
  isEditingExisting?: boolean;
  initialHref?: string;
  initialText?: string;
  initialRel?: string;
  initialTarget?: string;
  initialTitle?: string;
  suggestedLinks?: RelatedCandidate[];
  currentArticleId?: string;
  onClose: () => void;
  onApply: (config: LinkConfig) => void;
  onRemove?: () => void;
}

const PRESET_CARDS: {
  id: LinkPreset;
  label: string;
  badge: string;
  desc: string;
  activeClass: string;
}[] = [
  {
    id: "dofollow",
    label: "Dofollow",
    badge: "SEO Equity",
    desc: "Standard editorial or paid dofollow link. Passes PageRank.",
    activeClass: "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20",
  },
  {
    id: "nofollow",
    label: "Nofollow",
    badge: 'rel="nofollow"',
    desc: "Tells search engines not to pass ranking credit.",
    activeClass: "border-rose-500 bg-rose-50 text-rose-900 ring-2 ring-rose-500/20",
  },
  {
    id: "sponsored",
    label: "Sponsored",
    badge: 'rel="sponsored nofollow"',
    desc: "Google-compliant attribute for paid/sponsored placements.",
    activeClass: "border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-500/20",
  },
  {
    id: "ugc",
    label: "UGC",
    badge: 'rel="ugc nofollow"',
    desc: "For user-generated, forum, or community contributed links.",
    activeClass: "border-violet-500 bg-violet-50 text-violet-900 ring-2 ring-violet-500/20",
  },
];

export default function LinkModal({
  open,
  isEditingExisting = false,
  initialHref = "",
  initialText = "",
  initialRel = "",
  initialTarget = "",
  initialTitle = "",
  suggestedLinks = [],
  currentArticleId,
  onClose,
  onApply,
  onRemove,
}: LinkModalProps) {
  const [sourceTab, setSourceTab] = useState<"url" | "related">("url");
  const [href, setHref] = useState("");
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [preset, setPreset] = useState<LinkPreset>("dofollow");
  const [nofollow, setNofollow] = useState(false);
  const [sponsored, setSponsored] = useState(false);
  const [ugc, setUgc] = useState(false);
  const [openInNewTab, setOpenInNewTab] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<RelatedCandidate[]>([]);
  const [recentArticles, setRecentArticles] = useState<RelatedCandidate[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Sync state whenever modal opens with new context
  useEffect(() => {
    if (!open) return;
    const parsed = parseLinkAttributes(initialHref, initialRel, initialTarget, initialText, initialTitle);
    setHref(parsed.href);
    setText(parsed.text);
    setTitle(parsed.title || "");
    setPreset(parsed.preset);
    setNofollow(parsed.nofollow);
    setSponsored(parsed.sponsored);
    setUgc(parsed.ugc);
    setOpenInNewTab(
      initialHref
        ? initialTarget === "_blank" || (initialTarget === "" && isExternalUrl(initialHref))
        : true
    );
    setSourceTab("url");
    setSearchQuery("");
  }, [open, initialHref, initialRel, initialTarget, initialText, initialTitle]);

  // Load recent published articles for Related Links tab
  useEffect(() => {
    if (!open || sourceTab !== "related") return;
    let cancelled = false;
    const loadRecent = async () => {
      try {
        const res = await fetch(`${API_BASE}/public/articles?limit=12`);
        if (res.ok && !cancelled) {
          const data: unknown = await res.json();
          if (Array.isArray(data)) {
            setRecentArticles(
              (data as RawArticleItem[])
                .filter((a) => String(a.id) !== String(currentArticleId))
                .map((a) => ({
                  id: a.id,
                  title: a.title,
                  slug: a.slug,
                  category_name: a.category_name,
                  excerpt: a.excerpt,
                  isNews: false,
                }))
            );
          }
        }
      } catch (e) {
        console.error("Failed to fetch recent articles for link picker", e);
      }
    };
    loadRecent();
    return () => {
      cancelled = true;
    };
  }, [open, sourceTab, currentArticleId]);

  // Debounced live search across articles & news
  useEffect(() => {
    if (!open || sourceTab !== "related") return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const [artRes, newsRes] = await Promise.all([
          fetch(`${API_BASE}/public/articles/search?q=${encodeURIComponent(q)}&limit=10`).catch(() => null),
          fetch(`${NEWS_API_BASE}/live?search=${encodeURIComponent(q)}&limit=6`).catch(() => null),
        ]);

        const combined: RelatedCandidate[] = [];
        if (artRes && artRes.ok) {
          const arts: unknown = await artRes.json();
          if (Array.isArray(arts)) {
            (arts as RawArticleItem[]).forEach((a) => {
              if (String(a.id) !== String(currentArticleId)) {
                combined.push({
                  id: a.id,
                  title: a.title,
                  slug: a.slug,
                  category_name: a.category_name,
                  excerpt: a.excerpt,
                  isNews: false,
                });
              }
            });
          }
        }
        if (newsRes && newsRes.ok) {
          const news: unknown = await newsRes.json();
          if (Array.isArray(news)) {
            (news as RawNewsItem[]).forEach((n) => {
              if (n.slug) {
                combined.push({
                  id: `news-${n.id}`,
                  title: n.title,
                  slug: n.slug,
                  category_name: n.category || "Live News",
                  excerpt: n.description,
                  isNews: true,
                });
              }
            });
          }
        }
        if (!cancelled) setSearchResults(combined);
      } catch (e) {
        console.error("Related link search error", e);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, sourceTab, searchQuery, currentArticleId]);

  const applyPreset = (nextPreset: LinkPreset) => {
    setPreset(nextPreset);
    if (nextPreset === "dofollow") {
      setNofollow(false);
      setSponsored(false);
      setUgc(false);
    } else if (nextPreset === "nofollow") {
      setNofollow(true);
      setSponsored(false);
      setUgc(false);
    } else if (nextPreset === "sponsored") {
      setNofollow(true);
      setSponsored(true);
      setUgc(false);
    } else if (nextPreset === "ugc") {
      setNofollow(true);
      setSponsored(false);
      setUgc(true);
    }
  };

  const handleToggleAttr = (attr: "nofollow" | "sponsored" | "ugc", checked: boolean) => {
    const nextNofollow = attr === "nofollow" ? checked : nofollow;
    const nextSponsored = attr === "sponsored" ? checked : sponsored;
    const nextUgc = attr === "ugc" ? checked : ugc;

    setNofollow(nextNofollow);
    setSponsored(nextSponsored);
    setUgc(nextUgc);

    if (nextSponsored) setPreset("sponsored");
    else if (nextUgc) setPreset("ugc");
    else if (nextNofollow) setPreset("nofollow");
    else setPreset("dofollow");
  };

  const handlePickRelated = (item: RelatedCandidate) => {
    const canonical = getArticleCanonicalPath(item);
    setHref(canonical);
    if (!text.trim()) {
      setText(item.title);
    }
    applyPreset("dofollow");
    setOpenInNewTab(false);
    setSourceTab("url");
  };

  const normalizedHref = useMemo(() => normalizeLinkUrl(href), [href]);
  const generatedRel = useMemo(
    () => buildRelAttribute({ nofollow, sponsored, ugc, openInNewTab }),
    [nofollow, sponsored, ugc, openInNewTab]
  );

  const displayedRelated = useMemo(() => {
    if (searchQuery.trim()) return searchResults;
    const merged: RelatedCandidate[] = [];
    const seen = new Set<string>();
    for (const item of [...suggestedLinks, ...recentArticles]) {
      const key = `${item.isNews ? "n" : "a"}-${item.slug}`;
      if (!seen.has(key) && item.slug) {
        seen.add(key);
        merged.push(item);
      }
    }
    return merged;
  }, [searchQuery, searchResults, suggestedLinks, recentArticles]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!normalizedHref) return;
    onApply({
      href: normalizedHref,
      text: text.trim() || normalizedHref,
      preset,
      nofollow,
      sponsored,
      ugc,
      openInNewTab,
      title: title.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-[2rem] shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-200">
              <LinkIcon size={18} />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                {isEditingExisting ? "Edit Link & SEO Attributes" : "Insert Link in Text"}
              </h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Dofollow · Nofollow · Sponsored · Related Articles
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Source Mode Switcher */}
        <div className="px-6 pt-4 pb-2 border-b border-slate-100 flex gap-2 bg-white">
          <button
            type="button"
            onClick={() => setSourceTab("url")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
              sourceTab === "url"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-100"
                : "bg-slate-100 text-slate-500 hover:text-slate-800"
            }`}
          >
            <Globe size={13} /> External / Custom URL
          </button>
          <button
            type="button"
            onClick={() => setSourceTab("related")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
              sourceTab === "related"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-100"
                : "bg-slate-100 text-slate-500 hover:text-slate-800"
            }`}
          >
            <Sparkles size={13} /> Related Articles & News
          </button>
        </div>

        {sourceTab === "url" ? (
          <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
            {/* Anchor Text + URL */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 block">
                  Anchor Text
                </label>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="e.g. Acme Cloud Platform"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 block">
                  Destination URL *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={href}
                  onChange={(e) => {
                    const next = e.target.value;
                    setHref(next);
                    if (!isEditingExisting && next.startsWith("/")) {
                      setOpenInNewTab(false);
                    }
                  }}
                  placeholder="https://partner.com/offer or /technology/..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Link Type Presets (Helpful for Sponsored Posts & SEO) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                  <ShieldCheck size={13} className="text-indigo-600" />
                  SEO Link Type (Sponsored / Editorial)
                </label>
                <span className="text-[10px] font-bold text-slate-400">
                  Choose crawler directive
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PRESET_CARDS.map((card) => {
                  const active = preset === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => applyPreset(card.id)}
                      className={`p-3 rounded-2xl border text-left transition-all ${
                        active
                          ? card.activeClass
                          : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-black">{card.label}</span>
                        {active && <Check size={13} />}
                      </div>
                      <p className="text-[9px] font-mono opacity-75 truncate">{card.badge}</p>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-slate-500 font-medium">
                {PRESET_CARDS.find((c) => c.id === preset)?.desc}
              </p>
            </div>

            {/* Fine-grained Attributes & Target */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/70 space-y-3">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={openInNewTab}
                    onChange={(e) => setOpenInNewTab(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Open in new tab <span className="text-[10px] font-mono text-slate-400">(target=&quot;_blank&quot;)</span>
                </label>

                <div className="h-4 w-px bg-slate-200 hidden sm:block" />

                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={nofollow}
                    onChange={(e) => handleToggleAttr("nofollow", e.target.checked)}
                    className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  nofollow
                </label>

                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sponsored}
                    onChange={(e) => handleToggleAttr("sponsored", e.target.checked)}
                    className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                  sponsored
                </label>

                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ugc}
                    onChange={(e) => handleToggleAttr("ugc", e.target.checked)}
                    className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  ugc
                </label>
              </div>

              <div>
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">
                  Optional Tooltip Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Optional hover title attribute..."
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400"
                />
              </div>
            </div>

            {/* Live HTML Output Preview */}
            <div className="p-3 bg-slate-900 text-slate-200 rounded-xl font-mono text-[11px] overflow-x-auto">
              <span className="text-slate-500 mr-2 select-none">HTML:</span>
              <span className="text-emerald-400">
                {`<a href="${normalizedHref || "..."}"${openInNewTab ? ' target="_blank"' : ""}${generatedRel ? ` rel="${generatedRel}"` : ""}${title.trim() ? ` title="${title.trim()}"` : ""}>${text.trim() || normalizedHref || "Anchor"}</a>`}
              </span>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-between pt-2">
              {isEditingExisting && onRemove ? (
                <button
                  type="button"
                  onClick={onRemove}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors"
                >
                  <Trash2 size={14} /> Remove Link
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-slate-500 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!normalizedHref}
                  className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 shadow-lg shadow-indigo-200 transition-all"
                >
                  {isEditingExisting ? "Update Link" : "Insert Link"}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="p-6 overflow-y-auto space-y-4 custom-scrollbar">
            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search published RelayPost articles or live news..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            {isSearching ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                <Loader2 size={24} className="animate-spin text-indigo-500" />
                <span className="text-[10px] font-black uppercase tracking-widest">Searching RelayPost index...</span>
              </div>
            ) : displayedRelated.length > 0 ? (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1 custom-scrollbar">
                {displayedRelated.map((item) => {
                  const path = getArticleCanonicalPath(item);
                  return (
                    <button
                      key={`${item.isNews ? "news" : "art"}-${item.id}-${item.slug}`}
                      type="button"
                      onClick={() => handlePickRelated(item)}
                      className="w-full text-left p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition-all flex items-start justify-between gap-3 group"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                              item.isNews
                                ? "bg-amber-100 text-amber-700"
                                : "bg-indigo-100 text-indigo-700"
                            }`}
                          >
                            {item.isNews ? <Newspaper size={10} /> : <FileText size={10} />}
                            {item.category_name || (item.isNews ? "News" : "Article")}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 truncate">{path}</span>
                        </div>
                        <p className="text-xs font-bold text-slate-800 group-hover:text-indigo-700 line-clamp-1">
                          {item.title}
                        </p>
                        {item.excerpt && (
                          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{item.excerpt}</p>
                        )}
                      </div>
                      <span className="shrink-0 px-3 py-1.5 rounded-lg bg-slate-100 group-hover:bg-indigo-600 group-hover:text-white text-[10px] font-black uppercase tracking-wider text-slate-600 transition-colors flex items-center gap-1">
                        Select <ExternalLink size={11} />
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 text-center space-y-2">
                <p className="text-xs font-bold text-slate-500">No matching articles found.</p>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest">
                  Try another search term or switch to External / Custom URL
                </p>
              </div>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}
