"use client";

import Cookies from "js-cookie";
import { API_BASE } from "./config";

export interface AttributionContext {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  referrer_domain?: string;
}

const VID_KEY = "rp_vid";
const LAST_SEEN_KEY = "rp_last_seen";
const RETURNING_FLAG_KEY = "rp_is_returning";
const UTM_SESSION_KEY = "rp_utm_ctx";
const RETURNING_GAP_MS = 6 * 60 * 60 * 1000; // 6 hours

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `rp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getAnonSessionState(): { anonSessionId: string; isReturning: boolean } {
  if (typeof window === "undefined") {
    return { anonSessionId: "ssr", isReturning: false };
  }
  try {
    let vid = localStorage.getItem(VID_KEY);
    const now = Date.now();
    const lastSeenRaw = localStorage.getItem(LAST_SEEN_KEY);
    let isReturning = sessionStorage.getItem(RETURNING_FLAG_KEY) === "1";

    if (!vid) {
      vid = generateId();
      localStorage.setItem(VID_KEY, vid);
    } else if (!isReturning && lastSeenRaw) {
      const lastSeen = parseInt(lastSeenRaw, 10);
      if (!Number.isNaN(lastSeen) && now - lastSeen > RETURNING_GAP_MS) {
        isReturning = true;
        sessionStorage.setItem(RETURNING_FLAG_KEY, "1");
      }
    }
    localStorage.setItem(LAST_SEEN_KEY, String(now));
    return { anonSessionId: vid, isReturning };
  } catch {
    return { anonSessionId: "anon", isReturning: false };
  }
}

export function getStoredAttribution(): AttributionContext {
  if (typeof window === "undefined") return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get("utm_source") || undefined;
    const utmMedium = params.get("utm_medium") || undefined;
    const utmCampaign = params.get("utm_campaign") || undefined;
    const utmContent = params.get("utm_content") || undefined;

    let referrerDomain: string | undefined;
    if (document.referrer) {
      try {
        const refHost = new URL(document.referrer).hostname.replace(/^www\./, "");
        if (refHost && refHost !== window.location.hostname.replace(/^www\./, "")) {
          referrerDomain = refHost;
        }
      } catch {
        // ignore invalid referrer
      }
    }

    const existingRaw = sessionStorage.getItem(UTM_SESSION_KEY);
    const existing: AttributionContext = existingRaw ? JSON.parse(existingRaw) : {};

    if (utmSource || utmCampaign || (referrerDomain && !existing.utm_source && !existing.referrer_domain)) {
      const updated: AttributionContext = {
        utm_source: utmSource || existing.utm_source,
        utm_medium: utmMedium || existing.utm_medium,
        utm_campaign: utmCampaign || existing.utm_campaign,
        utm_content: utmContent || existing.utm_content,
        referrer_domain: referrerDomain || existing.referrer_domain,
      };
      sessionStorage.setItem(UTM_SESSION_KEY, JSON.stringify(updated));
      return updated;
    }
    return existing;
  } catch {
    return {};
  }
}

function getOptionalUserId(): string | undefined {
  try {
    const tok = Cookies.get("access_token") || (typeof window !== "undefined" ? localStorage.getItem("auth_token") : null);
    if (!tok) return undefined;
    const parts = tok.split(".");
    if (parts.length !== 3) return undefined;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.sub === "string" ? payload.sub : undefined;
  } catch {
    return undefined;
  }
}

export interface GrowthEventInput {
  event_type: "page_view" | "engaged_read" | "share_click" | "newsletter_signup" | "account_signup";
  content_type?: "article" | "news" | "page";
  content_id?: string;
  slug?: string;
  category?: string;
  duration_seconds?: number;
}

export function trackGrowthEvent(input: GrowthEventInput): void {
  if (typeof window === "undefined") return;
  try {
    const { anonSessionId, isReturning } = getAnonSessionState();
    const attr = getStoredAttribution();
    const body = JSON.stringify({
      anon_session_id: anonSessionId,
      user_id: getOptionalUserId(),
      is_returning: isReturning,
      ...attr,
      ...input,
    });

    const url = `${API_BASE}/public/track`;
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(url, blob)) return;
    }
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Never interrupt reader UX
  }
}
