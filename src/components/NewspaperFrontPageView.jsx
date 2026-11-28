import React, { useEffect, useState } from "react";
import {
  Newspaper,
  Calendar,
  Clock,
  Radio,
  Edit2,
  RotateCcw,
  Save,
  X,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Users,
  Vote,
  Sliders,
  Globe2,
  ShieldCheck,
  Flag,
} from "lucide-react";
import { formatCompactCurrency } from "../utils/formatters";
import UnifiedUsAtlas from "./UnifiedUsAtlas";

function getSeverityClasses(severity) {
  if (severity === "crisis") {
    return {
      border: "border-rose-500/45 bg-rose-950/20",
      badge: "bg-rose-500/20 text-rose-300 border-rose-500/40",
      deltaColor: "text-rose-300",
      Icon: TrendingDown,
    };
  }
  if (severity === "malus") {
    return {
      border: "border-amber-500/45 bg-amber-950/20",
      badge: "bg-amber-500/20 text-amber-300 border-amber-500/40",
      deltaColor: "text-amber-300",
      Icon: AlertTriangle,
    };
  }
  if (severity === "surge") {
    return {
      border: "border-emerald-500/45 bg-emerald-950/20",
      badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
      deltaColor: "text-emerald-300",
      Icon: TrendingUp,
    };
  }
  return {
    border: "border-slate-800 bg-slate-900/75",
    badge: "bg-cyan-500/15 text-cyan-300 border-cyan-500/35",
    deltaColor: "text-cyan-300",
    Icon: Sparkles,
  };
}

