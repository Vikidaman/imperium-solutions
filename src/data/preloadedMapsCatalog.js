import { US_STATES_CATALOG } from "./usStatesData.js";
import {
  getUsStateEndowment,
  ALL_US_RESOURCE_MARKERS,
} from "./usGeographicEndowments.js";
import {
  getUsStateServicesEndowment,
  ALL_US_SERVICE_CLUSTERS,
} from "./usServicesEndowments.js";

/**
 * 6 Color Palettes shared by Pre-Loaded Maps and Custom Map Creator Studio.
 */
export const MAP_COLOR_PALETTES = {
  emerald_surge: {
    id: "emerald_surge",
    label: "Emerald Surge",
    stops: ["#0f172a", "#065f46", "#10b981", "#6ee7b7"],
  },
  amber_rose: {
    id: "amber_rose",
    label: "Amber-Rose Thermal",
    stops: ["#1e1b4b", "#b45309", "#f59e0b", "#fb7185"],
  },
  cyan_violet: {
    id: "cyan_violet",
    label: "Cyan-Violet Tech",
    stops: ["#0f172a", "#1d4ed8", "#06b6d4", "#a855f7"],
  },
  gold_sovereign: {
    id: "gold_sovereign",
    label: "Gold-Slate Sovereign",
    stops: ["#1e293b", "#475569", "#d97706", "#fde047"],
  },
  cnn_diverging: {
    id: "cnn_diverging",
    label: "Rose-Amber-Emerald Diverging",
    stops: ["#e11d48", "#f59e0b", "#10b981"],
  },
  custom_paint: {
    id: "custom_paint",
    label: "Custom Paint / Category",
    stops: ["#1e293b", "#0284c7", "#06b6d4", "#facc15"],
  },
};

function hexToRgb(hex) {
  const clean = String(hex || "#1e293b").replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
  );
}

/**
 * Interpolates along a multi-stop hex palette for normalized t in [0, 1].
 */
export function interpolatePaletteColor(paletteId, tRaw) {
  const palette = MAP_COLOR_PALETTES[paletteId] || MAP_COLOR_PALETTES.emerald_surge;
  const stops = palette.stops;
  const t = Math.max(0, Math.min(1, Number.isFinite(Number(tRaw)) ? Number(tRaw) : 0));
  if (stops.length === 1) return stops[0];
  const scaled = t * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const [r1, g1, b1] = hexToRgb(stops[idx]);
  const [r2, g2, b2] = hexToRgb(stops[idx + 1]);
  return rgbToHex(r1 + (r2 - r1) * localT, g1 + (g2 - g1) * localT, b1 + (b2 - b1) * localT);
}

