import React from "react";
import {
  Palette,
  Sliders,
  Brush,
  Save,
  Trash2,
  X,
  Download,
  Globe2,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  BookOpen,
  Scissors,
} from "lucide-react";
import {
  MAP_METRIC_CATALOG,
  MAP_COLOR_PALETTES,
} from "../data/preloadedMapsCatalog";

const PAINT_SWATCHES = [
  { color: "#3b82f6", label: "Core Coalition", value: 90 },
  { color: "#ef4444", label: "Opposition Anchor", value: 15 },
  { color: "#10b981", label: "Strategic Growth", value: 85 },
  { color: "#eab308", label: "Battleground / Pivot", value: 50 },
  { color: "#8b5cf6", label: "Tech / Innovation Hub", value: 80 },
  { color: "#06b6d4", label: "Energy & Trade Bloc", value: 75 },
  { color: "#f97316", label: "Supply Bottleneck", value: 30 },
];

export default function MapCreatorDrawer({
  draft,
  onDraftChange,
  paintBrush,
  onPaintBrushChange,
  selectedStateName,
  onOpenTutorial,
  onOpenStateSplitter,
  onSave,
  onDelete,
  onCancel,
  saving = false,
}) {
  if (!draft) return null;

  const isExisting = Boolean(draft.id && draft.kind === "custom");
  const weightsObj = draft.formulaWeights || {};
  const weightEntries = Object.entries(weightsObj);
  const weightTotal = weightEntries.reduce((s, [, v]) => s + (Number(v) || 0), 0);

  const setField = (key, val) => {
    onDraftChange({ ...draft, [key]: val });
  };

  const setOverlay = (key, checked) => {
    onDraftChange({
      ...draft,
      overlays: { ...(draft.overlays || {}), [key]: checked },
    });
  };

  const handleWeightChange = (metricId, val) => {
    const next = { ...weightsObj, [metricId]: Math.max(0, Math.min(100, Number(val) || 0)) };
    setField("formulaWeights", next);
  };

  const handleAddWeightMetric = () => {
    const unused = MAP_METRIC_CATALOG.find((m) => weightsObj[m.id] === undefined);
    if (!unused) return;
    setField("formulaWeights", { ...weightsObj, [unused.id]: 25 });
  };

  const handleRemoveWeightMetric = (metricId) => {
    if (weightEntries.length <= 1) return;
    const next = { ...weightsObj };
    delete next[metricId];
    setField("formulaWeights", next);
  };

  const applyBrushToSelectedState = () => {
    if (!selectedStateName) return;
    const nextOverrides = {
      ...(draft.manualStateValues || {}),
      [selectedStateName]: {
        value: Number(paintBrush.value) || 50,
        label: paintBrush.label || "Custom Override",
        overrideColor: paintBrush.color || "#06b6d4",
      },
    };
    setField("manualStateValues", nextOverrides);
  };

  const clearStateOverride = (stateName) => {
    const next = { ...(draft.manualStateValues || {}) };
    delete next[stateName];
    setField("manualStateValues", next);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(draft.title || "custom_map").toLowerCase().replace(/[^a-z0-9]+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const overrideEntries = Object.entries(draft.manualStateValues || {});

  return (
    <div className="rbac-unlocked bg-slate-950/90 border border-cyan-500/40 rounded-xl p-4 space-y-4 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
            <Palette className="w-4 h-4 text-cyan-300" />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {isExisting ? `Edit Custom Map: ${draft.title}` : "Map Creator Studio — New Vector Layer"}
            </h3>
            <p className="text-[11px] text-slate-400">
              Changes preview live on the U.S. Atlas above. Click Save to publish for all spectators.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/35 text-[11px] font-semibold text-cyan-300 flex items-center gap-1 cursor-pointer"
              title="Open interactive Map Creator & Border Splitter Tutorial"
            >
              <BookOpen className="w-3 h-3" />
              Tutorial
            </button>
          )}
          {onOpenStateSplitter && (
            <button
              type="button"
              onClick={() => onOpenStateSplitter(selectedStateName || "California", "split")}
              className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-[11px] font-semibold text-rose-200 flex items-center gap-1 cursor-pointer"
              title="Draw a border inside a state to split it and configure clusters"
            >
              <Scissors className="w-3 h-3" />
              Split State
            </button>
          )}
          <button
            type="button"
            onClick={handleExportJson}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
            title="Download map configuration JSON"
          >
            <Download className="w-3 h-3" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 cursor-pointer"
            title="Close Map Creator"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick-Start Guide Strip */}
      <div className="bg-slate-900/75 border border-slate-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
        <span>
          <strong>Quick Guide:</strong> Pick a <strong>Mode</strong> (Metric / Weighted Blend / Paint Brush), customize palette &amp; labels below, or use{" "}
          <strong className="text-rose-300">Split State</strong> to draw borders &amp; partition state clusters.
        </span>
        {onOpenTutorial && (
          <button
            type="button"
            onClick={onOpenTutorial}
            className="text-cyan-300 hover:text-cyan-200 underline font-semibold cursor-pointer shrink-0"
          >
            Walkthrough (5 steps)
          </button>
        )}
      </div>

      {/* Title & Subtitle */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Map Title *
          </label>
          <input
            type="text"
            value={draft.title || ""}
            onChange={(e) => setField("title", e.target.value)}
            placeholder="e.g. Sunbelt High-Tech Energy Corridor"
            className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-400"
          />
        </div>
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Subtitle / Legend Caption
          </label>
          <input
            type="text"
            value={draft.subtitle || ""}
            onChange={(e) => setField("subtitle", e.target.value)}
            placeholder="Describe what this custom map highlights"
            className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
          />
        </div>
      </div>

      {/* Authoring Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "metric", label: "1. Single Metric Explorer", icon: Globe2 },
          { id: "weighted_formula", label: "2. Weighted Composite Builder", icon: Sliders },
          { id: "manual_paint", label: "3. Custom State Paint Brush", icon: Brush },
        ].map((mode) => {
          const Icon = mode.icon;
          const active = draft.dataMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                setField("dataMode", mode.id);
                if (mode.id === "manual_paint") {
                  onPaintBrushChange({ ...paintBrush, active: true });
                } else {
                  onPaintBrushChange({ ...paintBrush, active: false });
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 border cursor-pointer transition ${
                active
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50"
                  : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {mode.label}
            </button>
          );
        })}
      </div>

      {/* Mode Specific Controls */}
      {draft.dataMode === "metric" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-3">
          <div className="md:col-span-2">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              State Dataset Variable
            </label>
            <select
              value={draft.metricKey || "geoComposite"}
              onChange={(e) => setField("metricKey", e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              {MAP_METRIC_CATALOG.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.shortLabel})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Scale Mapping
            </label>
            <select
              value={draft.scaleType || "sequential"}
              onChange={(e) => setField("scaleType", e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="sequential">Sequential Gradient (Low → High)</option>
              <option value="diverging">Diverging Contrast Scale</option>
            </select>
          </div>
        </div>
      )}

      {draft.dataMode === "weighted_formula" && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-semibold text-cyan-200">
              Weighted Composite Index (normalized automatically from sum {weightTotal})
            </div>
            {weightEntries.length < 4 && (
              <button
                type="button"
                onClick={handleAddWeightMetric}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-cyan-300 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Variable
              </button>
            )}
          </div>

          <div className="space-y-2">
            {weightEntries.map(([metricId, weightVal]) => {
              const sharePct = weightTotal > 0 ? Math.round((Number(weightVal) / weightTotal) * 100) : 0;
              return (
                <div key={metricId} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <select
                    value={metricId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const next = {};
                      for (const [k, v] of Object.entries(weightsObj)) {
                        next[k === metricId ? nextId : k] = v;
                      }
                      setField("formulaWeights", next);
                    }}
                    className="col-span-5 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] text-white"
                  >
                    {MAP_METRIC_CATALOG.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={weightVal}
                    onChange={(e) => handleWeightChange(metricId, e.target.value)}
                    className="col-span-5 accent-cyan-400"
                  />
                  <span className="col-span-1 font-mono text-[11px] text-cyan-300 text-right">
                    {sharePct}%
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveWeightMetric(metricId)}
                    disabled={weightEntries.length <= 1}
                    className="col-span-1 p-1 text-slate-400 hover:text-rose-400 disabled:opacity-30 cursor-pointer"
                    title="Remove factor"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Paint / Override Tool (Primary in manual_paint, optional in metric/formula) */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brush className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-[11px] font-semibold text-white">
              State Paint Brush &amp; Custom Overrides ({overrideEntries.length} states customized)
            </span>
          </div>
          <label className="flex items-center gap-1.5 text-[11px] text-amber-300 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(paintBrush.active)}
              onChange={(e) =>
                onPaintBrushChange({ ...paintBrush, active: e.target.checked })
              }
              className="accent-amber-400"
            />
            Click-to-Paint States on Map
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PAINT_SWATCHES.map((sw) => (
            <button
              key={sw.label}
              type="button"
              onClick={() =>
                onPaintBrushChange({
                  ...paintBrush,
                  active: true,
                  color: sw.color,
                  label: sw.label,
                  value: sw.value,
                })
              }
              className={`px-2 py-1 rounded-md text-[10px] font-semibold flex items-center gap-1.5 border cursor-pointer ${
                paintBrush.color === sw.color
                  ? "bg-slate-800 border-white text-white"
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sw.color }} />
              {sw.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end text-xs">
          <div>
            <label className="block text-[10px] text-slate-400 mb-0.5">Paint Color</label>
            <input
              type="color"
              value={paintBrush.color || "#06b6d4"}
              onChange={(e) => onPaintBrushChange({ ...paintBrush, color: e.target.value })}
              className="w-full h-8 rounded bg-slate-950 border border-slate-700 cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-0.5">Category / Note</label>
            <input
              type="text"
              value={paintBrush.label || ""}
              onChange={(e) => onPaintBrushChange({ ...paintBrush, label: e.target.value })}
              placeholder="e.g. Swing Anchor"
              className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-0.5">Numeric Score</label>
            <input
              type="number"
              value={paintBrush.value ?? 85}
              onChange={(e) =>
                onPaintBrushChange({ ...paintBrush, value: Number(e.target.value) })
              }
              className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs font-mono text-white"
            />
          </div>
          <button
            type="button"
            onClick={applyBrushToSelectedState}
            disabled={!selectedStateName}
            className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-semibold text-[11px] cursor-pointer disabled:opacity-40"
          >
            Paint {selectedStateName || "State"}
          </button>
        </div>

        {overrideEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
            {overrideEntries.map(([stName, entry]) => (
              <span
                key={stName}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-slate-950 border border-slate-700 text-slate-200"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: entry.overrideColor || "#06b6d4" }}
                />
                {stName}
                <button
                  type="button"
                  onClick={() => clearStateOverride(stName)}
                  className="text-slate-400 hover:text-rose-400 ml-0.5 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => setField("manualStateValues", {})}
              className="text-[10px] text-rose-300 hover:text-rose-200 flex items-center gap-1 ml-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Clear All
            </button>
          </div>
        )}
      </div>

      {/* Palette, Labels & Overlays */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Color Palette
          </label>
          <select
            value={draft.colorPalette || "emerald_surge"}
            onChange={(e) => setField("colorPalette", e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
          >
            {Object.values(MAP_COLOR_PALETTES).map((pal) => (
              <option key={pal.id} value={pal.id}>
                {pal.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Map Badges &amp; Unit Suffix
          </label>
          <div className="flex gap-2">
            <select
              value={draft.showLabels || "code_value"}
              onChange={(e) => setField("showLabels", e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
            >
              <option value="code_value">Code + Value</option>
              <option value="code_only">State Code Only</option>
              <option value="none">No Text Labels</option>
            </select>
            <input
              type="text"
              value={draft.unitSuffix || ""}
              onChange={(e) => setField("unitSuffix", e.target.value)}
              placeholder="pts / %"
              className="w-16 px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Reference Pins &amp; Visibility
          </label>
          <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-slate-300">
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(draft.overlays?.resourceBasins)}
                onChange={(e) => setOverlay("resourceBasins", e.target.checked)}
                className="accent-amber-400"
              />
              Basins
            </label>
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(draft.overlays?.serviceClusters)}
                onChange={(e) => setOverlay("serviceClusters", e.target.checked)}
                className="accent-cyan-400"
              />
              Clusters
            </label>
            <button
              type="button"
              onClick={() => setField("published", draft.published === false)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border flex items-center gap-1 cursor-pointer ${
                draft.published !== false
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-slate-800 text-slate-300 border-slate-700"
              }`}
            >
              {draft.published !== false ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              {draft.published !== false ? "Published (Public)" : "Draft"}
            </button>
          </div>
        </div>
      </div>

      {/* Footer Save / Delete */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
        {isExisting && onDelete ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => onDelete(draft.id)}
            className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Custom Map
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !String(draft.title || "").trim()}
            onClick={() => onSave(draft)}
            className="px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-cyan-500/20"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "Saving..." : isExisting ? "Update Custom Map" : "Save & Publish Map"}
          </button>
        </div>
      </div>
    </div>
  );
}
