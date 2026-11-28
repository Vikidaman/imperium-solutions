import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  Layers,
  Plus,
  Edit2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Brush,
  MapPin,
  Tv,
  Globe2,
  ArrowUpRight,
  Pickaxe,
  Cpu,
  BookOpen,
  Scissors,
  Undo2,
} from "lucide-react";
import {
  PRELOADED_MAPS_CATALOG,
  MAP_METRIC_BY_ID,
  buildStateMetricsLookup,
  evaluateStateMapLayer,
  getEffectiveMapMarkers,
} from "../data/preloadedMapsCatalog";
import { US_STATES_CATALOG } from "../data/usStatesData";
import { STATE_FIPS_BY_NAME } from "../../server/simplifiedSeedConfig";
import {
  NORTHEAST_CALLOUT_CODES,
  US_COUNTIES_GEO,
  getEffectiveProjectedStateFeatures,
  projectGeoPointForState,
} from "../utils/usMapProjection";
import {
  filterCountiesForSplitPolygons,
  invertGeoPointForState,
} from "../utils/statePolygonSplitter";
import MapCreatorDrawer from "./MapCreatorDrawer";
import MapCreatorTutorialModal from "./MapCreatorTutorialModal";
import StateBorderSplitterModal from "./StateBorderSplitterModal";