const fmtCurrencyShort = (val) => {
  const num = Number(val) || 0;
  const abs = Math.abs(num);
  if (abs >= 1e12) return `$${(num / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `$${(num / 1e9).toFixed(0)}B`;
  if (abs >= 1e6) return `$${(num / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `$${(num / 1e3).toFixed(0)}K`;
  return `$${num.toFixed(0)}`;
};

/**
 * Catalog of numeric state-level variables selectable in Map Creator & Pre-Loaded Maps.
 */
export const MAP_METRIC_CATALOG = [
  { id: "stateGdp", label: "State Gross Domestic Product", shortLabel: "GDP", unit: "$", min: 40e9, max: 4.5e12, format: (v) => fmtCurrencyShort(v) },
  { id: "gdpPerWorker", label: "GDP Per Worker", shortLabel: "GDP/W", unit: "$/w", min: 90000, max: 310000, format: (v) => fmtCurrencyShort(v) },
  { id: "gdpSharePct", label: "National Output Share (%)", shortLabel: "% GDP", unit: "%", min: 0.2, max: 15, format: (v) => `${Number(v || 0).toFixed(1)}%` },
  { id: "popSharePct", label: "Workforce Share (%)", shortLabel: "% Pop", unit: "%", min: 0.2, max: 12, format: (v) => `${Number(v || 0).toFixed(1)}%` },
  { id: "geoComposite", label: "Natural Resources Composite", shortLabel: "Geo Avg", unit: "/100", min: 0, max: 100, format: (v) => `${Math.round(v || 0)}` },
  { id: "hydrocarbonIndex", label: "Oil & Gas (Hydrocarbons)", shortLabel: "Oil/Gas", unit: "/100", min: 0, max: 100, format: (v) => `${Math.round(v || 0)}` },
  { id: "mineralIndex", label: "Critical Minerals & Mining", shortLabel: "Minerals", unit: "/100", min: 0, max: 100, format: (v) => `${Math.round(v || 0)}` },
  { id: "arableLandIndex", label: "Arable Land & Agriculture", shortLabel: "Agri", unit: "/100", min: 0, max: 100, format: (v) => `${Math.round(v || 0)}` },
  { id: "logisticsWaterwayIndex", label: "Ports & Navigable Waterways", shortLabel: "Ports", unit: "/100", min: 0, max: 100, format: (v) => `${Math.round(v || 0)}` },
  { id: "srvComposite", label: "Services & Knowledge Composite", shortLabel: "Srv Avg", unit: "/100", min: 35, max: 100, format: (v) => `${Math.round(v || 0)}` },
  { id: "digitalConnectivityIndex", label: "Cloud & Digital Infrastructure", shortLabel: "Cloud", unit: "/100", min: 35, max: 100, format: (v) => `${Math.round(v || 0)}` },
  { id: "financialDepthIndex", label: "Capital Markets & Finance", shortLabel: "Finance", unit: "/100", min: 30, max: 100, format: (v) => `${Math.round(v || 0)}` },
  { id: "humanCapitalIndex", label: "STEM & University Talent", shortLabel: "STEM", unit: "/100", min: 35, max: 100, format: (v) => `${Math.round(v || 0)}` },
  { id: "consumerAmenityIndex", label: "Hospitality & Tourism", shortLabel: "Hosp", unit: "/100", min: 30, max: 100, format: (v) => `${Math.round(v || 0)}` },
  { id: "federalAdherencePct", label: "Federalism Policy Adherence (%)", shortLabel: "Fed %", unit: "%", min: 20, max: 98, format: (v) => `${Math.round(v || 0)}%` },
  { id: "approvePct", label: "Presidential Job Approval (%)", shortLabel: "Appr %", unit: "%", min: 15, max: 85, format: (v) => `${Math.round(v || 0)}%` },
  { id: "rightDirectionPct", label: "Right Direction Mood (%)", shortLabel: "Right%", unit: "%", min: 15, max: 85, format: (v) => `${Math.round(v || 0)}%` },
  { id: "stateGdpGrowthPct", label: "Modeled State GDP Growth (%)", shortLabel: "Growth%", unit: "%", min: -4, max: 6, format: (v) => `${Number(v || 0) >= 0 ? "+" : ""}${Number(v || 0).toFixed(1)}%` },
  { id: "ev", label: "Electoral College Votes", shortLabel: "EV", unit: " EV", min: 3, max: 54, format: (v) => `${Math.round(v || 0)}` },
  { id: "houseSeats", label: "U.S. House Seats", shortLabel: "House", unit: " seats", min: 0, max: 52, format: (v) => `${Math.round(v || 0)}` },
];

export const MAP_METRIC_BY_ID = Object.fromEntries(MAP_METRIC_CATALOG.map((m) => [m.id, m]));

/**
 * 6 Canonical Pre-Loaded Maps in the Unified U.S. Atlas.
 */
export const PRELOADED_MAPS_CATALOG = [
  {
    id: "electoral_cnn",
    title: "CNN Electoral College Map",
    shortTitle: "CNN Electoral",
    description: "538 Electoral Votes across 50 states + D.C., colored by winning party and CNN call tier.",
    kind: "preloaded",
    mode: "electoral",
    colorPalette: "cnn_diverging",
    defaultOverlays: { resourceBasins: false, serviceClusters: false, stateCapitals: false },
  },
  {
    id: "state_gdp",
    title: "State GDP & Productivity",
    shortTitle: "State GDP",
    description: "Total state economic output, output share, and productivity per worker.",
    kind: "preloaded",
    dataMode: "metric",
    metricKey: "stateGdp",
    subMetrics: ["stateGdp", "gdpPerWorker", "gdpSharePct"],
    colorPalette: "emerald_surge",
    scaleType: "sequential",
    defaultOverlays: { resourceBasins: false, serviceClusters: false, stateCapitals: false },
  },
  {
    id: "natural_resources",
    title: "Natural Resources & Basins",
    shortTitle: "Natural Resources",
    description: "USGS/EIA/USDA hydrocarbons, critical minerals, arable farmland, and deepwater ports.",
    kind: "preloaded",
    dataMode: "metric",
    metricKey: "geoComposite",
    subMetrics: ["geoComposite", "hydrocarbonIndex", "mineralIndex", "arableLandIndex", "logisticsWaterwayIndex"],
    colorPalette: "amber_rose",
    scaleType: "sequential",
    defaultOverlays: { resourceBasins: true, serviceClusters: false, stateCapitals: false },
  },
  {
    id: "services_knowledge",
    title: "Services, STEM & Knowledge Capital",
    shortTitle: "Services & STEM",
    description: "BEA/NSF cloud data centers, capital markets, STEM universities, and hospitality clusters.",
    kind: "preloaded",
    dataMode: "metric",
    metricKey: "srvComposite",
    subMetrics: ["srvComposite", "digitalConnectivityIndex", "financialDepthIndex", "humanCapitalIndex", "consumerAmenityIndex"],
    colorPalette: "cyan_violet",
    scaleType: "sequential",
    defaultOverlays: { resourceBasins: false, serviceClusters: true, stateCapitals: false },
  },
  {
    id: "federalism_control",
    title: "Federalism & Statehouse Control",
    shortTitle: "Federalism",
    description: "Federal regulatory adherence % vs. governing party alignment across all states.",
    kind: "preloaded",
    mode: "federalism",
    colorPalette: "cnn_diverging",
    defaultOverlays: { resourceBasins: false, serviceClusters: false, stateCapitals: false },
  },
  {
    id: "approval_mood",
    title: "Presidential Approval & Voter Mood",
    shortTitle: "Approval & Mood",
    description: "State-by-state incumbent job approval, Right Direction sentiment, and modeled GDP growth.",
    kind: "preloaded",
    dataMode: "metric",
    metricKey: "approvePct",
    subMetrics: ["approvePct", "rightDirectionPct", "stateGdpGrowthPct"],
    colorPalette: "cnn_diverging",
    scaleType: "diverging",
    defaultOverlays: { resourceBasins: false, serviceClusters: false, stateCapitals: false },
  },
];

/**
 * Computes a complete per-state & D.C. metrics lookup from the live simulation state.
 */
export function buildStateMetricsLookup(state = {}) {
  const usa = state?.nations?.[0] || {};
  const c = usa.computed || {};
  const totalGdp = Math.max(1, Number(c.aggregateGdp || 27.5e12));
  const totalPops = Math.max(1, Number(c.effectiveWorkingPops || usa.workingPops || 168_000_000));
  const mult = c.endowmentPolicyMultipliers || {};
  const scaleIdx = (raw, f = 1) => Math.min(100, Math.max(0, Math.round((Number(raw) || 0) * Number(f || 1))));

  const elecByName = new Map(
    (state?.electionForecast?.stateResults || []).map((s) => [s.stateName, s])
  );

  const customStates = Array.isArray(state?.customStates) ? state.customStates : [];
  const replacedRootStates = new Set(customStates.map((cs) => cs.rootStateName).filter(Boolean));

  const entries = Object.entries(US_STATES_CATALOG).filter(
    ([stateName, meta]) => meta.status !== "TERRITORY" && !replacedRootStates.has(stateName)
  );

  const lookup = new Map();
  for (const [stateName, meta] of entries) {
    const geoRaw = getUsStateEndowment(stateName) || {};
    const srvRaw = getUsStateServicesEndowment(stateName) || {};
    const elec = elecByName.get(stateName) || null;

    const hydrocarbonIndex = scaleIdx(geoRaw.hydrocarbonIndex, mult.resourceExtractionMultiplier);
    const mineralIndex = scaleIdx(geoRaw.mineralIndex, mult.resourceExtractionMultiplier);
    const arableLandIndex = scaleIdx(geoRaw.arableLandIndex, mult.agriYieldMultiplier);
    const logisticsWaterwayIndex = scaleIdx(geoRaw.logisticsWaterwayIndex, mult.portLogisticsMultiplier);
    const geoComposite = Math.round(
      (hydrocarbonIndex + mineralIndex + arableLandIndex + logisticsWaterwayIndex) / 4
    );

    const isDc = stateName === "District of Columbia";
    const humanCapitalIndex = scaleIdx(
      srvRaw.humanCapitalIndex ?? (isDc ? 92 : 55),
      mult.stemTalentMultiplier
    );
    const urbanAgglomerationIndex = scaleIdx(
      srvRaw.urbanAgglomerationIndex ?? (isDc ? 96 : 55),
      mult.urbanAgglomerationMultiplier
    );
    const financialDepthIndex = scaleIdx(
      srvRaw.financialDepthIndex ?? (isDc ? 86 : 50),
      mult.financeDepthMultiplier
    );
    const digitalConnectivityIndex = scaleIdx(
      srvRaw.digitalConnectivityIndex ?? (isDc ? 88 : 55),
      mult.digitalInfraMultiplier
    );
    const consumerAmenityIndex = scaleIdx(
      srvRaw.consumerAmenityIndex ?? (isDc ? 88 : 55),
      mult.hospitalityAmenityMultiplier
    );
    const srvComposite = Math.round(
      (humanCapitalIndex +
        urbanAgglomerationIndex +
        financialDepthIndex +
        digitalConnectivityIndex +
        consumerAmenityIndex) /
        5
    );

    const gdpShare = Number(meta.gdpShare || 0.01);
    const popShare = Number(meta.popShare || 0.01);
    const stateGdp = totalGdp * gdpShare;
    const statePops = totalPops * popShare;

    lookup.set(stateName, {
      stateName,
      code: meta.code || stateName.slice(0, 2).toUpperCase(),
      capital: meta.capital || "",
      region: meta.region || "United States",
      role: meta.role || "",
      isCustomState: false,
      rootStateName: stateName,
      gdpShare,
      popShare,
      gdpSharePct: Number((gdpShare * 100).toFixed(2)),
      popSharePct: Number((popShare * 100).toFixed(2)),
      stateGdp,
      statePops,
      gdpPerWorker: statePops > 0 ? stateGdp / statePops : 0,
      geoComposite,
      hydrocarbonIndex,
      mineralIndex,
      arableLandIndex,
      logisticsWaterwayIndex,
      srvComposite,
      digitalConnectivityIndex,
      financialDepthIndex,
      humanCapitalIndex,
      urbanAgglomerationIndex,
      consumerAmenityIndex,
      federalAdherencePct: Number(elec?.federalism?.federalAdherencePct ?? 72),
      governorParty: elec?.federalism?.governorParty || usa.rulingParty || "Democratic",
      governorColor: elec?.federalism?.governorColor || "#3b82f6",
      tensionLabel: elec?.federalism?.federalStateTensionLabel || "Harmonious Alignment",
      approvePct: Number(elec?.approvalBreakdown?.approvePct ?? state?.electionForecast?.incumbentApproval ?? 50),
      rightDirectionPct: Number(elec?.approvalBreakdown?.rightDirectionPct ?? 50),
      stateGdpGrowthPct: Number(elec?.federalism?.stateGdpGrowthPct ?? c.annualRealGdpGrowth ?? 1.8),
      ev: Number(elec?.ev ?? (isDc ? 3 : 3)),
      houseSeats: Number(elec?.houseSeats ?? (isDc ? 0 : 1)),
      winner: elec?.winner || usa.rulingParty || "Democratic",
      winnerColor: elec?.winnerColor || "#3b82f6",
      winnerPct: Number(elec?.winnerPct ?? 50),
      margin: Number(elec?.margin ?? 5),
      cnnTier: elec?.cnnTier || "likely",
      elec,
    });
  }

  for (const cs of customStates) {
    const geoRaw = cs.geoEndowments || {};
    const srvRaw = cs.srvEndowments || {};
    const elec = elecByName.get(cs.name) || null;

    const hydrocarbonIndex = scaleIdx(geoRaw.hydrocarbonIndex, mult.resourceExtractionMultiplier);
    const mineralIndex = scaleIdx(geoRaw.mineralIndex, mult.resourceExtractionMultiplier);
    const arableLandIndex = scaleIdx(geoRaw.arableLandIndex, mult.agriYieldMultiplier);
    const logisticsWaterwayIndex = scaleIdx(geoRaw.logisticsWaterwayIndex, mult.portLogisticsMultiplier);
    const geoComposite = Math.round(
      (hydrocarbonIndex + mineralIndex + arableLandIndex + logisticsWaterwayIndex) / 4
    );

    const humanCapitalIndex = scaleIdx(srvRaw.humanCapitalIndex ?? 55, mult.stemTalentMultiplier);
    const urbanAgglomerationIndex = scaleIdx(srvRaw.urbanAgglomerationIndex ?? 55, mult.urbanAgglomerationMultiplier);
    const financialDepthIndex = scaleIdx(srvRaw.financialDepthIndex ?? 50, mult.financeDepthMultiplier);
    const digitalConnectivityIndex = scaleIdx(srvRaw.digitalConnectivityIndex ?? 55, mult.digitalInfraMultiplier);
    const consumerAmenityIndex = scaleIdx(srvRaw.consumerAmenityIndex ?? 55, mult.hospitalityAmenityMultiplier);
    const srvComposite = Math.round(
      (humanCapitalIndex +
        urbanAgglomerationIndex +
        financialDepthIndex +
        digitalConnectivityIndex +
        consumerAmenityIndex) /
        5
    );

    const gdpShare = Number(cs.gdpShare || 0.01);
    const popShare = Number(cs.popShare || 0.01);
    const stateGdp = totalGdp * gdpShare;
    const statePops = totalPops * popShare;

    lookup.set(cs.name, {
      stateName: cs.name,
      customStateId: cs.id,
      customState: cs,
      isCustomState: true,
      rootStateName: cs.rootStateName,
      code: cs.code || cs.name.slice(0, 3).toUpperCase(),
      capital: cs.capital || "",
      region: cs.region || "Custom Territory",
      role: cs.role || "Split State",
      gdpShare,
      popShare,
      gdpSharePct: Number((gdpShare * 100).toFixed(2)),
      popSharePct: Number((popShare * 100).toFixed(2)),
      stateGdp,
      statePops,
      gdpPerWorker: statePops > 0 ? stateGdp / statePops : 0,
      geoComposite,
      hydrocarbonIndex,
      mineralIndex,
      arableLandIndex,
      logisticsWaterwayIndex,
      srvComposite,
      digitalConnectivityIndex,
      financialDepthIndex,
      humanCapitalIndex,
      urbanAgglomerationIndex,
      consumerAmenityIndex,
      serviceClusters: cs.serviceClusters || [],
      resourceBasins: cs.resourceBasins || [],
      federalAdherencePct: Number(elec?.federalism?.federalAdherencePct ?? 72),
      governorParty: elec?.federalism?.governorParty || usa.rulingParty || "Democratic",
      governorColor: elec?.federalism?.governorColor || "#3b82f6",
      tensionLabel: elec?.federalism?.federalStateTensionLabel || "Harmonious Alignment",
      approvePct: Number(elec?.approvalBreakdown?.approvePct ?? state?.electionForecast?.incumbentApproval ?? 50),
      rightDirectionPct: Number(elec?.approvalBreakdown?.rightDirectionPct ?? 50),
      stateGdpGrowthPct: Number(elec?.federalism?.stateGdpGrowthPct ?? c.annualRealGdpGrowth ?? 1.8),
      ev: Number(elec?.ev ?? cs.ev ?? 3),
      houseSeats: Number(elec?.houseSeats ?? cs.houseSeats ?? 1),
      winner: elec?.winner || usa.rulingParty || "Democratic",
      winnerColor: elec?.winnerColor || "#3b82f6",
      winnerPct: Number(elec?.winnerPct ?? 50),
      margin: Number(elec?.margin ?? 5),
      cnnTier: elec?.cnnTier || "likely",
      elec,
    });
  }

  return lookup;
}

/**
 * Returns active Resource Basins and Service Clusters across canonical states (excluding split roots)
 * plus configured clusters/basins inside every custom split state.
 */
export function getEffectiveMapMarkers(state = {}) {
  const customStates = Array.isArray(state?.customStates) ? state.customStates : [];
  const replacedRootStates = new Set(customStates.map((cs) => cs.rootStateName).filter(Boolean));

  const resourceMarkers = ALL_US_RESOURCE_MARKERS.filter((m) => !replacedRootStates.has(m.state));
  const serviceClusters = ALL_US_SERVICE_CLUSTERS.filter((c) => !replacedRootStates.has(c.state));

  for (const cs of customStates) {
    for (const b of cs.resourceBasins || []) {
      resourceMarkers.push({
        ...b,
        state: cs.name,
        stateCode: cs.code,
        rootStateName: cs.rootStateName,
      });
    }
    for (const cl of cs.serviceClusters || []) {
      serviceClusters.push({
        ...cl,
        state: cs.name,
        stateCode: cs.code,
        rootStateName: cs.rootStateName,
      });
    }
  }

  return { resourceMarkers, serviceClusters };
}

export function getCnnTierVisual(elec, highlightTossups = true) {
  if (!elec) return { fill: "#1e293b", fillOpacity: 0.7, tierLabel: "NO DATA", badgeClass: "bg-slate-800 text-slate-300 border-slate-700" };
  if (highlightTossups && elec.cnnTier === "tossup") {
    return {
      fill: "#eab308",
      fillOpacity: 0.85,
      tierLabel: "TOSS-UP",
      badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    };
  }
  const fill = elec.winnerColor || "#64748b";
  if (elec.cnnTier === "safe") {
    return { fill, fillOpacity: 0.94, tierLabel: "SAFE", badgeClass: "bg-emerald-500/20 text-emerald-200 border-emerald-500/40" };
  }
  if (elec.cnnTier === "likely") {
    return { fill, fillOpacity: 0.68, tierLabel: "LIKELY", badgeClass: "bg-sky-500/20 text-sky-200 border-sky-500/40" };
  }
  if (elec.cnnTier === "lean") {
    return { fill, fillOpacity: 0.44, tierLabel: "LEAN", badgeClass: "bg-indigo-500/20 text-indigo-200 border-indigo-500/40" };
  }
  return { fill, fillOpacity: 0.28, tierLabel: "TILT", badgeClass: "bg-amber-500/20 text-amber-200 border-amber-500/40" };
}

/**
 * Evaluates fill colors, opacities, labels, and legend items for any pre-loaded or custom map.
 */
export function evaluateStateMapLayer(mapConfig, stateMetricsLookup, options = {}) {
  const cfg =
    typeof mapConfig === "string"
      ? PRELOADED_MAPS_CATALOG.find((m) => m.id === mapConfig) || PRELOADED_MAPS_CATALOG[0]
      : mapConfig || PRELOADED_MAPS_CATALOG[0];

  const highlightTossups = options.highlightTossups !== false;
  const subMetricKey = options.subMetricKey || cfg.metricKey || "geoComposite";
  const federalismSubMode = options.federalismSubMode || "adherence";
  const manualOverrides = cfg.manualStateValues || {};
  const byState = {};

  // 1. Preloaded CNN Electoral Map
  if (cfg.mode === "electoral" || cfg.id === "electoral_cnn") {
    for (const [stateName, m] of stateMetricsLookup.entries()) {
      const style = getCnnTierVisual(m.elec, highlightTossups);
      byState[stateName] = {
        fill: style.fill,
        fillOpacity: style.fillOpacity,
        numericValue: m.ev,
        formattedValue: `${m.ev}`,
        subLabel: `${m.winner} (+${m.margin}% ${style.tierLabel})`,
        tierLabel: style.tierLabel,
      };
    }
    return {
      byState,
      legendItems: [
        { label: "Safe (>=13%)", color: "#2563eb", opacity: 0.94 },
        { label: "Likely (7–13%)", color: "#2563eb", opacity: 0.68 },
        { label: "Lean (3–7%)", color: "#2563eb", opacity: 0.44 },
        {
          label: highlightTossups ? "Toss-Up (<3%)" : "Tilt (<3% Leader)",
          color: highlightTossups ? "#eab308" : "#60a5fa",
          opacity: highlightTossups ? 0.85 : 0.35,
        },
      ],
    };
  }

  // 2. Federalism Control vs Adherence Map
  if (cfg.mode === "federalism" || cfg.id === "federalism_control") {
    for (const [stateName, m] of stateMetricsLookup.entries()) {
      if (federalismSubMode === "governor") {
        byState[stateName] = {
          fill: m.governorColor || "#3b82f6",
          fillOpacity: 0.8,
          numericValue: m.federalAdherencePct,
          formattedValue: `${Math.round(m.federalAdherencePct)}%`,
          subLabel: `Gov: ${m.governorParty} (${m.tensionLabel})`,
          tierLabel: m.governorParty,
        };
      } else {
        const adh = m.federalAdherencePct;
        const fill = adh >= 75 ? "#10b981" : adh >= 50 ? "#f59e0b" : "#e11d48";
        const opacity = 0.55 + (adh / 100) * 0.38;
        byState[stateName] = {
          fill,
          fillOpacity: opacity,
          numericValue: adh,
          formattedValue: `${Math.round(adh)}%`,
          subLabel: `${m.tensionLabel} · Gov: ${m.governorParty}`,
          tierLabel: adh >= 75 ? "PRO-FED" : adh >= 50 ? "MODERATE" : "NULLIFICATION",
        };
      }
    }
    return {
      byState,
      legendItems:
        federalismSubMode === "governor"
          ? [{ label: "Colored by State Governor Party", color: "#3b82f6", opacity: 0.85 }]
          : [
              { label: "Pro-Federalist (>=75%)", color: "#10b981", opacity: 0.88 },
              { label: "Negotiated Discretion (50–74%)", color: "#f59e0b", opacity: 0.82 },
              { label: "States' Rights Deviation (<50%)", color: "#e11d48", opacity: 0.78 },
            ],
    };
  }

  // 3. Quantitative Metric / Weighted Formula / Manual Paint Layers
  const rawValues = new Map();
  const dataMode = cfg.dataMode || "metric";
  const paletteId = cfg.colorPalette || "emerald_surge";
  const unitSuffix = cfg.unitSuffix !== undefined ? cfg.unitSuffix : "";

  const computeRawVal = (m) => {
    if (dataMode === "weighted_formula" && cfg.formulaWeights) {
      const weights = Object.entries(cfg.formulaWeights).filter(([, w]) => Number(w) > 0);
      const totalW = weights.reduce((acc, [, w]) => acc + Number(w), 0) || 1;
      let weightedNorm = 0;
      for (const [metricId, w] of weights) {
        const def = MAP_METRIC_BY_ID[metricId];
        const raw = Number(m[metricId] ?? 0);
        const span = Math.max(1e-6, (def?.max ?? 100) - (def?.min ?? 0));
        const norm = Math.max(0, Math.min(1, (raw - (def?.min ?? 0)) / span)) * 100;
        weightedNorm += norm * (Number(w) / totalW);
      }
      return Number(weightedNorm.toFixed(1));
    }
    if (dataMode === "manual_paint") {
      const ov = manualOverrides[m.stateName];
      return ov && ov.value !== undefined && ov.value !== null && ov.value !== ""
        ? Number(ov.value)
        : 50;
    }
    return Number(m[subMetricKey] ?? 0);
  };

  let minV = Infinity;
  let maxV = -Infinity;
  for (const [stateName, m] of stateMetricsLookup.entries()) {
    const ov = manualOverrides[stateName];
    const v =
      ov && ov.value !== undefined && ov.value !== null && ov.value !== ""
        ? Number(ov.value)
        : computeRawVal(m);
    rawValues.set(stateName, v);
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const metricDef = dataMode === "metric" ? MAP_METRIC_BY_ID[subMetricKey] : null;
  const domainMin = cfg.scaleType === "diverging" ? (subMetricKey === "stateGdpGrowthPct" ? -3 : 20) : Math.min(minV, metricDef?.min ?? minV);
  const domainMax = cfg.scaleType === "diverging" ? (subMetricKey === "stateGdpGrowthPct" ? 5 : 80) : Math.max(maxV, minV + 1e-6);

  for (const [stateName, m] of stateMetricsLookup.entries()) {
    const v = rawValues.get(stateName) ?? 0;
    const ov = manualOverrides[stateName];
    const t = Math.max(0, Math.min(1, (v - domainMin) / Math.max(1e-6, domainMax - domainMin)));
    const baseFill = interpolatePaletteColor(paletteId, t);
    const fill = ov?.overrideColor || baseFill;
    const formattedValue = metricDef
      ? metricDef.format(v)
      : `${Math.round(v)}${unitSuffix || (dataMode === "weighted_formula" ? " pts" : "")}`;
    const subLabel =
      ov?.label ||
      (metricDef
        ? `${metricDef.label}: ${formattedValue}`
        : `${cfg.title || "Custom Layer"}: ${formattedValue}`);

    byState[stateName] = {
      fill,
      fillOpacity: ov?.overrideColor ? 0.88 : 0.65 + t * 0.3,
      numericValue: v,
      formattedValue,
      subLabel,
      tierLabel: ov?.label || (t >= 0.72 ? "HIGH" : t >= 0.4 ? "MID" : "LOW"),
    };
  }

  const fmtLegend = (val) =>
    metricDef
      ? metricDef.format(val)
      : `${Math.round(val)}${unitSuffix || (dataMode === "weighted_formula" ? " pts" : "")}`;

  return {
    byState,
    legendItems: [
      { label: `Low (${fmtLegend(domainMin)})`, color: interpolatePaletteColor(paletteId, 0.1), opacity: 0.72 },
      { label: `Mid (${fmtLegend((domainMin + domainMax) / 2)})`, color: interpolatePaletteColor(paletteId, 0.5), opacity: 0.82 },
      { label: `High (${fmtLegend(domainMax)})`, color: interpolatePaletteColor(paletteId, 0.92), opacity: 0.92 },
    ],
  };
}
