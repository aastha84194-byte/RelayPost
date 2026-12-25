export type SeasonId = "none" | "christmas" | "new-year";
export type SeasonFxMode = "on" | "off";

export interface SeasonWindow {
  start: string; // "MM-DD"
  end: string; // "MM-DD"
}

export interface SeasonSchedule {
  christmas: SeasonWindow;
  newYear: SeasonWindow;
}

export const DEFAULT_SEASON_SCHEDULE: SeasonSchedule = {
  christmas: { start: "12-01", end: "12-26" },
  newYear: { start: "12-27", end: "01-05" },
};

export const SEASON_STORAGE_KEYS = {
  fx: "rp_season_fx",
  bannerPrefix: "rp_banner_dismissed_",
} as const;

export interface SeasonPalette {
  brand: string;
  brandDark: string;
  secondary: string;
  gold: string;
  particleColors: string[];
  linkColor: string;
  grabLinkColor: string;
}

export const SEASON_PALETTES: Record<SeasonId, SeasonPalette> = {
  none: {
    brand: "#4f46e5",
    brandDark: "#3b4be8",
    secondary: "#0ea5e9",
    gold: "#c3c0ff",
    particleColors: ["#c3c0ff"],
    linkColor: "#4b4dd8",
    grabLinkColor: "#4f46e5",
  },
  christmas: {
    brand: "#b91c1c",
    brandDark: "#991b1b",
    secondary: "#166534",
    gold: "#fbbf24",
    particleColors: ["#fef3c7", "#fecaca", "#bbf7d0", "#ffffff"],
    linkColor: "#166534",
    grabLinkColor: "#d4a017",
  },
  "new-year": {
    brand: "#a16207",
    brandDark: "#854d0e",
    secondary: "#1e293b",
    gold: "#facc15",
    particleColors: ["#fde047", "#fef3c7", "#e2e8f0", "#fbbf24"],
    linkColor: "#ca8a04",
    grabLinkColor: "#fde047",
  },
};

export function isSeasonId(value: unknown): value is SeasonId {
  return value === "none" || value === "christmas" || value === "new-year";
}

function toMmDd(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}-${day}`;
}

export function isWithinMmDdWindow(mmdd: string, start: string, end: string): boolean {
  if (start <= end) {
    return mmdd >= start && mmdd <= end;
  }
  // Wraps across year boundary (e.g. 12-27 .. 01-05)
  return mmdd >= start || mmdd <= end;
}

export function resolveSeasonByDate(
  date: Date = new Date(),
  schedule: SeasonSchedule = DEFAULT_SEASON_SCHEDULE
): SeasonId {
  const mmdd = toMmDd(date);
  if (isWithinMmDdWindow(mmdd, schedule.christmas.start, schedule.christmas.end)) {
    return "christmas";
  }
  if (isWithinMmDdWindow(mmdd, schedule.newYear.start, schedule.newYear.end)) {
    return "new-year";
  }
  return "none";
}

export function getEnvSeasonOverride(): SeasonId | null {
  const raw = process.env.NEXT_PUBLIC_SEASON_OVERRIDE?.trim().toLowerCase();
  if (isSeasonId(raw)) return raw;
  return null;
}

const RESERVED_MULTI_SEGMENT_ROOTS = new Set([
  "news",
  "categories",
  "profile",
  "admin",
  "auth",
  "keywords",
  "tag",
  "digest",
]);

/**
 * Ambient full-screen snow/sparkles run on hub/marketing/auth pages only.
 * Skipped on /checkout and long-form article/news reader views
 * so reading and payments stay distraction-free.
 */
export function shouldShowAmbientEffects(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  if (pathname === "/checkout" || pathname.startsWith("/checkout/")) return false;
  if (pathname.startsWith("/article/")) return false;
  if (/^\/news\/(?!category\/)[^/]+$/.test(pathname)) return false;

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 2 && !RESERVED_MULTI_SEGMENT_ROOTS.has(segments[0])) {
    return false; // /[category]/[slug] article reader route
  }

  return true;
}

export function resolveActiveSeason(options: {
  queryParam?: string | null;
  envOverride?: string | null;
  now?: Date;
  pathname?: string | null;
  schedule?: SeasonSchedule;
}): SeasonId {
  const qp = options.queryParam?.trim().toLowerCase();
  if (isSeasonId(qp)) return qp;

  const env = options.envOverride?.trim().toLowerCase();
  if (isSeasonId(env)) return env;

  return resolveSeasonByDate(options.now ?? new Date(), options.schedule);
}

/**
 * Scopes New Year banner dismissal to the target year (Dec 27 2026 .. Jan 5 2027 -> "2027")
 * so dismissing the banner before midnight keeps it dismissed on Jan 1-5.
 */
export function getBannerStorageKey(season: SeasonId, now: Date = new Date()): string {
  const year =
    season === "new-year" && now.getMonth() === 11
      ? now.getFullYear() + 1
      : now.getFullYear();
  return `${SEASON_STORAGE_KEYS.bannerPrefix}${season}_${year}`;
}

export function getNewYearTargetYear(now: Date = new Date()): number {
  return now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
}

export const SEASON_BOOTSTRAP_SCRIPT = `
(function() {
  try {
    var params = new URLSearchParams(window.location.search);
    var qp = (params.get('season') || '').toLowerCase();
    var valid = qp === 'none' || qp === 'christmas' || qp === 'new-year';
    var season = valid ? qp : '';
    if (!season) {
      var env = ${JSON.stringify((process.env.NEXT_PUBLIC_SEASON_OVERRIDE || "").trim().toLowerCase())};
      if (env === 'none' || env === 'christmas' || env === 'new-year') season = env;
    }
    if (!season) {
      var d = new Date();
      var mmdd = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (mmdd >= '12-01' && mmdd <= '12-26') season = 'christmas';
      else if (mmdd >= '12-27' || mmdd <= '01-05') season = 'new-year';
      else season = 'none';
    }
    document.documentElement.dataset.season = season;
  } catch (e) {}
})();
`;