function CountyDrilldownSvg({ stateName, stateMetric, activeMap, stateColor }) {
  const customState = stateMetric?.customState || null;
  const rootStateName = stateMetric?.rootStateName || stateName;
  const fips = STATE_FIPS_BY_NAME[rootStateName] || "";
  const [hoveredCountyId, setHoveredCountyId] = useState(null);

  const countyModel = useMemo(() => {
    if (!fips) return { paths: [] };
    let feats = US_COUNTIES_GEO.features.filter((f) =>
      String(f.id || "").padStart(5, "0").startsWith(fips)
    );
    if (feats.length === 0) return { paths: [] };

    const normLon = (lon) => (fips === "02" && lon > 0 ? lon - 360 : lon);
    const iterateRings = (geom, fn) => {
      if (!geom) return;
      if (geom.type === "Polygon") {
        for (const r of geom.coordinates) fn(r);
      } else if (geom.type === "MultiPolygon") {
        for (const poly of geom.coordinates) {
          for (const r of poly) fn(r);
        }
      }
    };

    // If inspecting a custom split state, filter counties inside its drawn border polygons (or nearest fallback)
    if (customState?.svgPolygons?.length > 0) {
      feats = filterCountiesForSplitPolygons(
        feats,
        customState.svgPolygons,
        rootStateName,
        fips
      );
    }

    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const feat of feats) {
      iterateRings(feat.geometry, (ring) => {
        for (const [rawLon, lat] of ring) {
          const lon = normLon(rawLon);
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }
      });
    }

    const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
    const cosLat = Math.max(0.25, Math.cos(midLatRad));
    const spanLon = Math.max(0.05, (maxLon - minLon) * cosLat);
    const spanLat = Math.max(0.05, maxLat - minLat);
    const W = 640;
    const H = 360;
    const pad = 22;
    const scale = Math.min((W - pad * 2) / spanLon, (H - pad * 2) / spanLat);
    const offX = (W - spanLon * scale) / 2;
    const offY = (H - spanLat * scale) / 2;

    const projPt = (rawLon, lat) => {
      const lon = normLon(rawLon);
      return [offX + (lon - minLon) * cosLat * scale, offY + (maxLat - lat) * scale];
    };

    const clusters = stateMetric?.elec?.federalism?.primaryClusters || stateMetric?.serviceClusters || [];
    const basins = stateMetric?.elec?.federalism?.primaryBasins || stateMetric?.resourceBasins || [];
    const elec = stateMetric?.elec;
    const shares = elec?.shares || [];
    const runnerColor = shares[1]?.color || "#64748b";
    const winParty = shares[0]?.name || stateMetric?.winner || "Democratic";
    const isMetroBlue = ["Democratic", "Progressive Labor", "Centrist Technocrats"].includes(winParty);

    const paths = feats.map((feat) => {
      let d = "";
      let sumLon = 0;
      let sumLat = 0;
      let cnt = 0;
      iterateRings(feat.geometry, (ring) => {
        for (let i = 0; i < ring.length; i++) {
          const [rawLon, lat] = ring[i];
          sumLon += normLon(rawLon);
          sumLat += lat;
          cnt++;
          const [px, py] = projPt(rawLon, lat);
          d += `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
        }
        d += "Z";
      });

      const cLon = cnt ? sumLon / cnt : (minLon + maxLon) / 2;
      const cLat = cnt ? sumLat / cnt : (minLat + maxLat) / 2;
      let metroPull = 0;
      let nearestHub = "";
      let bestMetroDist = Infinity;
      for (const cl of clusters) {
        if (!Array.isArray(cl.coords)) continue;
        const dist = Math.hypot(cLon - normLon(cl.coords[0]), cLat - cl.coords[1]);
        metroPull += Math.exp(-(dist * dist) / 0.85) * ((cl.intensity ?? 100) / 100);
        if (dist < bestMetroDist) {
          bestMetroDist = dist;
          nearestHub = cl.name;
        }
      }

      let resourcePull = 0;
      let nearestBasin = "";
      let bestBasinDist = Infinity;
      for (const b of basins) {
        if (!Array.isArray(b.coords)) continue;
        const dist = Math.hypot(cLon - normLon(b.coords[0]), cLat - b.coords[1]);
        resourcePull += Math.exp(-(dist * dist) / 1.15) * ((b.intensity ?? 100) / 100);
        if (dist < bestBasinDist) {
          bestBasinDist = dist;
          nearestBasin = b.name;
        }
      }

      const idStr = String(feat.id || "00000").padStart(5, "0");
      const hashJitter = (((parseInt(idStr, 10) * 37) % 100) / 100 - 0.5) * 0.25;
      let fill = stateColor || "#38bdf8";
      let opacity = 0.72;
      let profile = `Standard County (#${idStr})`;

      if (activeMap?.id === "electoral_cnn" || activeMap?.mode === "electoral") {
        const urbanScore = metroPull * 1.15 - resourcePull * 0.5 + hashJitter;
        const favorsWin = isMetroBlue ? urbanScore > 0.2 : urbanScore < 0.55;
        fill = favorsWin ? stateColor : runnerColor;
        opacity = Math.max(0.45, Math.min(0.92, 0.58 + Math.abs(urbanScore) * 0.3));
        profile = metroPull >= 0.45 ? `Metro Cluster (${nearestHub || "Core"})` : resourcePull >= 0.4 ? `Extractive / Rural (${nearestBasin || "Basin"})` : "Suburban / Corridor";
      } else {
        const densityBias = activeMap?.id === "natural_resources" ? resourcePull : metroPull;
        opacity = Math.max(0.35, Math.min(0.95, 0.45 + densityBias * 0.45 + hashJitter * 0.4));
        profile = nearestHub ? `Proximity: ${nearestHub}` : nearestBasin ? `Proximity: ${nearestBasin}` : "County Subdivision";
      }

      return {
        id: idStr,
        name: feat.properties?.name || `County #${idStr}`,
        d,
        fill,
        opacity,
        profile,
      };
    });

    let splitBorderPathD = "";
    if (customState?.svgPolygons?.length > 0) {
      splitBorderPathD = customState.svgPolygons
        .filter((ring) => Array.isArray(ring) && ring.length >= 3)
        .map((ring) => {
          let seg = "";
          for (let i = 0; i < ring.length; i++) {
            const [lon, lat] = invertGeoPointForState(ring[i][0], ring[i][1], rootStateName);
            const [px, py] = projPt(lon, lat);
            seg += `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
          }
          return seg + "Z";
        })
        .join(" ");
    }

    return { paths, splitBorderPathD };
  }, [fips, rootStateName, customState, stateName, stateMetric, activeMap, stateColor]);

  const hovered = countyModel.paths.find((p) => p.id === hoveredCountyId) || null;

  return (
    <div className="bg-[#070d18] border border-slate-800 rounded-xl p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="font-bold text-cyan-300">
            {stateName} — County-Level Impression ({countyModel.paths.length} Counties)
          </span>
          {customState && (
            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[9.5px] font-bold uppercase">
              Split from {rootStateName}
            </span>
          )}
        </div>
        <span className="text-slate-400">
          {hovered ? `${hovered.name} (${hovered.profile})` : "Hover any county polygon to inspect local footprint"}
        </span>
      </div>
      <svg viewBox="0 0 640 360" className="w-full h-auto max-h-[360px]">
        {countyModel.paths.map((cp) => (
          <path
            key={cp.id}
            d={cp.d}
            fill={cp.fill}
            fillOpacity={cp.opacity}
            stroke={hoveredCountyId === cp.id ? "#ffffff" : "#090d16"}
            strokeWidth={hoveredCountyId === cp.id ? 1.4 : 0.45}
            onMouseEnter={() => setHoveredCountyId(cp.id)}
            onMouseLeave={() => setHoveredCountyId(null)}
            className="cursor-pointer transition-opacity"
          >
            <title>
              {cp.name} — {cp.profile}
            </title>
          </path>
        ))}
        {countyModel.splitBorderPathD && (
          <path
            d={countyModel.splitBorderPathD}
            fill="none"
            stroke="#22d3ee"
            strokeWidth="1.6"
            strokeDasharray="5 3"
            className="pointer-events-none"
          />
        )}
      </svg>
    </div>
  );
}

export default function UnifiedUsAtlas({
  state,
  selectedStateName = "California",
  onSelectState,
  initialMapId = "electoral_cnn",
  canManageMaps = false,
  onSaveCustomMap,
  onDeleteCustomMap,
  onSplitState,
  onUpdateCustomState,
  onRestoreRootState,
  splitterRequest = null,
  onClearSplitterRequest,
  compactMode = false,
  onOpenFullAtlas,
}) {
  const [selectedMapId, setSelectedMapId] = useState(initialMapId || "electoral_cnn");
  const [subMetricKey, setSubMetricKey] = useState(null);
  const [federalismSubMode, setFederalismSubMode] = useState("adherence");
  const [highlightTossups, setHighlightTossups] = useState(true);
  const [showResourcePins, setShowResourcePins] = useState(false);
  const [showServicePins, setShowServicePins] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [countyViewOpen, setCountyViewOpen] = useState(false);
  const [hoveredState, setHoveredState] = useState(null);

  const [creatorDraft, setCreatorDraft] = useState(null);
  const [paintBrush, setPaintBrush] = useState({
    active: false,
    color: "#3b82f6",
    label: "Strategic Growth",
    value: 85,
  });
  const [savingCustomMap, setSavingCustomMap] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [splitterModal, setSplitterModal] = useState({
    open: false,
    mode: "split",
    stateName: selectedStateName || "California",
  });

  useEffect(() => {
    if (initialMapId) {
      setSelectedMapId(initialMapId);
    }
  }, [initialMapId]);

  const lastHandledSplitSeqRef = useRef(0);

  useEffect(() => {
    if (
      splitterRequest &&
      splitterRequest.seq &&
      splitterRequest.seq !== lastHandledSplitSeqRef.current
    ) {
      lastHandledSplitSeqRef.current = splitterRequest.seq;
      setSplitterModal({
        open: true,
        mode: splitterRequest.mode || "split",
        stateName: splitterRequest.stateName || "California",
      });
    }
  }, [splitterRequest]);

  const customMaps = useMemo(() => {
    const raw = Array.isArray(state?.customMaps) ? state.customMaps : [];
    return raw.filter((m) => m.published !== false || canManageMaps);
  }, [state?.customMaps, canManageMaps]);

  const allAvailableMaps = useMemo(() => {
    if (compactMode) {
      return PRELOADED_MAPS_CATALOG.filter((m) =>
        ["electoral_cnn", "state_gdp", "approval_mood"].includes(m.id)
      ).concat(customMaps.slice(0, 2));
    }
    return [...PRELOADED_MAPS_CATALOG, ...customMaps];
  }, [compactMode, customMaps]);

  const activeMap = useMemo(() => {
    if (creatorDraft) return creatorDraft;
    return (
      allAvailableMaps.find((m) => m.id === selectedMapId) ||
      PRELOADED_MAPS_CATALOG[0]
    );
  }, [creatorDraft, allAvailableMaps, selectedMapId]);

  useEffect(() => {
    setSubMetricKey(activeMap?.metricKey || null);
    if (!creatorDraft) {
      setShowResourcePins(Boolean(activeMap?.overlays?.resourceBasins ?? activeMap?.defaultOverlays?.resourceBasins));
      setShowServicePins(Boolean(activeMap?.overlays?.serviceClusters ?? activeMap?.defaultOverlays?.serviceClusters));
    }
  }, [activeMap?.id, creatorDraft]);

  const stateMetricsLookup = useMemo(() => buildStateMetricsLookup(state), [state]);
  const stateFeatures = useMemo(() => getEffectiveProjectedStateFeatures(state), [state]);
  const effectiveMarkers = useMemo(() => getEffectiveMapMarkers(state), [state]);

  const layerResult = useMemo(
    () =>
      evaluateStateMapLayer(activeMap, stateMetricsLookup, {
        highlightTossups,
        subMetricKey: creatorDraft ? activeMap.metricKey : subMetricKey || activeMap.metricKey,
        federalismSubMode,
      }),
    [activeMap, stateMetricsLookup, highlightTossups, creatorDraft, subMetricKey, federalismSubMode]
  );

  const fallbackFirstState = stateFeatures[0]?.name || "California";
  const resolvedSelectedState = stateMetricsLookup.has(selectedStateName)
    ? selectedStateName
    : fallbackFirstState;
  const inspectedStateName =
    hoveredState && stateMetricsLookup.has(hoveredState) ? hoveredState : resolvedSelectedState;
  const selectedMetric = stateMetricsLookup.get(resolvedSelectedState);
  const inspectedMetric = stateMetricsLookup.get(inspectedStateName);
  const inspectedVisual = layerResult.byState[inspectedStateName];
  const electoralStandings = state?.electionForecast?.electoralStandings || [];

  const handleStateClick = (stName) => {
    if (creatorDraft && paintBrush.active) {
      const nextManual = {
        ...(creatorDraft.manualStateValues || {}),
        [stName]: {
          value: Number(paintBrush.value) || 50,
          label: paintBrush.label || "Custom Override",
          overrideColor: paintBrush.color || "#06b6d4",
        },
      };
      setCreatorDraft({ ...creatorDraft, manualStateValues: nextManual });
    }
    onSelectState?.(stName);
  };

  const openNewMapCreator = (initialDataMode = "weighted_formula") => {
    setPaintBrush({
      active: initialDataMode === "manual_paint",
      color: "#06b6d4",
      label: "Strategic Bloc",
      value: 85,
    });
    setCreatorDraft({
      kind: "custom",
      title: "",
      subtitle: "",
      dataMode: initialDataMode,
      metricKey: "geoComposite",
      formulaWeights: { hydrocarbonIndex: 50, humanCapitalIndex: 50 },
      colorPalette: "cyan_violet",
      scaleType: "sequential",
      unitSuffix: " pts",
      showLabels: "code_value",
      overlays: { resourceBasins: false, serviceClusters: false, stateCapitals: false },
      manualStateValues: {},
      published: true,
    });
  };

  const handleSaveDraft = async (draftObj) => {
    if (!onSaveCustomMap) return;
    setSavingCustomMap(true);
    try {
      const saved = await onSaveCustomMap(draftObj, draftObj.id || null);
      if (saved?.id) {
        setSelectedMapId(saved.id);
      }
      setCreatorDraft(null);
      setPaintBrush((p) => ({ ...p, active: false }));
    } finally {
      setSavingCustomMap(false);
    }
  };

  const handleDeleteCustom = async (mapId) => {
    if (!onDeleteCustomMap) return;
    setSavingCustomMap(true);
    try {
      await onDeleteCustomMap(mapId);
      setCreatorDraft(null);
      setSelectedMapId("electoral_cnn");
    } finally {
      setSavingCustomMap(false);
    }
  };

  const handleTutorialAction = (actionId, targetState) => {
    const st = stateMetricsLookup.has(targetState) ? targetState : resolvedSelectedState;
    if (actionId === "toggle_counties") {
      setCountyViewOpen(true);
    } else if (actionId === "open_creator_weighted") {
      openNewMapCreator("weighted_formula");
    } else if (actionId === "open_creator_paint") {
      openNewMapCreator("manual_paint");
    } else if (actionId === "open_splitter") {
      setSplitterModal({ open: true, mode: "split", stateName: st });
    }
  };

  const effectiveResPins = creatorDraft
    ? Boolean(creatorDraft.overlays?.resourceBasins)
    : showResourcePins;
  const effectiveSrvPins = creatorDraft
    ? Boolean(creatorDraft.overlays?.serviceClusters)
    : showServicePins;

  const viewBoxStr = useMemo(() => {
    if (zoomLevel <= 1.01) return "0 0 940 560";
    const w = 940 / zoomLevel;
    const h = 560 / zoomLevel;
    const x = (940 - w) / 2;
    const y = (560 - h) / 2;
    return `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
  }, [zoomLevel]);

  const calloutItems = useMemo(() => {
    const out = [];
    for (const m of stateMetricsLookup.values()) {
      const rootCode = US_STATES_CATALOG[m.rootStateName || m.stateName]?.code || m.code;
      if (NORTHEAST_CALLOUT_CODES.includes(rootCode)) {
        out.push(m);
      }
    }
    return out;
  }, [stateMetricsLookup]);

  const customStatesList = Array.isArray(state?.customStates) ? state.customStates : [];

  return (
    <div className="space-y-3">
      {/* Map Switcher, Tutorial & Map Creator Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {allAvailableMaps.map((m) => {
            const isActive = activeMap?.id === m.id && !creatorDraft;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setCreatorDraft(null);
                  setSelectedMapId(m.id);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 border cursor-pointer transition ${
                  isActive
                    ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50 shadow-sm"
                    : "bg-slate-900/90 text-slate-400 hover:text-slate-200 border-slate-800"
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>{m.shortTitle || m.title}</span>
                {m.kind === "custom" && m.published === false && (
                  <span className="text-[9px] px-1 rounded bg-amber-500/20 text-amber-300">DRAFT</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!compactMode && (
            <button
              type="button"
              onClick={() => setTutorialOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              title="Learn how to use Pre-Loaded Maps, Map Creator Studio, and State Border Splitting"
            >
              <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
              Tutorial
            </button>
          )}
          {canManageMaps && !compactMode && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSplitterModal({
                    open: true,
                    mode: "split",
                    stateName: resolvedSelectedState,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-500/40 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                title={`Draw physical border inside ${resolvedSelectedState} to split it & configure clusters`}
              >
                <Scissors className="w-3.5 h-3.5" />
                Split {selectedMetric?.code || "State"}
              </button>
              {activeMap?.kind === "custom" && !creatorDraft && (
                <button
                  type="button"
                  onClick={() => setCreatorDraft(structuredClone(activeMap))}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/35 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" /> Edit Map
                </button>
              )}
              <button
                type="button"
                onClick={() => openNewMapCreator("weighted_formula")}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/45 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Create Map
              </button>
            </>
          )}
          {compactMode && onOpenFullAtlas && (
            <button
              type="button"
              onClick={() => onOpenFullAtlas(activeMap?.id || "electoral_cnn")}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              Open Full Atlas <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Live Map Creator Studio Drawer (Admin Cartographers Only) */}
      {canManageMaps && creatorDraft && !compactMode && (
        <MapCreatorDrawer
          draft={creatorDraft}
          onDraftChange={setCreatorDraft}
          paintBrush={paintBrush}
          onPaintBrushChange={setPaintBrush}
          selectedStateName={resolvedSelectedState}
          onOpenTutorial={() => setTutorialOpen(true)}
          onOpenStateSplitter={(stName, modeArg) =>
            setSplitterModal({
              open: true,
              mode: modeArg || "split",
              stateName: stName || resolvedSelectedState,
            })
          }
          onSave={handleSaveDraft}
          onDelete={handleDeleteCustom}
          onCancel={() => {
            setCreatorDraft(null);
            setPaintBrush((p) => ({ ...p, active: false }));
          }}
          saving={savingCustomMap}
        />
      )}

      {/* Map Sub-Controls, Custom Split State Quick Bar & Zoom Controls */}
      {!compactMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/75 border border-slate-800/90 rounded-xl px-3 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            {(activeMap?.id === "electoral_cnn" || activeMap?.mode === "electoral") && (
              <>
                <div className="flex items-center gap-2 flex-wrap">
                  <Tv className="w-3.5 h-3.5 text-rose-400" />
                  {electoralStandings.slice(0, 4).map((p) => (
                    <span
                      key={p.name}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-800 font-mono text-[10px]"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="text-slate-200 font-semibold">{p.name}:</span>
                      <span className="text-white font-bold">{p.ev} EV</span>
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setHighlightTossups((v) => !v)}
                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                    highlightTossups
                      ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                      : "bg-slate-900 text-slate-300 border-slate-700"
                  }`}
                >
                  {highlightTossups ? "Undecided Toss-Ups: Gold" : "Award Leader Mode"}
                </button>
              </>
            )}

            {Array.isArray(activeMap?.subMetrics) && (
              <div className="flex flex-wrap items-center gap-1">
                {activeMap.subMetrics.map((mKey) => {
                  const def = MAP_METRIC_BY_ID[mKey];
                  const active = (subMetricKey || activeMap.metricKey) === mKey;
                  return (
                    <button
                      key={mKey}
                      type="button"
                      onClick={() => setSubMetricKey(mKey)}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                        active
                          ? "bg-slate-800 text-white border-cyan-400"
                          : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                      }`}
                    >
                      {def?.shortLabel || mKey}
                    </button>
                  );
                })}
              </div>
            )}

            {(activeMap?.id === "federalism_control" || activeMap?.mode === "federalism") && (
              <div className="flex items-center gap-1">
                {[
                  { id: "adherence", label: "Federal Adherence %" },
                  { id: "governor", label: "Governor Party Control" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFederalismSubMode(opt.id)}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                      federalismSubMode === opt.id
                        ? "bg-slate-800 text-cyan-300 border-cyan-500/50"
                        : "bg-slate-900 text-slate-400 border-slate-800"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowResourcePins((v) => !v)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold border flex items-center gap-1 cursor-pointer ${
                effectiveResPins
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-slate-900 text-slate-400 border-slate-800"
              }`}
            >
              <Pickaxe className="w-3 h-3" /> Basins
            </button>

            <button
              type="button"
              onClick={() => setShowServicePins((v) => !v)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold border flex items-center gap-1 cursor-pointer ${
                effectiveSrvPins
                  ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
                  : "bg-slate-900 text-slate-400 border-slate-800"
              }`}
            >
              <Cpu className="w-3 h-3" /> Clusters
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {canManageMaps && selectedMetric?.isCustomState && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setSplitterModal({
                      open: true,
                      mode: "edit_clusters",
                      stateName: resolvedSelectedState,
                    })
                  }
                  className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Cpu className="w-3 h-3" /> Configure Clusters
                </button>
                {onRestoreRootState && (
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          `Restore original "${selectedMetric.rootStateName}" boundaries and remove all split subdivisions for it?`
                        )
                      ) {
                        onRestoreRootState(selectedMetric.rootStateName).then(() => {
                          onSelectState?.(selectedMetric.rootStateName);
                        });
                      }
                    }}
                    className="px-2 py-0.5 rounded bg-slate-900 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-200 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Undo2 className="w-3 h-3" /> Restore {selectedMetric.rootStateName}
                  </button>
                )}
              </>
            )}

            {resolvedSelectedState && (
              <button
                type="button"
                onClick={() => setCountyViewOpen((v) => !v)}
                className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                  countyViewOpen
                    ? "bg-indigo-500/25 text-indigo-200 border-indigo-400"
                    : "bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-500/40"
                }`}
              >
                <Globe2 className="w-3 h-3" />
                {countyViewOpen
                  ? `Exit ${resolvedSelectedState} Counties`
                  : `Counties (${resolvedSelectedState})`}
              </button>
            )}
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(2.2, Number((z + 0.4).toFixed(1))))}
              className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(1, Number((z - 0.4).toFixed(1))))}
              className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            {zoomLevel > 1 && (
              <button
                type="button"
                onClick={() => setZoomLevel(1)}
                className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                title="Reset Zoom"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active Paint Brush Banner */}
      {paintBrush.active && creatorDraft && (
        <div className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 text-[11px] flex items-center gap-2">
          <Brush className="w-3.5 h-3.5 shrink-0" />
          <span>
            <strong>Click-Paint Mode Active:</strong> Click any state on the map to assign{" "}
            <span className="font-mono font-bold">{paintBrush.label || "Override"}</span> ({paintBrush.value}).
          </span>
        </div>
      )}

      {/* Main Vector SVG Canvas OR County Impression Drilldown */}
      {countyViewOpen && resolvedSelectedState && !compactMode ? (
        <CountyDrilldownSvg
          stateName={resolvedSelectedState}
          stateMetric={selectedMetric}
          activeMap={activeMap}
          stateColor={layerResult.byState[resolvedSelectedState]?.fill}
        />
      ) : (
        <div className="relative bg-[#09101d] border border-slate-800/90 rounded-xl p-2.5 overflow-hidden">
          {/* Live Hover Readout & Legend Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 px-1 text-[10.5px]">
            <div className="flex items-center gap-2 text-slate-200 font-semibold truncate">
              <MapPin className="w-3 h-3 text-cyan-400 shrink-0" />
              <span>
                {inspectedStateName} ({inspectedMetric?.code || "--"}):
              </span>
              {inspectedMetric?.isCustomState && (
                <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/35 text-[9px] uppercase font-bold">
                  Split
                </span>
              )}
              <span className="text-cyan-300 font-mono">
                {inspectedVisual?.subLabel || inspectedMetric?.role || ""}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
              {layerResult.legendItems.map((leg) => (
                <span key={leg.label} className="flex items-center gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-sm inline-block"
                    style={{ backgroundColor: leg.color, opacity: leg.opacity }}
                  />
                  {leg.label}
                </span>
              ))}
            </div>
          </div>

          <svg
            viewBox={viewBoxStr}
            className="w-full h-auto select-none"
            role="img"
            aria-label={activeMap?.title || "Unified United States Vector Atlas"}
          >
            {/* Inset Frames for Alaska & Hawaii */}
            <rect
              x="25"
              y="402"
              width="192"
              height="145"
              rx="8"
              fill="#0f172a"
              stroke="#1e293b"
              strokeWidth="1"
            />
            <text x="34" y="418" fill="#64748b" fontSize="10" fontWeight="700">
              ALASKA {layerResult.byState["Alaska"] ? `(${layerResult.byState["Alaska"].formattedValue})` : ""}
            </text>

            <rect
              x="222"
              y="450"
              width="115"
              height="97"
              rx="8"
              fill="#0f172a"
              stroke="#1e293b"
              strokeWidth="1"
            />
            <text x="230" y="465" fill="#64748b" fontSize="10" fontWeight="700">
              HAWAII {layerResult.byState["Hawaii"] ? `(${layerResult.byState["Hawaii"].formattedValue})` : ""}
            </text>

            {/* Canonical + Split Custom State Paths */}
            {stateFeatures.map((sf) => {
              const vis = layerResult.byState[sf.name];
              const isSelected = inspectedStateName === sf.name;
              return (
                <path
                  key={sf.name}
                  d={sf.d}
                  fill={vis?.fill || "#1e293b"}
                  fillOpacity={vis?.fillOpacity ?? 0.7}
                  stroke={isSelected ? "#ffffff" : sf.isCustom ? "#e2e8f0" : "#090d16"}
                  strokeWidth={isSelected ? 2.1 : sf.isCustom ? 1.2 : 0.9}
                  strokeDasharray={sf.isCustom && !isSelected ? "3 1.5" : undefined}
                  className="cursor-pointer transition-opacity hover:brightness-125"
                  onMouseEnter={() => setHoveredState(sf.name)}
                  onMouseLeave={() => setHoveredState(null)}
                  onClick={() => handleStateClick(sf.name)}
                >
                  <title>
                    {sf.name}: {vis?.subLabel || ""}
                  </title>
                </path>
              );
            })}

            {/* State Code + Metric Value Labels (Skipping Northeast Crowded States) */}
            {activeMap?.showLabels !== "none" &&
              stateFeatures.map((sf) => {
                const m = stateMetricsLookup.get(sf.name);
                if (!m) return null;
                const rootCode = US_STATES_CATALOG[m.rootStateName || sf.name]?.code || m.code;
                if (NORTHEAST_CALLOUT_CODES.includes(rootCode)) return null;
                const vis = layerResult.byState[sf.name];
                const [cx, cy] = sf.centroid;
                if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
                const showVal = activeMap?.showLabels !== "code_only" && !compactMode;
                return (
                  <g
                    key={`lbl-${m.code}-${sf.name}`}
                    className="pointer-events-none"
                    transform={`translate(${cx}, ${cy})`}
                  >
                    <text
                      textAnchor="middle"
                      y={showVal ? "-2" : "3"}
                      fill="#ffffff"
                      fontSize={compactMode ? "8.5" : "9"}
                      fontWeight="800"
                      style={{ textShadow: "0 1px 3px rgba(0,0,0,0.92)" }}
                    >
                      {m.code}
                    </text>
                    {showVal && vis?.formattedValue && (
                      <text
                        textAnchor="middle"
                        y="8.5"
                        fill="#e2e8f0"
                        fontSize="7.5"
                        fontWeight="700"
                        style={{ textShadow: "0 1px 3px rgba(0,0,0,0.92)" }}
                      >
                        {vis.formattedValue}
                      </text>
                    )}
                  </g>
                );
              })}

            {/* Natural Resource Basin Overlay Pins */}
            {effectiveResPins &&
              !compactMode &&
              effectiveMarkers.resourceMarkers.map((marker, idx) => {
                const [px, py] =
                  Array.isArray(marker.svgPt) && marker.svgPt.length === 2
                    ? marker.svgPt
                    : projectGeoPointForState(
                        marker.coords[0],
                        marker.coords[1],
                        marker.rootStateName || marker.state
                      );
                if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
                const pinColor =
                  marker.type === "oil_gas"
                    ? "#f59e0b"
                    : marker.type === "mineral"
                    ? "#a855f7"
                    : marker.type === "agri"
                    ? "#10b981"
                    : "#06b6d4";
                return (
                  <g
                    key={`res-${marker.stateCode}-${idx}`}
                    transform={`translate(${Number(px).toFixed(1)}, ${Number(py).toFixed(1)})`}
                    className="cursor-pointer"
                    onClick={() => handleStateClick(marker.state)}
                  >
                    <circle r="4.2" fill={pinColor} stroke="#020617" strokeWidth="1.2" />
                    <title>
                      {marker.name} ({marker.state}, {marker.intensity ?? 100}%) — {marker.desc || marker.type}
                    </title>
                  </g>
                );
              })}

            {/* Services & Knowledge Cluster Overlay Pins */}
            {effectiveSrvPins &&
              !compactMode &&
              effectiveMarkers.serviceClusters.map((cluster, idx) => {
                const [px, py] =
                  Array.isArray(cluster.svgPt) && cluster.svgPt.length === 2
                    ? cluster.svgPt
                    : projectGeoPointForState(
                        cluster.coords[0],
                        cluster.coords[1],
                        cluster.rootStateName || cluster.state
                      );
                if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
                const pinColor =
                  cluster.type === "finance"
                    ? "#10b981"
                    : cluster.type === "research"
                    ? "#a855f7"
                    : cluster.type === "hospitality"
                    ? "#ec4899"
                    : "#38bdf8";
                return (
                  <g
                    key={`srv-${cluster.stateCode}-${idx}`}
                    transform={`translate(${Number(px).toFixed(1)}, ${Number(py).toFixed(1)})`}
                    className="cursor-pointer"
                    onClick={() => handleStateClick(cluster.state)}
                  >
                    <rect x="-3.5" y="-3.5" width="7" height="7" rx="2" fill={pinColor} stroke="#020617" strokeWidth="1.2" />
                    <title>
                      {cluster.name} ({cluster.state}, {cluster.intensity ?? 100}%) — {cluster.desc || cluster.type}
                    </title>
                  </g>
                );
              })}
          </svg>

          {/* Northeast & D.C. Interactive Callout Pills */}
          <div className="mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5 justify-center">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-1 font-semibold">
              Northeast &amp; D.C.:
            </span>
            {calloutItems.map((m) => {
              const vis = layerResult.byState[m.stateName];
              const isSelected = inspectedStateName === m.stateName;
              return (
                <button
                  key={`${m.code}-${m.stateName}`}
                  type="button"
                  onMouseEnter={() => setHoveredState(m.stateName)}
                  onMouseLeave={() => setHoveredState(null)}
                  onClick={() => handleStateClick(m.stateName)}
                  style={{
                    backgroundColor: vis?.fill || "#1e293b",
                    opacity: Math.max(0.5, vis?.fillOpacity ?? 0.8),
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold text-white border cursor-pointer transition ${
                    isSelected ? "border-white scale-105" : "border-slate-900"
                  }`}
                >
                  {m.code} {vis?.formattedValue || ""}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Map Creator Tutorial Modal */}
      {!compactMode && (
        <MapCreatorTutorialModal
          isOpen={tutorialOpen}
          onClose={() => setTutorialOpen(false)}
          canManageMaps={canManageMaps}
          selectedStateName={resolvedSelectedState}
          onAction={handleTutorialAction}
        />
      )}

      {/* State Border Splitter & Cluster Configuration Modal */}
      {!compactMode && canManageMaps && (
        <StateBorderSplitterModal
          isOpen={splitterModal.open}
          mode={splitterModal.mode}
          targetStateName={splitterModal.stateName}
          customStates={customStatesList}
          parties={state?.politicalParties}
          onClose={() => {
            setSplitterModal((m) => ({ ...m, open: false }));
            onClearSplitterRequest?.();
          }}
          onConfirmSplit={async (splitPayload) => {
            const res = await onSplitState?.(splitPayload);
            if (res?.created?.[0]?.name) {
              onSelectState?.(res.created[0].name);
            }
          }}
          onSaveClusterEdits={async (stateId, updates) => {
            const updated = await onUpdateCustomState?.(stateId, updates);
            if (updated?.name) {
              onSelectState?.(updated.name);
            }
          }}
        />
      )}
    </div>
  );
}
