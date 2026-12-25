"use client";

import React, { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Gift, PartyPopper, X } from "lucide-react";
import { useSeason } from "./SeasonalThemeProvider";
import { getNewYearTargetYear } from "@/lib/season";

function formatCountdown(targetMs: number, nowMs: number) {
  const diff = Math.max(0, targetMs - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) {
    return `${days}d ${String(hours).padStart(2, "0")}h`;
  }
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, "0")}m`;
  }
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export default function SeasonalCountdownChip() {
  const pathname = usePathname();
  const { season, mounted, bannerDismissed, dismissBanner, fxMode, prefersReducedMotion } = useSeason();
  const [nowMs, setNowMs] = useState<number | null>(null);

  const hiddenRoute =
    pathname === "/checkout" || pathname?.startsWith("/checkout/");

  useEffect(() => {
    if (!mounted || season === "none" || bannerDismissed || hiddenRoute) return;

    const tick = () => setNowMs(Date.now());
    const initTimer = window.setTimeout(tick, 0);
    // Tick fast (1s) in the final 24h for excitement; otherwise every 30s
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(id);
    };
  }, [mounted, season, bannerDismissed, hiddenRoute]);

  const content = useMemo(() => {
    if (nowMs === null || season === "none") return null;
    const now = new Date(nowMs);

    if (season === "new-year") {
      const targetYear = getNewYearTargetYear(now);
      const targetMs = new Date(targetYear, 0, 1, 0, 0, 0).getTime();
      if (now.getMonth() === 11 && nowMs < targetMs) {
        return {
          accent: "gold" as const,
          primary: `${formatCountdown(targetMs, nowMs)}`,
          secondary: `to ${targetYear}`,
        };
      }
      return {
        accent: "gold" as const,
        primary: `Welcome, ${targetYear}`,
        secondary: "Happy New Year",
      };
    }

    // Christmas mode (12-01 .. 12-26)
    const xmasMs = new Date(now.getFullYear(), 11, 25, 0, 0, 0).getTime();
    if (now.getMonth() === 11 && now.getDate() < 25) {
      return {
        accent: "pine" as const,
        primary: `${formatCountdown(xmasMs, nowMs)}`,
        secondary: "to Christmas",
      };
    }
    if (now.getMonth() === 11 && now.getDate() === 25) {
      return {
        accent: "pine" as const,
        primary: "Merry Christmas",
        secondary: "from RelayPost",
      };
    }
    return {
      accent: "pine" as const,
      primary: "Season's Greetings",
      secondary: "from RelayPost",
    };
  }, [nowMs, season]);

  if (!mounted || season === "none" || bannerDismissed || hiddenRoute || !content) {
    return null;
  }

  const isGold = content.accent === "gold";
  const Icon = isGold ? PartyPopper : Gift;
  const pulse = fxMode === "on" && !prefersReducedMotion;

  return (
    <aside
      aria-label={isGold ? "New Year countdown" : "Christmas greeting"}
      className="fixed bottom-4 right-4 z-40 pointer-events-auto"
    >
      <div
        className={`flex items-center gap-2.5 pl-2.5 pr-2 py-1.5 rounded-full backdrop-blur-xl shadow-[0_10px_30px_rgba(0,0,0,0.35)] border transition-all ${
          isGold
            ? "bg-[#0f172a]/85 border-amber-300/35 text-amber-100"
            : "bg-[#11241c]/88 border-amber-200/30 text-amber-50"
        }`}
      >
        <span
          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
            isGold
              ? "bg-amber-500/15 border-amber-300/35 text-amber-300"
              : "bg-red-600/20 border-amber-200/30 text-amber-200"
          }`}
        >
          <Icon size={13} />
        </span>

        <div className="flex items-baseline gap-1.5 text-xs whitespace-nowrap pr-0.5">
          <span
            className={`font-bold tabular-nums tracking-tight ${
              isGold ? "text-amber-300" : "text-amber-200"
            }`}
          >
            {content.primary}
          </span>
          <span className="text-slate-300/85 font-medium">{content.secondary}</span>
          
        </div>

        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Dismiss seasonal chip"
          className="w-5 h-5 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X size={11} />
        </button>
      </div>
    </aside>
  );
}
