"use client";

import React, { useEffect, useState } from "react";
import { X, Sparkles, Gift } from "lucide-react";
import { useSeason } from "./SeasonalThemeProvider";
import { getNewYearTargetYear } from "@/lib/season";

function getCountdownLabel(now: Date): string | null {
  if (now.getMonth() !== 11 || now.getDate() !== 31) return null;
  const target = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0);
  const diff = Math.max(0, target.getTime() - now.getTime());
  const hrs = String(Math.floor(diff / 3600000)).padStart(2, "0");
  const mins = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
  const secs = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
  return `${hrs}:${mins}:${secs}`;
}

export default function SeasonalBanner() {
  const { season, mounted, bannerDismissed, dismissBanner } = useSeason();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!mounted || season !== "new-year") return;
    const timer = window.setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mounted, season]);

  if (!mounted || season === "none" || bannerDismissed) return null;

  const isChristmas = season === "christmas";
  // `tick` triggers a 1s re-evaluation while mounted on New Year's Eve.
  void tick;
  const now = new Date();
  const targetYear = getNewYearTargetYear(now);
  const countdown = isChristmas ? null : getCountdownLabel(now);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 md:px-8 mt-2 mb-1">
      <div
        role="region"
        aria-label={isChristmas ? "Christmas greeting" : "New Year greeting"}
        className={`relative flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-xs md:text-sm border shadow-sm transition-colors ${
          isChristmas
            ? "bg-gradient-to-r from-[#14532d] via-[#7f1d1d] to-[#14532d] border-amber-300/30 text-amber-50"
            : "bg-gradient-to-r from-[#0f172a] via-[#1e1b18] to-[#0f172a] border-amber-400/35 text-amber-100"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`shrink-0 flex items-center justify-center w-6 h-6 rounded-full ${
              isChristmas
                ? "bg-amber-300/20 text-amber-200"
                : "bg-amber-400/20 text-amber-300"
            }`}
          >
            {isChristmas ? <Gift size={13} /> : <Sparkles size={13} />}
          </span>
          <p className="truncate font-medium tracking-tight">
            {isChristmas ? (
              <>
                <span className="font-bold text-amber-200">Merry Christmas</span>
                <span className="hidden sm:inline text-white/90">
                  {" "}— Warm wishes and clearer perspective from RelayPost.
                </span>
              </>
            ) : countdown ? (
              <>
                <span className="font-bold text-amber-300">Counting down to {targetYear}</span>
                <span className="ml-2 font-mono text-[11px] md:text-xs px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200">
                  {countdown}
                </span>
              </>
            ) : (
              <>
                <span className="font-bold text-amber-300">Happy New Year {targetYear}</span>
                <span className="hidden sm:inline text-slate-200">
                  {" "}— Here&apos;s to sharper insights and meaningful reading ahead.
                </span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Dismiss seasonal greeting"
          className="shrink-0 p-1 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
