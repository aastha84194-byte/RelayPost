"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import {
  SeasonId,
  SeasonFxMode,
  SEASON_STORAGE_KEYS,
  getBannerStorageKey,
  getEnvSeasonOverride,
  resolveActiveSeason,
  shouldShowAmbientEffects,
} from "@/lib/season";

interface SeasonalContextValue {
  season: SeasonId;
  rawSeason: SeasonId;
  fxMode: SeasonFxMode;
  effectsActive: boolean;
  prefersReducedMotion: boolean;
  bannerDismissed: boolean;
  mounted: boolean;
  toggleFx: () => void;
  dismissBanner: () => void;
}

const DEFAULT_CONTEXT: SeasonalContextValue = {
  season: "none",
  rawSeason: "none",
  fxMode: "on",
  effectsActive: false,
  prefersReducedMotion: false,
  bannerDismissed: true,
  mounted: false,
  toggleFx: () => {},
  dismissBanner: () => {},
};

const SeasonalContext = createContext<SeasonalContextValue>(DEFAULT_CONTEXT);

const emptySubscribe = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

const subscribeReducedMotion = (onChange: () => void) => {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const getReducedMotionSnapshot = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const getReducedMotionServerSnapshot = () => false;

const SEASON_STORE_EVENT = "rp-season-store-change";

const subscribeSeasonStorage = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(SEASON_STORE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SEASON_STORE_EVENT, onChange);
  };
};

const getFxSnapshot = (): SeasonFxMode => {
  try {
    return localStorage.getItem(SEASON_STORAGE_KEYS.fx) === "off" ? "off" : "on";
  } catch {
    return "on";
  }
};
const getFxServerSnapshot = (): SeasonFxMode => "on";

const readBannerDismissed = (key: string): boolean => {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};

export function SeasonalThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const mounted = useSyncExternalStore(emptySubscribe, getClientMounted, getServerMounted);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
  const fxMode = useSyncExternalStore(subscribeSeasonStorage, getFxSnapshot, getFxServerSnapshot);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  const rawSeason = useMemo<SeasonId>(() => {
    if (!mounted) return "none";
    // Reading window.location.search avoids requiring a root Suspense boundary for useSearchParams
    const qp = new URLSearchParams(window.location.search).get("season");
    return resolveActiveSeason({
      queryParam: qp,
      envOverride: getEnvSeasonOverride(),
      now: new Date(),
      pathname: "/",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, pathname]);

  const season = rawSeason;

  // Synchronize the external DOM attribute with the resolved season
  useEffect(() => {
    if (!mounted) return;
    document.documentElement.dataset.season = season;
  }, [mounted, season]);

  const bannerKey = useMemo<string | null>(() => {
    if (!mounted || season === "none") return null;
    return getBannerStorageKey(season, new Date());
  }, [mounted, season]);

  const bannerDismissed = useMemo<boolean>(() => {
    if (!bannerKey) return true;
    if (dismissedKey === bannerKey) return true;
    return readBannerDismissed(bannerKey);
  }, [bannerKey, dismissedKey]);

  const toggleFx = useCallback(() => {
    const next: SeasonFxMode = getFxSnapshot() === "on" ? "off" : "on";
    try {
      localStorage.setItem(SEASON_STORAGE_KEYS.fx, next);
      window.dispatchEvent(new Event(SEASON_STORE_EVENT));
    } catch {
      // ignore storage errors
    }
  }, []);

  const dismissBanner = useCallback(() => {
    if (!bannerKey) return;
    setDismissedKey(bannerKey);
    try {
      localStorage.setItem(bannerKey, "1");
    } catch {
      // ignore storage errors
    }
  }, [bannerKey]);

  const effectsActive =
    mounted &&
    season !== "none" &&
    fxMode === "on" &&
    !prefersReducedMotion &&
    shouldShowAmbientEffects(pathname);

  const value = useMemo<SeasonalContextValue>(
    () => ({
      season,
      rawSeason,
      fxMode,
      effectsActive,
      prefersReducedMotion,
      bannerDismissed,
      mounted,
      toggleFx,
      dismissBanner,
    }),
    [season, rawSeason, fxMode, effectsActive, prefersReducedMotion, bannerDismissed, mounted, toggleFx, dismissBanner]
  );

  return <SeasonalContext.Provider value={value}>{children}</SeasonalContext.Provider>;
}

export function useSeason(): SeasonalContextValue {
  return useContext(SeasonalContext);
}
