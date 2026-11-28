import React, { useState } from "react";
import {
  BookOpen,
  X,
  Layers,
  Sliders,
  Brush,
  Scissors,
  Cpu,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

const TUTORIAL_STEPS = [
  {
    id: "preloaded",
    title: "1. Pre-Loaded Atlas & County Drill-Down",
    badge: "Basics",
    Icon: Layers,
    color: "text-cyan-300 border-cyan-500/40 bg-cyan-500/15",
    summary:
      "Every user (including Public View) can switch instantaneously across 6 vector U.S. maps and zoom from national level down to individual counties.",
    bullets: [
      "Click any pill along the top bar — CNN Electoral, State GDP, Natural Resources, Services & STEM, Federalism, or Approval & Mood — to switch views without losing your selected state.",
      "Turn on Basins or Clusters buttons to overlay exact USGS/EIA resource pins and BEA metro service hubs.",
      "Click any state, then press Counties (...) on the toolbar to open that state's (or custom split state's) county-level footprint map.",
    ],
    example: "Example: Open Services & STEM → toggle Clusters ON → click California to inspect Silicon Valley and Los Angeles metro intensity.",
    actionId: "toggle_counties",
    actionLabel: "Try County View on Selected State",
    requiresManage: false,
  },
  {
    id: "weighted",
    title: "2. Custom Metric & Weighted Composite Maps",
    badge: "Map Creator",
    Icon: Sliders,
    color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/15",
    summary:
      "Combine up to 4 state metrics into your own weighted score and save it as a public or draft map layer.",
    bullets: [
      "Click + Create Map on the Atlas toolbar (requires Map Creator permission).",
      "Choose Mode 1 (Single Metric Explorer) to chart any of 20 state metrics, OR Mode 2 (Weighted Composite Builder) to blend multiple variables like 50% Hydrocarbons + 50% STEM Talent.",
      "Pick one of 6 color palettes, set your unit suffix (e.g., pts or %), choose label style, and hit Save & Publish Map so all public spectators can browse it.",
    ],
    example: "Example: Blend 40% Oil & Gas + 40% Cloud Infrastructure + 20% Federal Adherence to map an Energy-Tech Corridor Index.",
    actionId: "open_creator_weighted",
    actionLabel: "Launch Weighted Map Creator",
    requiresManage: true,
  },
  {
    id: "paint",
    title: "3. Custom State Paint Brush & Scenario Overrides",
    badge: "Paint Mode",
    Icon: Brush,
    color: "text-amber-300 border-amber-500/40 bg-amber-500/15",
    summary:
      "Color individual states directly on the live U.S. map to draw custom coalitions, trade compacts, or override exceptions.",
    bullets: [
      "Inside Map Creator Studio, switch to Mode 3 (Custom State Paint Brush) or turn on Click-to-Paint States on Map.",
      "Select a preset swatch (Core Coalition, Battleground, Energy & Trade Bloc) or pick any hex color, score, and category label.",
      "Click states right on the U.S. SVG canvas above — overrides preview live and save into your custom map.",
    ],
    example: "Example: Paint Texas, Louisiana, and Oklahoma emerald as a Gulf Energy Compact while leaving other states on the base metric scale.",
    actionId: "open_creator_paint",
    actionLabel: "Open Paint Brush Studio",
    requiresManage: true,
  },
  {
    id: "split_borders",
    title: "4. Split States by Physically Drawing Borders",
    badge: "State Splitter",
    Icon: Scissors,
    color: "text-rose-300 border-rose-500/40 bg-rose-500/15",
    summary:
      "Partition any canonical state (e.g., California or Texas) — or split a custom state again — by physically drawing its new border line.",
    bullets: [
      "Select a state and click Split State (Draw Border) in the Atlas toolbar or State Dossier.",
      "Draw directly across the state polygon on the zoomed canvas using Click-and-Drag freehand OR Point-by-Point clicks (auto-extends cleanly to state borders).",
      "Watch both halves preview live in Cyan and Amber: existing Service Clusters and Resource Basins are automatically awarded to whichever side contains their real geographic coordinates!",
    ],
    example: "Example: Slice California horizontally across the Central Valley — Silicon Valley & San Francisco land in North CA, while Los Angeles & San Diego land in South CA.",
    actionId: "open_splitter",
    actionLabel: "Open Border-Drawing State Splitter",
    requiresManage: true,
  },
  {
    id: "clusters",
    title: "5. Configure Clusters Separately & Restore States",
    badge: "Regional Hubs",
    Icon: Cpu,
    color: "text-purple-300 border-purple-500/40 bg-purple-500/15",
    summary:
      "Every partitioned state's clusters and resource basins can be tuned independently — changing its GDP weight, endowments, electoral votes, and map pins.",
    bullets: [
      "In the Split Wizard (or anytime later via Configure Clusters), adjust each cluster's Intensity (10%–200%), change its type (Tech, Finance, STEM, Oil/Gas, Port, etc.), add brand-new pinned clusters on the canvas, or transfer borderland hubs between sister states.",
      "Set custom Names, 2–3 letter Codes, Capitals, and Partisan Lean for each territory.",
      "All 6 Atlas maps, the CNN Election Forecast, Congress House/Senate seats, and County drill-down immediately reflect your custom states. Use Restore Original State anytime to revert.",
    ],
    example: "Example: Boost Austin Silicon Hills to 160% intensity and add a new Port terminal to transform a split state's Services & Trade profile.",
    actionId: "open_splitter",
    actionLabel: "Try Configuring a Split State",
    requiresManage: true,
  },
];

export default function MapCreatorTutorialModal({
  isOpen,
  onClose,
  canManageMaps = false,
  selectedStateName = "California",
  onAction,
}) {
  const [stepIdx, setStepIdx] = useState(0);
  if (!isOpen) return null;

  const step = TUTORIAL_STEPS[stepIdx] || TUTORIAL_STEPS[0];
  const Icon = step.Icon;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="rbac-unlocked w-full max-w-3xl bg-[#0b1120] border border-cyan-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-900/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Map Creator &amp; Border-Drawing State Splitter Tutorial
              </h3>
              <p className="text-[11px] text-slate-400">
                Step-by-step interactive guide ({stepIdx + 1} of {TUTORIAL_STEPS.length})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Navigation Pills */}
        <div className="px-5 py-2.5 border-b border-slate-800/80 bg-slate-950/60 flex flex-wrap gap-1.5">
          {TUTORIAL_STEPS.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 border cursor-pointer transition ${
                idx === stepIdx
                  ? st.color
                  : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              <CheckCircle2 className={`w-3 h-3 ${idx < stepIdx ? "text-emerald-400" : "opacity-60"}`} />
              <span>{st.badge}</span>
            </button>
          ))}
        </div>

        {/* Step Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${step.color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-bold text-white">{step.title}</h4>
              <p className="text-xs text-slate-300 leading-relaxed">{step.summary}</p>
            </div>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2.5">
            {step.bullets.map((b, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-200 leading-relaxed">
                <span className="w-5 h-5 rounded-full bg-slate-900 border border-slate-700 text-[10px] font-mono font-bold text-cyan-300 flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{b}</span>
              </div>
            ))}
          </div>

          <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-xl p-3 text-xs text-cyan-200">
            <strong>Workflow Tip:</strong> {step.example}
          </div>

          {step.requiresManage && !canManageMaps && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2 text-[11px] text-amber-200">
              Note: You are currently in <strong>Public Read-Only View</strong> (or lack the{" "}
              <code>manage_maps</code> role). Sign in via Approved Telegram 2FA with Cartography &amp; Map Creator access to execute edits.
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-900/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-xs font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Previous
            </button>
            {stepIdx < TUTORIAL_STEPS.length - 1 && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {(!step.requiresManage || canManageMaps) && onAction && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAction(step.actionId, selectedStateName);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-cyan-500/20"
              >
                <span>{step.actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
