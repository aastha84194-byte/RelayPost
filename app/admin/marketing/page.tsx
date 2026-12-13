"use client";

import React, { useEffect, useState, useCallback } from "react";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import {
  Megaphone,
  TrendingUp,
  Send,
  Sparkles,
  Users,
  Check,
  X,
  Copy,
  ExternalLink,
  Mail,
  Download,
  RefreshCw,
  Compass,
  Brain,
  Image as ImageIcon,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
} from "recharts";
import { API_BASE } from "@/lib/config";

type TabId = "inbox" | "opportunities" | "analytics" | "audience";

function formatAssetEditableText(channel: string, payload: any): string {
  if (!payload) return "";
  if (channel === "telegram") {
    const bullets = Array.isArray(payload.bullets) ? payload.bullets.map((b: string) => `• ${b}`).join("\n") : "";
    return `${payload.headline || ""}\n\n${bullets}\n\n${payload.cta || ""}`.trim();
  }
  if (channel === "x") {
    return Array.isArray(payload.thread) ? payload.thread.join("\n---\n") : payload.text || "";
  }
  if (channel === "instagram") {
    return payload.caption || "";
  }
  if (channel === "shorts_script") {
    const beats = Array.isArray(payload.beats)
      ? payload.beats.map((b: any) => `[${b.time}] (${b.visual}) ${b.voiceover}`).join("\n")
      : "";
    return `${payload.title || ""}\nHook: ${payload.hook_0_3s || ""}\n${beats}`.trim();
  }
  if (channel === "quora") {
    return payload.draft_answer || "";
  }
  return payload.post || payload.text || JSON.stringify(payload, null, 2);
}

function buildUpdatedPayload(channel: string, original: any, editedText: string): any {
  const base = { ...(original || {}) };
  if (channel === "x") {
    base.thread = editedText
      .split("\n---\n")
      .map((s) => s.trim())
      .filter(Boolean);
    return base;
  }
  if (channel === "telegram") {
    const parts = editedText.split("\n\n");
    base.headline = parts[0] || "";
    const bulletsPart = parts[1] || "";
    base.bullets = bulletsPart
      .split("\n")
      .map((l) => l.replace(/^[•\-]\s*/, "").trim())
      .filter(Boolean);
    if (parts[2]) base.cta = parts[2].trim();
    return base;
  }
  if (channel === "instagram") {
    base.caption = editedText;
    return base;
  }
  if (channel === "quora") {
    base.draft_answer = editedText;
    return base;
  }
  if (channel === "shorts_script") {
    base.edited_script = editedText;
    return base;
  }
  base.post = editedText;
  return base;
}