export default function NewspaperFrontPageView({
  state,
  canEditHeadlines = false,
  onUpdateNewspaper,
  onOpenFullAtlas,
  onOpenCabinet,
  onOpenElections,
  onOpenPartyStudio,
}) {
  const usa = state?.nations?.[0] || {};
  const c = usa.computed || {};
  const news = state?.newspaper || {};
  const dispatch = state?.newspaperDispatch || {};
  const masthead = dispatch.masthead || {};
  const figures = dispatch.governmentFigures || [];
  const lead = dispatch.leadStory || {};
  const poll = dispatch.approvalSummary || {};
  const sideHeadlines = dispatch.sideHeadlines || [];
  const govBoard = dispatch.governanceBoard || [];
  const tickerItems = dispatch.tickerItems || [];

  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewState, setPreviewState] = useState("Pennsylvania");
  const [draft, setDraft] = useState({});

  const syncDraftFromState = () => {
    setDraft({
      mastheadTitle: news.mastheadTitle || masthead.mastheadTitle || "The Imperium Federal Chronicle",
      tagline: news.tagline || masthead.tagline || "",
      mode: news.mode === "custom" ? "custom" : "auto",
      leadHeadline: news.leadHeadline || lead.autoHeadline || "",
      leadSubhead: news.leadSubhead || lead.autoSubhead || "",
      leadBody: news.leadBody || lead.autoBody || "",
      leadByline: news.leadByline || lead.byline || "By the Washington Economic & Political Desk",
      breakingTickerOverride: news.breakingTickerOverride || "",
      governmentFigures: {
        presidentName: news.governmentFigures?.presidentName || "Incumbent Administration",
        houseSpeakerName: news.governmentFigures?.houseSpeakerName || "Speaker of the House",
        senateLeaderName: news.governmentFigures?.senateLeaderName || "Senate Majority Leader",
        fedChairName: news.governmentFigures?.fedChairName || "Federal Reserve Chair",
        treasurySecretaryName: news.governmentFigures?.treasurySecretaryName || "Secretary of the Treasury",
      },
    });
  };

  useEffect(() => {
    if (!editorOpen) {
      syncDraftFromState();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    news.mastheadTitle,
    news.tagline,
    news.mode,
    news.leadHeadline,
    news.leadSubhead,
    news.leadBody,
    news.leadByline,
    news.breakingTickerOverride,
    editorOpen,
  ]);

  const handleSaveEditor = async (action = null) => {
    if (!onUpdateNewspaper) return;
    setSaving(true);
    try {
      await onUpdateNewspaper(
        action === "reset_to_auto"
          ? { action: "reset_to_auto" }
          : { ...draft, ...(action ? { action } : {}) }
      );
      if (action === "reset_to_auto") {
        setEditorOpen(false);
      } else if (!action) {
        setEditorOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const growthPct = Number(c.annualRealGdpGrowth ?? c.forecast?.finalGrowth ?? 1.8);
  const unempPct = Number(c.unemploymentRate ?? 0.045) * 100;
  const cpiPct = Number(c.inflationRate ?? 0.024) * 100;
  const solVal = Number(c.sol ?? 38);

  return (
    <div className="space-y-5">
      {/* Live Broadsheet Wire Ticker */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2 flex items-center gap-3 overflow-x-auto">
        <span className="shrink-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold uppercase tracking-wider">
          <Radio className="w-3 h-3 animate-pulse" />
          Federal Wire
        </span>
        <div className="flex items-center gap-4 text-[11px] text-slate-300 whitespace-nowrap font-medium">
          {tickerItems.map((item, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <span className="text-slate-600">◆</span>}
              <span>{item}</span>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Broadsheet Masthead & Prominent Chronology Strip */}
      <section className="bg-gradient-to-b from-slate-900/95 to-[#0b1120] border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-amber-300/90 font-semibold">
              <Newspaper className="w-3.5 h-3.5" />
              <span>{masthead.editionLabel || "Vol. 1 · Broadsheet Dispatch"}</span>
              <span className="text-slate-600">•</span>
              <span>Public Edition · Open Access</span>
            </div>
            <h2 className="font-serif-editorial text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              {masthead.mastheadTitle || "The Imperium Federal Chronicle"}
            </h2>
            <p className="text-xs italic text-slate-400">
              {masthead.tagline || "National Macroeconomic, Legislative & Electoral Gazette of the United States"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEditHeadlines && (
              <button
                type="button"
                onClick={() => {
                  if (!editorOpen) syncDraftFromState();
                  setEditorOpen((v) => !v);
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/45 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Edit2 className="w-3.5 h-3.5" />
                {editorOpen ? "Close Front-Page Editor" : "Edit Headlines & Figures"}
              </button>
            )}
          </div>
        </div>

        {/* Prominent Dates, Election Countdowns & Press Freedom Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="bg-slate-950/75 border border-slate-800/90 rounded-xl px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1">
              <Calendar className="w-3 h-3 text-amber-400" /> Simulation Date
            </div>
            <div className="font-mono-num font-bold text-white mt-0.5 text-sm">
              {masthead.crisisDate || "2025-01-01"}
            </div>
            <div className="text-[10px] text-cyan-300 font-mono">
              Quarter Q{masthead.quarterNumber || 1} ({masthead.daysElapsed || 0}d)
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800/90 rounded-xl px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1">
              <Clock className="w-3 h-3 text-cyan-400" /> Next Settlement
            </div>
            <div className="font-mono-num font-bold text-white mt-0.5 text-sm">
              {masthead.nextPaymentDate || "2025-04-01"}
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              {masthead.daysUntilSettlement ?? 90} days remaining
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800/90 rounded-xl px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1">
              <Vote className="w-3 h-3 text-indigo-400" /> Next Midterms
            </div>
            <div className="font-mono-num font-bold text-white mt-0.5 text-sm">
              {masthead.nextMidtermDate || "2026-11-03"}
            </div>
            <div className="text-[10px] text-indigo-300">435 House + Senate</div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800/90 rounded-xl px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1">
              <Flag className="w-3 h-3 text-rose-400" /> Presidential Vote
            </div>
            <div className="font-mono-num font-bold text-white mt-0.5 text-sm">
              {masthead.nextElectionDate || "2028-11-07"}
            </div>
            <div className="text-[10px] text-rose-300">538 Electoral College</div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800/90 rounded-xl px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400" /> Press Climate
            </div>
            <div className="font-bold text-emerald-300 mt-0.5 text-xs truncate">
              {masthead.speechFreedomLabel || "Constitutional Std (1.15x)"}
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Reactivity: {Number(masthead.speechSensitivityMultiplier ?? 1.15).toFixed(2)}x
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800/90 rounded-xl px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1">
              <Users className="w-3 h-3 text-amber-300" /> Incumbent Approval
            </div>
            <div className="font-mono-num font-bold text-white mt-0.5 text-sm">
              {Number(poll.approvePct ?? 50).toFixed(1)}%{" "}
              <span
                className={`text-[11px] ${
                  Number(poll.netApproval ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                ({Number(poll.netApproval ?? 0) >= 0 ? "+" : ""}
                {Number(poll.netApproval ?? 0).toFixed(1)})
              </span>
            </div>
            <div className="text-[10px] text-slate-400">
              {poll.projectedWinner || usa.rulingParty} · {poll.leaderEv ?? 0} EV
            </div>
          </div>
        </div>

        {/* Admin Configurable Editorial Desk Drawer */}
        {canEditHeadlines && editorOpen && (
          <div className="rbac-unlocked bg-slate-950/95 border border-amber-500/40 rounded-xl p-4 space-y-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Front-Page Editorial Desk (Requires Headline Editor Permission)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveEditor("adopt_auto_draft")}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-cyan-300 cursor-pointer"
                >
                  Generate From Live Simulation
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveEditor("reset_to_auto")}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Revert Lead to Auto-Wire
                </button>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="p-1 rounded bg-slate-900 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1">Newspaper Masthead Title</label>
                <input
                  type="text"
                  value={draft.mastheadTitle || ""}
                  onChange={(e) => setDraft({ ...draft, mastheadTitle: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1">Masthead Tagline</label>
                <input
                  type="text"
                  value={draft.tagline || ""}
                  onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1">Lead Story Source Mode</label>
                <select
                  value={draft.mode || "auto"}
                  onChange={(e) => setDraft({ ...draft, mode: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                >
                  <option value="custom">Custom Admin Lead Headline</option>
                  <option value="auto">Automatic Live Simulation Wire</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1">
                  Front-Page Lead Headline {draft.mode !== "custom" && "(Switch mode to Custom to activate)"}
                </label>
                <input
                  type="text"
                  value={draft.leadHeadline || ""}
                  onChange={(e) => setDraft({ ...draft, leadHeadline: e.target.value, mode: "custom" })}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1">Lead Byline &amp; Desk</label>
                <input
                  type="text"
                  value={draft.leadByline || ""}
                  onChange={(e) => setDraft({ ...draft, leadByline: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] uppercase text-slate-400 mb-1">Subhead Deck</label>
                <input
                  type="text"
                  value={draft.leadSubhead || ""}
                  onChange={(e) => setDraft({ ...draft, leadSubhead: e.target.value, mode: "custom" })}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] uppercase text-slate-400 mb-1">Editorial Body Dispatch</label>
                <textarea
                  rows={3}
                  value={draft.leadBody || ""}
                  onChange={(e) => setDraft({ ...draft, leadBody: e.target.value, mode: "custom" })}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] uppercase text-slate-400 mb-1">
                  Optional Breaking Ticker Alert Banner
                </label>
                <input
                  type="text"
                  value={draft.breakingTickerOverride || ""}
                  onChange={(e) => setDraft({ ...draft, breakingTickerOverride: e.target.value })}
                  placeholder="Optional urgent alert prepended to the live wire"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-amber-200"
                />
              </div>
            </div>

            {/* Key Government Figures Editor */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Key Government Officeholders Strip
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs">
                {[
                  { key: "presidentName", label: "President" },
                  { key: "houseSpeakerName", label: "House Majority Leader" },
                  { key: "senateLeaderName", label: "Senate Majority Leader" },
                  { key: "fedChairName", label: "Federal Reserve Chair" },
                  { key: "treasurySecretaryName", label: "Treasury Secretary" },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-[10px] text-slate-400 mb-0.5">{f.label}</label>
                    <input
                      type="text"
                      value={draft.governmentFigures?.[f.key] || ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          governmentFigures: {
                            ...(draft.governmentFigures || {}),
                            [f.key]: e.target.value,
                          },
                        })
                      }
                      className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveEditor(null)}
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? "Publishing..." : "Publish Front Page"}
              </button>
            </div>
          </div>
        )}

        {/* Prominent Key Government Figures Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {figures.map((fig) => (
            <div
              key={fig.roleKey}
              className="bg-slate-950/80 border border-slate-800/90 rounded-xl p-3 flex flex-col justify-between gap-1.5"
              style={{ borderTopWidth: "2px", borderTopColor: fig.color || "#38bdf8" }}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400 uppercase font-semibold">
                <span className="truncate">{fig.office}</span>
                <span
                  className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono border border-slate-700 shrink-0"
                >
                  {fig.badge}
                </span>
              </div>
              <div className="font-bold text-sm text-white truncate">{fig.name}</div>
              <div className="flex items-center justify-between text-[10.5px] text-slate-400 gap-1">
                <span className="font-semibold flex items-center gap-1 truncate" style={{ color: fig.color }}>
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: fig.color }} />
                  {fig.party}
                </span>
                <span className="truncate text-right">{fig.detail}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main 12-Column Broadsheet Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 Columns: Lead Story + Good Governance Side Headlines + All Governance Matrix */}
        <div className="lg:col-span-8 space-y-5">
          {/* Featured Front-Page Lead Story */}
          <article className="bg-slate-900/85 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span
                className={`px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border ${
                  lead.isCustom
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : "bg-cyan-500/15 text-cyan-300 border-cyan-500/35"
                }`}
              >
                {lead.isCustom ? "Special Edition · Admin Headline" : "Lead Macro Dispatch · Auto-Wire"}
              </span>
              <span className="text-slate-400">
                {lead.byline || "By the Washington Economic & Political Desk"}
                {lead.updatedBy ? ` · Updated by ${lead.updatedBy}` : ""}
              </span>
            </div>

            <h3 className="font-serif-editorial text-2xl sm:text-3xl font-bold leading-tight text-white">
              {lead.headline || "United States Economy Charts Steady Course"}
            </h3>
            <p className="text-sm text-slate-300 font-medium leading-relaxed">
              {lead.subhead || ""}
            </p>

            <div className="space-y-2.5 text-xs sm:text-[13px] text-slate-300 leading-relaxed border-t border-slate-800/80 pt-3">
              {String(lead.body || "")
                .split("\n")
                .filter(Boolean)
                .map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
            </div>

            {/* Lead Story Economic Snapshots */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5">
                <div className="text-[10px] uppercase text-slate-400">US Aggregate GDP</div>
                <div className="text-base font-bold font-mono text-white">
                  {formatCompactCurrency(c.aggregateGdp || 0)}
                </div>
              </div>
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5">
                <div className="text-[10px] uppercase text-slate-400">1-Year GDP Outlook</div>
                <div
                  className={`text-base font-bold font-mono ${
                    growthPct >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {growthPct >= 0 ? "+" : ""}
                  {growthPct.toFixed(2)}%
                </div>
              </div>
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5">
                <div className="text-[10px] uppercase text-slate-400">U3 / Inflation CPI</div>
                <div className="text-base font-bold font-mono text-amber-300">
                  {unempPct.toFixed(1)}% · {cpiPct.toFixed(2)}%
                </div>
              </div>
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5">
                <div className="text-[10px] uppercase text-slate-400">Standard of Living</div>
                <div className="text-base font-bold font-mono text-blue-300">
                  {solVal.toFixed(1)} <span className="text-[10px] text-slate-400">/ 50</span>
                </div>
              </div>
            </div>
          </article>

          {/* Dynamic Good Governance Side-Headlines */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                  <Newspaper className="w-3.5 h-3.5 text-amber-400" />
                  Side Headlines: Good Governance Surges, Crises &amp; Structural Notes
                </h4>
                <p className="text-[11px] text-slate-400">
                  Automatically promotes dramatic increases, decreases, corruption shifts, or high-governance maluses.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {sideHeadlines.map((item) => {
                const st = getSeverityClasses(item.severity);
                const Icon = st.Icon;
                return (
                  <article
                    key={item.key}
                    className={`border rounded-xl p-4 space-y-2 shadow-lg ${st.border}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider border flex items-center gap-1 ${st.badge}`}
                      >
                        <Icon className="w-3 h-3" />
                        {item.severityLabel}
                      </span>
                      <span className="text-xs font-mono font-bold text-white">
                        {item.valueFormatted}
                      </span>
                    </div>

                    <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 flex items-center justify-between">
                      <span>{item.title}</span>
                      <span className={`font-mono ${st.deltaColor}`}>
                        {item.delta1QFormatted} ({item.deltaSinceQ1Formatted})
                      </span>
                    </div>

                    <h5 className="font-serif-editorial text-base font-bold text-white leading-snug">
                      {item.headline}
                    </h5>
                    <p className="text-[11.5px] text-slate-300 leading-relaxed">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>

            {/* Compact 9-Metric Governance Ticker Grid */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-2">
                Full Good Governance &amp; Institutional Integrity Scoreboard
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {govBoard.map((g) => (
                  <div
                    key={g.key}
                    className="bg-slate-950/75 border border-slate-800/80 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="text-slate-300 truncate">{g.title}</span>
                    <span className="font-mono font-bold text-white shrink-0">{g.valueFormatted}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Approval Rating Poll Box & Unified Map Preview */}
        <div className="lg:col-span-4 space-y-5">
          {/* National Mood & Incumbent Approval Poll Sidebar */}
          <section className="bg-slate-900/85 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  National Mood &amp; Approval Desk
                </h4>
                <p className="text-[10.5px] text-slate-400">
                  Incumbent Party: <strong className="text-white">{poll.incumbentParty || usa.rulingParty}</strong>
                </p>
              </div>
              <span
                className={`px-2 py-0.5 rounded-md font-mono text-xs font-bold border ${
                  Number(poll.netApproval ?? 0) >= 0
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                    : "bg-rose-500/15 text-rose-300 border-rose-500/40"
                }`}
              >
                Net {Number(poll.netApproval ?? 0) >= 0 ? "+" : ""}
                {Number(poll.netApproval ?? 0).toFixed(1)}
              </span>
            </div>

            {/* Job Approval Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-emerald-300">Approve {Number(poll.approvePct ?? 50).toFixed(1)}%</span>
                <span className="text-rose-300">Disapprove {Number(poll.disapprovePct ?? 50).toFixed(1)}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden flex">
                <div
                  className="bg-emerald-500 h-full"
                  style={{ width: `${Number(poll.approvePct ?? 50)}%` }}
                />
                <div
                  className="bg-rose-500 h-full"
                  style={{ width: `${Number(poll.disapprovePct ?? 50)}%` }}
                />
              </div>
            </div>

            {/* Right Direction vs Wrong Track */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-semibold">
                <span className="text-cyan-300">Right Direction {Number(poll.rightDirectionPct ?? 50).toFixed(1)}%</span>
                <span className="text-amber-300">Wrong Track {Number(poll.wrongTrackPct ?? 50).toFixed(1)}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden flex">
                <div
                  className="bg-cyan-500 h-full"
                  style={{ width: `${Number(poll.rightDirectionPct ?? 50)}%` }}
                />
                <div
                  className="bg-amber-500 h-full"
                  style={{ width: `${Number(poll.wrongTrackPct ?? 50)}%` }}
                />
              </div>
            </div>

            {/* Household Finances vs Prior Election */}
            <div className="bg-slate-950/75 border border-slate-800/80 rounded-xl p-2.5 space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Finances vs. Last Election
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-xs">
                <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg py-1">
                  <div className="text-[9px] text-emerald-300 uppercase">Better</div>
                  <div className="font-bold text-white">{poll.financialSituation?.betterOffPct ?? 34}%</div>
                </div>
                <div className="bg-slate-800/60 border border-slate-700 rounded-lg py-1">
                  <div className="text-[9px] text-slate-300 uppercase">Same</div>
                  <div className="font-bold text-white">{poll.financialSituation?.samePct ?? 33}%</div>
                </div>
                <div className="bg-rose-500/10 border border-rose-500/25 rounded-lg py-1">
                  <div className="text-[9px] text-rose-300 uppercase">Worse</div>
                  <div className="font-bold text-white">{poll.financialSituation?.worseOffPct ?? 33}%</div>
                </div>
              </div>
            </div>

            {/* Government Fatigue Equilibrium Snapshot */}
            <div className="bg-slate-950/75 border border-slate-800/80 rounded-xl p-2.5 space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400 font-semibold">Gov Fatigue Equilibrium</span>
                <span className="font-mono font-bold text-amber-300">
                  {Number(poll.governmentFatigue ?? 0).toFixed(1)}% → {Number(poll.fatigueEquilibrium ?? 24).toFixed(1)}%
                </span>
              </div>
              <div className="text-[10px] text-slate-400 flex justify-between">
                <span>{poll.fatigueStatusLabel || "Fresh Mandate"}</span>
                <span className="font-mono">{Number(poll.frustrationSpeedPct ?? 16).toFixed(1)}%/qtr speed</span>
              </div>
            </div>

            {/* Top Voter Issues */}
            {Array.isArray(poll.topIssues) && poll.topIssues.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Top Voter Issues
                </div>
                {poll.topIssues.map((iss) => (
                  <div key={iss.id} className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 truncate">{iss.label}</span>
                    <span className="font-mono text-white shrink-0 flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: iss.leaderColor || "#38bdf8" }}
                      />
                      {iss.pct}% ({iss.leaderParty})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Compact Unified Atlas Preview & Quick Desk Navigation */}
          <section className="bg-slate-900/85 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
              <Globe2 className="w-3.5 h-3.5 text-cyan-400" />
              National Vector Atlas Preview
            </div>

            <UnifiedUsAtlas
              state={state}
              selectedStateName={previewState}
              onSelectState={(st) => st && setPreviewState(st)}
              initialMapId="electoral_cnn"
              compactMode={true}
              onOpenFullAtlas={(mapId) => onOpenFullAtlas?.(mapId)}
            />

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenFullAtlas?.("electoral_cnn")}
                className="px-2.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-cyan-300 flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Globe2 className="w-3.5 h-3.5" /> Map Creator
              </button>
              <button
                type="button"
                onClick={() => onOpenCabinet?.()}
                className="px-2.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-emerald-300 flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Sliders className="w-3.5 h-3.5" /> Fiscal Cabinet
              </button>
              <button
                type="button"
                onClick={() => onOpenElections?.()}
                className="px-2.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-amber-300 flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Vote className="w-3.5 h-3.5" /> CNN Forecast
              </button>
              <button
                type="button"
                onClick={() => onOpenPartyStudio?.()}
                className="px-2.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-purple-300 flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Flag className="w-3.5 h-3.5" /> Party Studio
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