export default function AdminMarketingPage() {
  const [activeTab, setActiveTab] = useState<TabId>("inbox");
  const [overview, setOverview] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [assets, setAssets] = useState<any[]>([]);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [audience, setAudience] = useState<any>(null);
  const [recentArticles, setRecentArticles] = useState<any[]>([]);

  const [statusFilter, setStatusFilter] = useState("pending_approval");
  const [channelFilter, setChannelFilter] = useState("all");
  const [oppTypeFilter, setOppTypeFilter] = useState("all");
  const [selectedArticleId, setSelectedArticleId] = useState("");
  const [editingDrafts, setEditingDrafts] = useState<Record<string, string>>({});
  const [editingOpps, setEditingOpps] = useState<Record<string, string>>({});
  const [editingOppEmails, setEditingOppEmails] = useState<Record<string, string>>({});
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Email campaign composer state
  const [emailForm, setEmailForm] = useState({
    campaign_type: "articles",
    subject: "This Week's Top Intelligence from RelayPost",
    headline: "What Matters Most Right Now",
    intro_text: "Here are the most insightful analyses published on RelayPost this week — curated for your reading list.",
    cta_label: "Read All Stories",
    cta_path: "/",
    target_segment: "all_active",
  });
  const [dryRunResult, setDryRunResult] = useState<any>(null);

  const authHeaders = () => {
    const token = Cookies.get("access_token");
    return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  };

  const loadCoreData = useCallback(async () => {
    try {
      const [ovRes, anRes, artRes] = await Promise.all([
        fetch(`${API_BASE}/admin/growth/overview`, { headers: authHeaders() }),
        fetch(`${API_BASE}/admin/growth/analytics?days=30`, { headers: authHeaders() }),
        fetch(`${API_BASE}/admin/articles?page=1&size=15`, { headers: authHeaders() }),
      ]);
      if (ovRes.ok) setOverview(await ovRes.json());
      if (anRes.ok) setAnalytics(await anRes.json());
      if (artRes.ok) {
        const artJson = await artRes.json();
        const published = (artJson.items || []).filter((a: any) => a.status === "published");
        setRecentArticles(published);
        if (published.length > 0 && !selectedArticleId) {
          setSelectedArticleId(published[0].id);
        }
      }
    } catch (e) {
      console.error("Failed loading growth overview", e);
    }
  }, [selectedArticleId]);

  const loadAssets = useCallback(async () => {
    try {
      const res = await fetch(
        `${API_BASE}/admin/growth/assets?status=${statusFilter}&channel=${channelFilter}&limit=80`,
        { headers: authHeaders() }
      );
      if (res.ok) {
        const list = await res.json();
        setAssets(list);
        const map: Record<string, string> = {};
        list.forEach((a: any) => {
          map[a.id] = formatAssetEditableText(a.channel, a.payload);
        });
        setEditingDrafts(map);
      }
    } catch (e) {
      console.error(e);
    }
  }, [statusFilter, channelFilter]);

  const loadOpportunities = useCallback(async () => {
    try {
      const res = await fetch(
        `${API_BASE}/admin/growth/opportunities?opportunity_type=${oppTypeFilter}&limit=60`,
        { headers: authHeaders() }
      );
      if (res.ok) {
        const list = await res.json();
        setOpportunities(list);
        const map: Record<string, string> = {};
        const emailMap: Record<string, string> = {};
        list.forEach((o: any) => {
          map[o.id] = o.suggested_draft || "";
          emailMap[o.id] = o.extracted_email || "";
        });
        setEditingOpps(map);
        setEditingOppEmails(emailMap);
      }
    } catch (e) {
      console.error(e);
    }
  }, [oppTypeFilter]);

  const loadAudience = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/admin/growth/audience?include_opted_out=true`, {
        headers: authHeaders(),
      });
      if (res.ok) setAudience(await res.json());
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData]);

  useEffect(() => {
    if (activeTab === "inbox") loadAssets();
    if (activeTab === "opportunities") loadOpportunities();
    if (activeTab === "audience") loadAudience();
  }, [activeTab, loadAssets, loadOpportunities, loadAudience]);

  const handleRepurposeArticle = async () => {
    if (!selectedArticleId) return toast.error("Select a published article first");
    setBusyAction("repurpose");
    try {
      const res = await fetch(`${API_BASE}/admin/growth/repurpose/${selectedArticleId}?force=true`, {
        method: "POST",
        headers: authHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Generated ${data.assets_count} assets for "${data.title}"`);
        await Promise.all([loadCoreData(), loadAssets()]);
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.detail || "Repurpose failed");
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunDiscovery = async () => {
    setBusyAction("discovery");
    try {
      const res = await fetch(`${API_BASE}/admin/growth/discovery/run`, {
        method: "POST",
        headers: authHeaders(),
      });
      if (res.ok) {
        const d = await res.json();
        toast.success(`Discovered ${d.discovered ?? 0} new opportunities`);
        await Promise.all([loadCoreData(), loadOpportunities()]);
      } else {
        toast.error("Discovery failed");
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAdvisor = async () => {
    setBusyAction("advisor");
    try {
      const res = await fetch(`${API_BASE}/admin/growth/advisor/run?days=30`, {
        method: "POST",
        headers: authHeaders(),
      });
      if (res.ok) {
        toast.success("Strategy Advisor updated recommendations");
        await loadCoreData();
      } else {
        toast.error("Advisor failed");
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleAssetUpdate = async (asset: any, newStatus?: string) => {
    setBusyAction(asset.id);
    try {
      const editedText = editingDrafts[asset.id];
      const updatedPayload = editedText !== undefined ? buildUpdatedPayload(asset.channel, asset.payload, editedText) : asset.payload;
      const res = await fetch(`${API_BASE}/admin/growth/assets/${asset.id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({
          status: newStatus || asset.status,
          payload: updatedPayload,
        }),
      });
      if (res.ok) {
        toast.success(newStatus ? `Asset marked ${newStatus}` : "Draft saved");
        await Promise.all([loadAssets(), loadCoreData()]);
      } else {
        toast.error("Failed updating asset");
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublishNow = async (asset: any) => {
    setBusyAction(asset.id);
    try {
      // Persist latest edits before publishing
      const editedText = editingDrafts[asset.id];
      if (editedText !== undefined) {
        await fetch(`${API_BASE}/admin/growth/assets/${asset.id}`, {
          method: "PATCH",
          headers: authHeaders(),
          body: JSON.stringify({ payload: buildUpdatedPayload(asset.channel, asset.payload, editedText) }),
        });
      }
      const res = await fetch(`${API_BASE}/admin/growth/assets/${asset.id}/publish`, {
        method: "POST",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.status === "published") {
        toast.success(`Published to ${asset.channel}!`);
      } else if (data.status === "manual_ready") {
        toast("Ready for manual post — copy text or add channel credentials in .env", { icon: "📋" });
      } else {
        toast.error(data.error || data.message || "Publish failed");
      }
      await Promise.all([loadAssets(), loadCoreData()]);
    } finally {
      setBusyAction(null);
    }
  };

  const handleOppUpdate = async (oppId: string, status: string) => {
    setBusyAction(oppId);
    try {
      const res = await fetch(`${API_BASE}/admin/growth/opportunities/${oppId}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ status, suggested_draft: editingOpps[oppId] }),
      });
      if (res.ok) {
        toast.success(`Updated to ${status}`);
        await Promise.all([loadOpportunities(), loadCoreData()]);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendOutreach = async (opp: any) => {
    const email = (editingOppEmails[opp.id] || "").trim();
    if (!email) {
      toast.error("Enter a contact email address first");
      return;
    }
    setBusyAction(`outreach-${opp.id}`);
    try {
      const res = await fetch(`${API_BASE}/admin/growth/opportunities/${opp.id}/send-outreach`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          recipient_email: email,
          subject: `Collaboration idea with RelayPost — ${opp.title_or_name}`.slice(0, 120),
          body_text: editingOpps[opp.id] || opp.suggested_draft || "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(`Outreach email sent to ${data.recipient_email}`);
        await Promise.all([loadOpportunities(), loadCoreData()]);
      } else {
        toast.error(data.detail || "Could not send outreach email");
      }
    } finally {
      setBusyAction(null);
    }
  };

  const exportOpportunitiesCsv = () => {
    if (!opportunities.length) return;
    const rows = [
      ["platform", "type", "title_or_name", "contact_or_handle", "extracted_email", "source_url", "relevance_score", "status"],
      ...opportunities.map((o: any) => [
        o.platform,
        o.opportunity_type,
        `"${String(o.title_or_name || "").replace(/"/g, '""')}"`,
        `"${String(o.contact_or_handle || "").replace(/"/g, '""')}"`,
        editingOppEmails[o.id] || o.extracted_email || "",
        o.source_url,
        String(o.relevance_score ?? 0),
        o.status,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relaypost-external-prospects-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEmailCampaign = async (dryRun: boolean) => {
    setBusyAction(dryRun ? "dry-run" : "send-email");
    try {
      const res = await fetch(`${API_BASE}/admin/growth/email-campaign/send`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ ...emailForm, dry_run: dryRun }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.detail || "Campaign request failed");
        return;
      }
      if (dryRun) {
        setDryRunResult(data);
        toast.success(`Preview ready: ${data.recipient_count} eligible recipients`);
      } else {
        setDryRunResult(null);
        toast.success(`Queued email broadcast for ${data.recipient_count} recipients`);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const exportAudienceCsv = () => {
    if (!audience?.contacts?.length) return;
    const rows = [
      ["email", "display_name", "tier", "source", "utm_source", "opted_out", "created_at"],
      ...audience.contacts.map((c: any) => [
        c.email,
        (c.display_name || "").replace(/,/g, " "),
        c.tier,
        c.source,
        c.utm_source || "",
        String(c.opted_out),
        c.created_at || "",
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relaypost-audience-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = analytics?.summary || {};
  const channels = overview?.channels || {};

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-200">
              <Megaphone size={20} />
            </div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight uppercase">Growth & Distribution</h1>
          </div>
          <p className="text-slate-500 text-xs font-medium">
            Zero-cost multi-channel distribution, Reddit/Creator discovery, first-party UTM attribution &amp; audience mail
          </p>
        </div>

        {/* Quick Operations */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedArticleId}
            onChange={(e) => setSelectedArticleId(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 max-w-[240px]"
          >
            {recentArticles.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
          <button
            onClick={handleRepurposeArticle}
            disabled={busyAction !== null || !selectedArticleId}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
          >
            <Sparkles size={14} /> {busyAction === "repurpose" ? "Generating..." : "Repurpose Article"}
          </button>
          <button
            onClick={handleRunDiscovery}
            disabled={busyAction !== null}
            className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
          >
            <Compass size={14} /> {busyAction === "discovery" ? "Scanning..." : "Run Discovery"}
          </button>
          <button
            onClick={handleRunAdvisor}
            disabled={busyAction !== null}
            className="flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
          >
            <Brain size={14} /> {busyAction === "advisor" ? "Analyzing..." : "Advisor"}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">30d Views / Visitors</p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {(summary.total_views ?? 0).toLocaleString()} <span className="text-sm font-bold text-slate-400">/ {(summary.unique_visitors ?? 0).toLocaleString()}</span>
          </p>
          <p className="text-xs text-emerald-600 font-semibold mt-1">{summary.returning_rate ?? 0}% returning visitors</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Engaged Reads (&ge;30s)</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{(summary.engaged_reads ?? 0).toLocaleString()}</p>
          <p className="text-xs text-indigo-600 font-semibold mt-1">{summary.engagement_rate ?? 0}% read-through rate</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Attributed Signups</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{(summary.total_signups ?? 0).toLocaleString()}</p>
          <p className="text-xs text-purple-600 font-semibold mt-1">
            {summary.account_signups ?? 0} accounts · {summary.newsletter_signups ?? 0} email leads
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Channel Connectors</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {["telegram", "x", "bluesky", "linkedin", "instagram"].map((ch) => (
              <span
                key={ch}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  channels[ch] ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500"
                }`}
              >
                {ch}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Pending approvals: <strong className="text-slate-700">{overview?.assets_by_status?.pending_approval ?? 0}</strong>
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        {[
          { id: "inbox", label: "Approval Inbox & Queue", icon: Send },
          { id: "opportunities", label: "External Discovery & Outreach", icon: Compass },
          { id: "analytics", label: "Attribution & Strategy", icon: TrendingUp },
          { id: "audience", label: "Registered Users & Leads", icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as TabId)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                active ? "bg-indigo-600 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: APPROVAL INBOX */}
      {activeTab === "inbox" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700"
            >
              <option value="pending_approval">Pending Approval</option>
              <option value="approved">Approved</option>
              <option value="scheduled">Scheduled</option>
              <option value="manual_ready">Manual Ready</option>
              <option value="published">Published</option>
              <option value="failed">Failed</option>
              <option value="rejected">Rejected</option>
              <option value="all">All Statuses</option>
            </select>
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700"
            >
              <option value="all">All Channels</option>
              <option value="telegram">Telegram</option>
              <option value="x">X (Twitter)</option>
              <option value="bluesky">Bluesky</option>
              <option value="linkedin">LinkedIn</option>
              <option value="instagram">Instagram</option>
              <option value="shorts_script">Shorts Script</option>
              <option value="quora">Quora</option>
            </select>
            <button onClick={loadAssets} className="p-2 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-indigo-600">
              <RefreshCw size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {assets.map((asset) => {
              const textVal = editingDrafts[asset.id] ?? "";
              const slides: string[] = asset.payload?.slide_image_urls || [];
              const xIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(textVal.split("\n---\n")[0] || "")}`;
              return (
                <div key={asset.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase">
                          {asset.channel}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold uppercase">
                          {asset.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-800 line-clamp-1">{asset.campaign_title}</h3>
                    </div>
                    <a
                      href={asset.utm_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-1 shrink-0"
                    >
                      UTM Link <ExternalLink size={11} />
                    </a>
                  </div>

                  <textarea
                    rows={5}
                    value={textVal}
                    onChange={(e) => setEditingDrafts((prev) => ({ ...prev, [asset.id]: e.target.value }))}
                    className="w-full text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none focus:border-indigo-500 font-mono"
                  />

                  {slides.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                        <ImageIcon size={12} /> Carousel Slides:
                      </span>
                      {slides.map((sUrl, idx) => (
                        <a
                          key={idx}
                          href={sUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-semibold px-2 py-1 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-lg"
                        >
                          Slide {idx + 1} PNG
                        </a>
                      ))}
                    </div>
                  )}

                  {asset.error_message && (
                    <p className="text-[11px] text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-lg">{asset.error_message}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      onClick={() => handleAssetUpdate(asset, "approved")}
                      disabled={busyAction === asset.id}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                    >
                      <Check size={13} /> Approve
                    </button>
                    <button
                      onClick={() => handlePublishNow(asset)}
                      disabled={busyAction === asset.id}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                    >
                      <Send size={13} /> Publish Now
                    </button>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(textVal);
                        toast.success("Copied to clipboard");
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                    >
                      <Copy size={13} /> Copy
                    </button>
                    {asset.channel === "x" && (
                      <a
                        href={xIntentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                      >
                        Post via X <ExternalLink size={12} />
                      </a>
                    )}
                    <button
                      onClick={() => handleAssetUpdate(asset, "rejected")}
                      disabled={busyAction === asset.id}
                      className="ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-red-600 hover:bg-red-50 text-xs font-bold"
                    >
                      <X size={13} /> Reject
                    </button>
                  </div>
                </div>
              );
            })}
            {assets.length === 0 && (
              <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-sm">
                No assets match this filter. Click <strong>Repurpose Article</strong> above to generate drafts.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EXTERNAL DISCOVERY & OUTREACH */}
      {activeTab === "opportunities" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <select
                value={oppTypeFilter}
                onChange={(e) => setOppTypeFilter(e.target.value)}
                className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700"
              >
                <option value="all">All External Prospects</option>
                <option value="thread">Reddit &amp; HN Threads</option>
                <option value="creator">External Creators (YouTube / GitHub / Web)</option>
              </select>
              <button onClick={loadOpportunities} className="p-2 bg-white border border-slate-200 rounded-xl text-slate-500">
                <RefreshCw size={14} />
              </button>
            </div>
            <button
              onClick={exportOpportunitiesCsv}
              disabled={!opportunities.length}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold disabled:opacity-40"
            >
              <Download size={13} /> Export External Prospects CSV
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {opportunities.map((opp) => {
              const emailVal = editingOppEmails[opp.id] ?? "";
              return (
              <div key={opp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 text-[10px] font-black uppercase">
                        {opp.platform} · {opp.opportunity_type}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">Score: {Math.round((opp.relevance_score || 0) * 100)}%</span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold uppercase">{opp.status}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-800">{opp.title_or_name}</h3>
                    {opp.contact_or_handle && (
                      <p className="text-[11px] font-semibold text-indigo-600 mt-0.5">{opp.contact_or_handle}</p>
                    )}
                  </div>
                  <a
                    href={opp.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0"
                  >
                    Open <ExternalLink size={11} />
                  </a>
                </div>

                {opp.opportunity_type === "creator" && (
                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={emailVal}
                      onChange={(e) => setEditingOppEmails((prev) => ({ ...prev, [opp.id]: e.target.value }))}
                      placeholder="Public business email (auto-extracted when listed, or enter manually)"
                      className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-700 outline-none focus:border-indigo-500"
                    />
                  </div>
                )}

                <textarea
                  rows={4}
                  value={editingOpps[opp.id] ?? ""}
                  onChange={(e) => setEditingOpps((prev) => ({ ...prev, [opp.id]: e.target.value }))}
                  className="w-full text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none focus:border-indigo-500"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(editingOpps[opp.id] || "");
                      toast.success("Draft copied");
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    <Copy size={13} /> Copy Draft
                  </button>
                  {opp.opportunity_type === "creator" && (
                    <>
                      <button
                        onClick={() => handleSendOutreach(opp)}
                        disabled={busyAction === `outreach-${opp.id}` || !emailVal}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-40"
                      >
                        <Send size={13} /> {busyAction === `outreach-${opp.id}` ? "Sending..." : "Send 1-to-1 Email"}
                      </button>
                      <a
                        href={`mailto:${encodeURIComponent(emailVal)}?subject=${encodeURIComponent(`Collaboration idea with RelayPost`)}&body=${encodeURIComponent(editingOpps[opp.id] || "")}`}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                      >
                        <Mail size={13} /> Mail App
                      </a>
                    </>
                  )}
                  <button
                    onClick={() => handleOppUpdate(opp.id, "engaged")}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                  >
                    <Check size={13} /> Mark Engaged
                  </button>
                  <button
                    onClick={() => handleOppUpdate(opp.id, "dismissed")}
                    className="ml-auto text-xs font-bold text-slate-400 hover:text-red-600 px-2 py-1"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
              );
            })}
            {opportunities.length === 0 && (
              <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-sm">
                No external prospects cached yet. Click <strong>Run Discovery</strong> above to scan Reddit, HN, GitHub, YouTube &amp; independent newsletters.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ATTRIBUTION & STRATEGY */}
      {activeTab === "analytics" && (
        <div className="space-y-6">
          {/* AI Advisor Panel */}
          <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Brain className="text-indigo-400" size={20} />
                <h2 className="text-base font-black uppercase tracking-wider">Weekly Growth Intelligence Advisor</h2>
              </div>
              <span className="text-xs text-slate-400">
                Top Pair: <strong className="text-indigo-300">{overview?.insights?.top_winning_pair || "Pending data"}</strong>
              </span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{overview?.insights?.executive_note}</p>
            <ul className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(overview?.insights?.recommendations || []).map((rec: string, i: number) => (
                <li key={i} className="bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-slate-200">
                  {rec}
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 mb-4">Traffic &amp; Conversions by Channel</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.by_channel || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="channel" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="views" fill="#6366f1" name="Views" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="engaged_reads" fill="#10b981" name="Engaged Reads" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="signups" fill="#f59e0b" name="Signups" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 mb-4">30-Day Acquisition Trend</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics?.daily_trend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => String(d).slice(5)} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="views" stroke="#6366f1" strokeWidth={2} dot={false} name="Views" />
                    <Line type="monotone" dataKey="engaged_reads" stroke="#10b981" strokeWidth={2} dot={false} name="Engaged Reads" />
                    <Line type="monotone" dataKey="signups" stroke="#f59e0b" strokeWidth={2} dot={false} name="Signups" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 mb-4">Top Performing Content</h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px]">
                  <th className="py-2 pr-4">Slug</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Views</th>
                  <th className="py-2 pr-4">Engaged Reads</th>
                  <th className="py-2">Signups</th>
                </tr>
              </thead>
              <tbody>
                {(analytics?.top_content || []).map((row: any, i: number) => (
                  <tr key={i} className="border-b border-slate-50">
                    <td className="py-2.5 pr-4 font-semibold text-slate-800">{row.slug}</td>
                    <td className="py-2.5 pr-4 text-slate-500">{row.category}</td>
                    <td className="py-2.5 pr-4 font-bold">{row.views}</td>
                    <td className="py-2.5 pr-4 text-emerald-600 font-bold">{row.engaged_reads}</td>
                    <td className="py-2.5 text-indigo-600 font-bold">{row.signups}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: GATHERED AUDIENCE EMAILS & CAMPAIGNS */}
      {activeTab === "audience" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Email Broadcast Composer */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
              <Mail size={16} className="text-indigo-600" /> Email Outreach Composer
            </h2>
            <p className="text-xs text-slate-500">
              Reach gathered app signups &amp; email leads with curated top articles or Plus/Pro subscription upgrade offers. Respects opt-outs automatically.
            </p>

            <div className="flex gap-2">
              <button
                onClick={() =>
                  setEmailForm({
                    ...emailForm,
                    campaign_type: "articles",
                    subject: "This Week's Essential Reads on RelayPost",
                    headline: "Curated Intelligence Worth Your Time",
                    intro_text: "Here are the top data-backed breakdowns published on RelayPost recently.",
                    cta_label: "Explore All Articles",
                    cta_path: "/",
                  })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  emailForm.campaign_type === "articles" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Articles Digest
              </button>
              <button
                onClick={() =>
                  setEmailForm({
                    ...emailForm,
                    campaign_type: "subscription_upgrade",
                    subject: "Unlock Unlimited AI Research & Ad-Free Reading on RelayPost",
                    headline: "Upgrade Your Intelligence Edge",
                    intro_text:
                      "Free reading is always unlimited on RelayPost. Upgrade to Plus or Pro for ad-free reading, full Weekly Intelligence Reports, and Cross-Article AI Synthesis — starting with a 7-day free trial.",
                    cta_label: "Start 7-Day Free Trial",
                    cta_path: "/pricing",
                    target_segment: "free_tier",
                  })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  emailForm.campaign_type === "subscription_upgrade" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Subscription Offer
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Target Segment</label>
                <select
                  value={emailForm.target_segment}
                  onChange={(e) => setEmailForm({ ...emailForm, target_segment: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                >
                  <option value="all_active">All Active Contacts ({audience?.active_recipients ?? 0})</option>
                  <option value="free_tier">Free Tier + Leads Only ({(audience?.free_count ?? 0) + (audience?.lead_only_count ?? 0)})</option>
                  <option value="leads_only">Email-Only Leads ({audience?.lead_only_count ?? 0})</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Email Subject</label>
                <input
                  value={emailForm.subject}
                  onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Headline</label>
                <input
                  value={emailForm.headline}
                  onChange={(e) => setEmailForm({ ...emailForm, headline: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Message Body</label>
                <textarea
                  rows={4}
                  value={emailForm.intro_text}
                  onChange={(e) => setEmailForm({ ...emailForm, intro_text: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">CTA Label</label>
                  <input
                    value={emailForm.cta_label}
                    onChange={(e) => setEmailForm({ ...emailForm, cta_label: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">CTA Path</label>
                  <input
                    value={emailForm.cta_path}
                    onChange={(e) => setEmailForm({ ...emailForm, cta_path: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                </div>
              </div>
            </div>

            {dryRunResult && (
              <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 text-xs text-indigo-900">
                Ready for <strong>{dryRunResult.recipient_count}</strong> active recipients ({dryRunResult.articles_included} articles attached).
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => handleEmailCampaign(true)}
                disabled={busyAction !== null}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
              >
                Preview Count
              </button>
              <button
                onClick={() => handleEmailCampaign(false)}
                disabled={busyAction !== null}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Send size={13} /> Send Broadcast
              </button>
            </div>
          </div>

          {/* Gathered Audience Directory */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">Gathered User Emails</h2>
                <p className="text-xs text-slate-500">
                  {audience?.active_recipients ?? 0} active · {audience?.free_count ?? 0} free · {audience?.plus_pro_count ?? 0} paid · {audience?.lead_only_count ?? 0} email-only · {audience?.opted_out_count ?? 0} opted out
                </p>
              </div>
              <button
                onClick={exportAudienceCsv}
                disabled={!audience?.contacts?.length}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold disabled:opacity-40"
              >
                <Download size={13} /> Export CSV
              </button>
            </div>

            <div className="max-h-[460px] overflow-y-auto border border-slate-100 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 sticky top-0 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3">Email</th>
                    <th className="py-2.5 px-3">Source</th>
                    <th className="py-2.5 px-3">Tier</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(audience?.contacts || []).slice(0, 150).map((c: any, idx: number) => (
                    <tr key={idx} className="border-t border-slate-100">
                      <td className="py-2 px-3 font-medium text-slate-800">{c.email}</td>
                      <td className="py-2 px-3 text-slate-500">
                        {c.source} {c.utm_source ? `(${c.utm_source})` : ""}
                      </td>
                      <td className="py-2 px-3 uppercase font-bold text-indigo-600">{c.tier}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.opted_out ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {c.opted_out ? "Opted Out" : "Active"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {!audience?.contacts?.length && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">
                        No contacts loaded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
