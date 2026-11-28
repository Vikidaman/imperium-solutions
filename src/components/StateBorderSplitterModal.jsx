import React, { useMemo, useRef, useState, useEffect } from "react";
import {
  Scissors,
  X,
  RotateCcw,
  Undo2,
  Cpu,
  Pickaxe,
  Plus,
  Trash2,
  ArrowLeftRight,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  MousePointer,
  PenTool,
} from "lucide-react";
import { getUsStateEndowment } from "../data/usGeographicEndowments";
import { getUsStateServicesEndowment } from "../data/usServicesEndowments";
import { US_STATES_CATALOG } from "../data/usStatesData";
import {
  DEFAULT_POLITICAL_PARTIES,
  PRIMARY_SECTOR_CATALOG,
  US_STATE_ELECTORAL_DATA,
} from "../../server/simplifiedSeedConfig";
import { getRawStatePolygonsFromGeo } from "../utils/usMapProjection";
import {
  getPolygonsBoundingBox,
  polygonsToSvgPathD,
  splitPolygonsByPolyline,
  assignClustersByGeography,
  deriveEndowmentsFromClusters,
  computeIndustryDrivenPartisanLean,
  projectGeoPointForState,
  invertGeoPointForState,
  pointInRings,
} from "../utils/statePolygonSplitter";

const SERVICE_TYPES = [
  { id: "tech", label: "Cloud & Tech Hub", color: "#38bdf8" },
  { id: "finance", label: "Finance & Capital", color: "#10b981" },
  { id: "research", label: "STEM & University R&D", color: "#a855f7" },
  { id: "hospitality", label: "Hospitality & Tourism", color: "#ec4899" },
];

const RESOURCE_TYPES = [
  { id: "oil_gas", label: "Hydrocarbons (Oil & Gas)", color: "#f59e0b" },
  { id: "mineral", label: "Critical Minerals & Mining", color: "#a855f7" },
  { id: "agri", label: "Arable Land & Agriculture", color: "#10b981" },
  { id: "port", label: "Deepwater Port & Freight", color: "#06b6d4" },
];

function makeShortCode(name, fallback = "CST") {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1].slice(0, 2)).toUpperCase();
  }
  const letters = String(name || "").replace(/[^A-Za-z]/g, "");
  return (letters.slice(0, 3) || fallback).toUpperCase();
}

function suggestDirectionalNames(baseName, centroidA, centroidB) {
  const clean = baseName.replace(/^(North|South|East|West|Upper|Lower)\s+/i, "");
  const dx = centroidA[0] - centroidB[0];
  const dy = centroidA[1] - centroidB[1];
  if (Math.abs(dy) >= Math.abs(dx)) {
    return dy <= 0
      ? [`North ${clean}`, `South ${clean}`]
      : [`South ${clean}`, `North ${clean}`];
  }
  return dx <= 0
    ? [`West ${clean}`, `East ${clean}`]
    : [`East ${clean}`, `West ${clean}`];
}

function ClusterConfigColumn({
  title,
  accentClass,
  sideConfig,
  onChangeSide,
  derived,
  industryEval,
  areaShare,
  estSharePct,
  estEv,
  estHouse,
  isSplitMode,
  onTransferItem,
  onActivatePinDrop,
}) {
  const geoAvg = Math.round(
    (derived.geoEndowments.hydrocarbonIndex +
      derived.geoEndowments.mineralIndex +
      derived.geoEndowments.arableLandIndex +
      derived.geoEndowments.logisticsWaterwayIndex) /
      4
  );
  const srvAvg = Math.round(
    (derived.srvEndowments.humanCapitalIndex +
      derived.srvEndowments.urbanAgglomerationIndex +
      derived.srvEndowments.financialDepthIndex +
      derived.srvEndowments.digitalConnectivityIndex +
      derived.srvEndowments.consumerAmenityIndex) /
      5
  );

  const updateCluster = (kind, idx, patch) => {
    const listKey = kind === "service" ? "serviceClusters" : "resourceBasins";
    const next = [...(sideConfig[listKey] || [])];
    next[idx] = { ...next[idx], ...patch };
    onChangeSide({ ...sideConfig, [listKey]: next });
  };

  const removeCluster = (kind, idx) => {
    const listKey = kind === "service" ? "serviceClusters" : "resourceBasins";
    const next = (sideConfig[listKey] || []).filter((_, i) => i !== idx);
    onChangeSide({ ...sideConfig, [listKey]: next });
  };

  const addQuickCluster = (kind) => {
    const listKey = kind === "service" ? "serviceClusters" : "resourceBasins";
    const defaultItem =
      kind === "service"
        ? {
            id: `new_srv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            name: `${sideConfig.code || "Metro"} Innovation District`,
            type: "tech",
            coords: sideConfig.defaultCoords || [-96, 38],
            svgPt: sideConfig.defaultSvgPt || [475, 265],
            intensity: 100,
            geoAwarded: false,
            desc: "Custom configured metropolitan cluster",
          }
        : {
            id: `new_bas_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            name: `${sideConfig.code || "Regional"} Resource Deposit`,
            type: "mineral",
            coords: sideConfig.defaultCoords || [-96, 38],
            svgPt: sideConfig.defaultSvgPt || [475, 265],
            intensity: 100,
            geoAwarded: false,
            desc: "Custom configured natural resource basin",
          };
    onChangeSide({
      ...sideConfig,
      [listKey]: [...(sideConfig[listKey] || []), defaultItem],
    });
  };

  const isAutoLean = (sideConfig.leanMode || "auto") !== "manual";
  const leanVal = Number(
    isAutoLean && industryEval ? industryEval.autoLean : sideConfig.lean ?? 0
  );
  const leanLabel =
    leanVal >= 0.02
      ? `D+${Math.round(leanVal * 100)}`
      : leanVal <= -0.02
      ? `R+${Math.round(Math.abs(leanVal) * 100)}`
      : "EVEN";
  const dominantSectorSpec =
    PRIMARY_SECTOR_CATALOG[industryEval?.dominantSector || "technology"] ||
    PRIMARY_SECTOR_CATALOG.technology;

  return (
    <div className={`bg-slate-950/85 border rounded-xl p-3.5 space-y-3 ${accentClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <span className="text-xs font-bold uppercase tracking-wider text-white">{title}</span>
        <div className="flex items-center gap-1.5 font-mono text-[10px]">
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200">
            Area {Math.round(areaShare * 100)}%
          </span>
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-emerald-300">
            {estSharePct}% Share
          </span>
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
            {estEv} EV ({estHouse} H)
          </span>
        </div>
      </div>

      {/* State Name, Code, Capital, Lean */}
      <div className="grid grid-cols-12 gap-2 text-xs">
        <div className="col-span-5">
          <label className="block text-[10px] text-slate-400 mb-0.5">State Name</label>
          <input
            type="text"
            value={sideConfig.name}
            onChange={(e) => {
              const nm = e.target.value;
              onChangeSide({
                ...sideConfig,
                name: nm,
                nameDirty: true,
                code: sideConfig.codeDirty ? sideConfig.code : makeShortCode(nm),
              });
            }}
            className="w-full px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white font-semibold"
          />
        </div>
        <div className="col-span-2">
          <label className="block text-[10px] text-slate-400 mb-0.5">Code</label>
          <input
            type="text"
            maxLength={4}
            value={sideConfig.code}
            onChange={(e) =>
              onChangeSide({
                ...sideConfig,
                code: e.target.value.toUpperCase(),
                codeDirty: true,
              })
            }
            className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-center uppercase"
          />
        </div>
        <div className="col-span-5">
          <label className="block text-[10px] text-slate-400 mb-0.5">Capital City</label>
          <input
            type="text"
            value={sideConfig.capital}
            onChange={(e) => onChangeSide({ ...sideConfig, capital: e.target.value })}
            className="w-full px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200"
          />
        </div>
      </div>

      <div className="bg-slate-900/60 border border-slate-800/80 rounded-lg px-2.5 py-2 space-y-1.5 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">
              Partisan Lean:{" "}
              <strong className={leanVal >= 0 ? "text-blue-300" : "text-rose-300"}>{leanLabel}</strong>
            </span>
            <span
              className="px-1.5 py-0.5 rounded text-[9.5px] font-bold border"
              style={{
                color: dominantSectorSpec.color,
                borderColor: `${dominantSectorSpec.color}55`,
                backgroundColor: `${dominantSectorSpec.color}18`,
              }}
              title={`Dominant industry: ${dominantSectorSpec.label}`}
            >
              {dominantSectorSpec.shortLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onChangeSide({
                ...sideConfig,
                leanMode: isAutoLean ? "manual" : "auto",
                lean: industryEval ? industryEval.autoLean : leanVal,
              })
            }
            className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border cursor-pointer transition ${
              isAutoLean
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                : "bg-amber-500/15 text-amber-300 border-amber-500/40"
            }`}
            title={
              isAutoLean
                ? "Calculated automatically from dominant industry & party sector platforms (click to override manually)"
                : "Manual override active — click to snap back to Industry Auto-Calculation"
            }
          >
            {isAutoLean ? "Auto (Industry)" : "Manual (Reset Auto)"}
          </button>
        </div>
        <div className="grid grid-cols-12 items-center gap-2">
          <input
            type="range"
            min="-0.5"
            max="0.5"
            step="0.01"
            value={leanVal}
            onChange={(e) =>
              onChangeSide({
                ...sideConfig,
                lean: Number(e.target.value),
                leanMode: "manual",
                leanDirty: true,
              })
            }
            className="col-span-7 accent-cyan-400"
          />
          <span className="col-span-5 text-right font-mono text-[10px] text-slate-300">
            Res {geoAvg}/100 · Srv {srvAvg}/100
          </span>
        </div>
      </div>

      {/* Service & Knowledge Clusters */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1">
            <Cpu className="w-3 h-3" /> Service &amp; STEM Clusters ({(sideConfig.serviceClusters || []).length})
          </span>
          <div className="flex items-center gap-1">
            {onActivatePinDrop && (
              <button
                type="button"
                onClick={() => onActivatePinDrop("add_service")}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] text-cyan-300 flex items-center gap-1 cursor-pointer"
                title="Click inside this state on the map canvas to pin a cluster"
              >
                <MapPin className="w-2.5 h-2.5" /> Drop on Map
              </button>
            )}
            <button
              type="button"
              onClick={() => addQuickCluster("service")}
              className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-[10px] font-semibold text-cyan-200 flex items-center gap-0.5 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Hub
            </button>
          </div>
        </div>

        {(sideConfig.serviceClusters || []).length === 0 ? (
          <div className="text-[11px] text-slate-500 italic px-2 py-1.5 bg-slate-900/40 rounded-lg border border-slate-800/60">
            No major metro service clusters in this partition — add or transfer a cluster if desired.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {(sideConfig.serviceClusters || []).map((cl, idx) => (
              <div
                key={cl.id || idx}
                className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 space-y-1.5 text-[11px]"
              >
                <div className="flex items-center gap-1.5">
                  {cl.geoAwarded && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[9px] font-bold shrink-0">
                      GEO
                    </span>
                  )}
                  <input
                    type="text"
                    value={cl.name || ""}
                    onChange={(e) => updateCluster("service", idx, { name: e.target.value })}
                    className="flex-1 min-w-0 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-white font-semibold"
                  />
                  {isSplitMode && onTransferItem && (
                    <button
                      type="button"
                      onClick={() => onTransferItem("service", idx)}
                      className="p-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
                      title="Transfer cluster to sister state"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeCluster("service", idx)}
                    className="p-1 rounded bg-slate-950 hover:bg-rose-500/20 border border-slate-700 text-slate-400 hover:text-rose-300 cursor-pointer"
                    title="Remove cluster"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={cl.type || "tech"}
                    onChange={(e) => updateCluster("service", idx, { type: e.target.value })}
                    className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-[10px] text-slate-200"
                  >
                    {SERVICE_TYPES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="range"
                    min="20"
                    max="200"
                    step="5"
                    value={cl.intensity ?? 100}
                    onChange={(e) =>
                      updateCluster("service", idx, { intensity: Number(e.target.value) })
                    }
                    className="flex-1 accent-cyan-400"
                  />
                  <span className="font-mono text-[10px] text-cyan-300 w-9 text-right">
                    {cl.intensity ?? 100}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Natural Resource Basins */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
            <Pickaxe className="w-3 h-3" /> Resource Basins &amp; Ports ({(sideConfig.resourceBasins || []).length})
          </span>
          <div className="flex items-center gap-1">
            {onActivatePinDrop && (
              <button
                type="button"
                onClick={() => onActivatePinDrop("add_basin")}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] text-amber-300 flex items-center gap-1 cursor-pointer"
              >
                <MapPin className="w-2.5 h-2.5" /> Drop on Map
              </button>
            )}
            <button
              type="button"
              onClick={() => addQuickCluster("basin")}
              className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[10px] font-semibold text-amber-200 flex items-center gap-0.5 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Basin
            </button>
          </div>
        </div>

        {(sideConfig.resourceBasins || []).length === 0 ? (
          <div className="text-[11px] text-slate-500 italic px-2 py-1.5 bg-slate-900/40 rounded-lg border border-slate-800/60">
            No USGS/EIA resource basins in this partition.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {(sideConfig.resourceBasins || []).map((bas, idx) => (
              <div
                key={bas.id || idx}
                className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 space-y-1.5 text-[11px]"
              >
                <div className="flex items-center gap-1.5">
                  {bas.geoAwarded && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[9px] font-bold shrink-0">
                      GEO
                    </span>
                  )}
                  <input
                    type="text"
                    value={bas.name || ""}
                    onChange={(e) => updateCluster("basin", idx, { name: e.target.value })}
                    className="flex-1 min-w-0 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-white font-semibold"
                  />
                  {isSplitMode && onTransferItem && (
                    <button
                      type="button"
                      onClick={() => onTransferItem("basin", idx)}
                      className="p-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
                      title="Transfer basin to sister state"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeCluster("basin", idx)}
                    className="p-1 rounded bg-slate-950 hover:bg-rose-500/20 border border-slate-700 text-slate-400 hover:text-rose-300 cursor-pointer"
                    title="Remove basin"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={bas.type || "mineral"}
                    onChange={(e) => updateCluster("basin", idx, { type: e.target.value })}
                    className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-[10px] text-slate-200"
                  >
                    {RESOURCE_TYPES.map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="range"
                    min="20"
                    max="200"
                    step="5"
                    value={bas.intensity ?? 100}
                    onChange={(e) =>
                      updateCluster("basin", idx, { intensity: Number(e.target.value) })
                    }
                    className="flex-1 accent-amber-400"
                  />
                  <span className="font-mono text-[10px] text-amber-300 w-9 text-right">
                    {bas.intensity ?? 100}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function StateBorderSplitterModal({
  isOpen,
  mode = "split", // "split" | "edit_clusters"
  targetStateName = "California",
  customStates = [],
  parties = DEFAULT_POLITICAL_PARTIES,
  onClose,
  onConfirmSplit,
  onSaveClusterEdits,
}) {
  const svgRef = useRef(null);
  const [drawMode, setDrawMode] = useState("click"); // "click" | "drag" | "add_service" | "add_basin"
  const [isDragging, setIsDragging] = useState(false);
  const [drawnPoints, setDrawnPoints] = useState([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const geoInfo = useMemo(() => {
    if (!isOpen || !targetStateName) return null;
    return getRawStatePolygonsFromGeo(targetStateName, customStates);
  }, [isOpen, targetStateName, customStates]);

  const parentMeta = useMemo(() => {
    if (!geoInfo) return null;
    if (geoInfo.customState) {
      const cs = geoInfo.customState;
      return {
        rootStateName: cs.rootStateName,
        parentGeo: cs.parentGeoAnchor || cs.geoEndowments || {},
        parentSrv: cs.parentSrvAnchor || cs.srvEndowments || {},
        serviceClusters: cs.serviceClusters || [],
        resourceBasins: cs.resourceBasins || [],
        houseSeats: Number(cs.houseSeats ?? 1),
        ev: Number(cs.ev ?? 3),
        lean: Number(cs.lean ?? 0),
        leanMode: cs.leanMode || "auto",
        code: cs.code,
        capital: cs.capital,
      };
    }
    const geo = getUsStateEndowment(targetStateName) || {};
    const srv = getUsStateServicesEndowment(targetStateName) || {};
    const elec = US_STATE_ELECTORAL_DATA[targetStateName] || { ev: 3, lean: 0 };
    const cat = US_STATES_CATALOG[targetStateName] || {};
    const isDc = targetStateName === "District of Columbia";
    return {
      rootStateName: targetStateName,
      parentGeo: geo,
      parentSrv: srv,
      serviceClusters: (srv.primaryClusters || []).map((c, i) => ({
        ...c,
        id: `base_srv_${i}`,
        intensity: 100,
      })),
      resourceBasins: (geo.primaryBasins || []).map((b, i) => ({
        ...b,
        id: `base_bas_${i}`,
        intensity: 100,
      })),
      houseSeats: isDc ? 0 : Math.max(1, Number(elec.ev || 3) - 2),
      ev: Number(elec.ev || 3),
      lean: Number(elec.lean || 0),
      code: cat.code || makeShortCode(targetStateName),
      capital: cat.capital || "",
    };
  }, [geoInfo, targetStateName]);

  const bbox = useMemo(() => {
    if (!geoInfo?.polygons?.length) return { minX: 0, minY: 0, maxX: 940, maxY: 560, diag: 100 };
    return getPolygonsBoundingBox(geoInfo.polygons);
  }, [geoInfo]);

  const viewBoxInfo = useMemo(() => {
    const w = Math.max(20, bbox.maxX - bbox.minX);
    const h = Math.max(20, bbox.maxY - bbox.minY);
    const padX = Math.max(16, w * 0.22);
    const padY = Math.max(16, h * 0.22);
    const vx = bbox.minX - padX;
    const vy = bbox.minY - padY;
    const vw = w + padX * 2;
    const vh = h + padY * 2;
    return {
      vx,
      vy,
      vw,
      vh,
      str: `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`,
      strokeScale: Math.max(0.35, Math.min(2.2, Math.max(vw, vh) / 260)),
    };
  }, [bbox]);

  const splitResult = useMemo(() => {
    if (mode !== "split" || !geoInfo?.polygons || drawnPoints.length < 2) return null;
    return splitPolygonsByPolyline(geoInfo.polygons, drawnPoints);
  }, [mode, geoInfo, drawnPoints]);

  const [sideA, setSideA] = useState({
    name: "",
    code: "",
    capital: "",
    lean: 0,
    serviceClusters: [],
    resourceBasins: [],
    nameDirty: false,
    codeDirty: false,
    leanDirty: false,
  });
  const [sideB, setSideB] = useState({
    name: "",
    code: "",
    capital: "",
    lean: 0,
    serviceClusters: [],
    resourceBasins: [],
    nameDirty: false,
    codeDirty: false,
    leanDirty: false,
  });

  // Reset modal state whenever opened for a target state
  useEffect(() => {
    if (!isOpen || !parentMeta) return;
    setErrorMsg("");
    setIsDragging(false);
    setDrawnPoints([]);
    setDrawMode(mode === "edit_clusters" ? "add_service" : "click");

    if (mode === "edit_clusters") {
      setSideA({
        name: targetStateName,
        code: parentMeta.code || makeShortCode(targetStateName),
        capital: parentMeta.capital || "",
        lean: parentMeta.lean ?? 0,
        leanMode: parentMeta.leanMode || "auto",
        serviceClusters: structuredClone(parentMeta.serviceClusters || []),
        resourceBasins: structuredClone(parentMeta.resourceBasins || []),
        defaultCoords: invertGeoPointForState(
          (bbox.minX + bbox.maxX) / 2,
          (bbox.minY + bbox.maxY) / 2,
          parentMeta.rootStateName
        ),
        defaultSvgPt: [(bbox.minX + bbox.maxX) / 2, (bbox.minY + bbox.maxY) / 2],
        nameDirty: true,
        codeDirty: true,
        leanDirty: true,
      });
    } else {
      setSideA({
        name: `${targetStateName} North`,
        code: makeShortCode(`${targetStateName} N`),
        capital: parentMeta.capital || `${targetStateName} City A`,
        lean: parentMeta.lean ?? 0,
        leanMode: "auto",
        serviceClusters: [],
        resourceBasins: [],
        nameDirty: false,
        codeDirty: false,
        leanDirty: false,
      });
      setSideB({
        name: `${targetStateName} South`,
        code: makeShortCode(`${targetStateName} S`),
        capital: `${targetStateName} City B`,
        lean: parentMeta.lean ?? 0,
        leanMode: "auto",
        serviceClusters: [],
        resourceBasins: [],
        nameDirty: false,
        codeDirty: false,
        leanDirty: false,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, mode, targetStateName]);

  // Whenever valid split polygons change, re-award existing geographic clusters automatically!
  useEffect(() => {
    if (mode !== "split" || !splitResult?.ok || !parentMeta) return;
    const assigned = assignClustersByGeography({
      serviceClusters: parentMeta.serviceClusters,
      resourceBasins: parentMeta.resourceBasins,
      polygonsA: splitResult.polygonsA,
      polygonsB: splitResult.polygonsB,
      rootStateName: parentMeta.rootStateName,
    });
    const [sugA, sugB] = suggestDirectionalNames(
      targetStateName,
      splitResult.centroidA,
      splitResult.centroidB
    );
    const coordsA = invertGeoPointForState(
      splitResult.centroidA[0],
      splitResult.centroidA[1],
      parentMeta.rootStateName
    );
    const coordsB = invertGeoPointForState(
      splitResult.centroidB[0],
      splitResult.centroidB[1],
      parentMeta.rootStateName
    );

    const dPreviewA = deriveEndowmentsFromClusters({
      serviceClusters: assigned.serviceA,
      resourceBasins: assigned.basinsA,
      parentGeo: parentMeta.parentGeo,
      parentSrv: parentMeta.parentSrv,
      areaShare: splitResult.areaShareA,
    });
    const dPreviewB = deriveEndowmentsFromClusters({
      serviceClusters: assigned.serviceB,
      resourceBasins: assigned.basinsB,
      parentGeo: parentMeta.parentGeo,
      parentSrv: parentMeta.parentSrv,
      areaShare: splitResult.areaShareB,
    });

    const indPreviewA = computeIndustryDrivenPartisanLean({
      geoEndowments: dPreviewA.geoEndowments,
      srvEndowments: dPreviewA.srvEndowments,
      serviceClusters: assigned.serviceA,
      resourceBasins: assigned.basinsA,
      parties,
    });
    const indPreviewB = computeIndustryDrivenPartisanLean({
      geoEndowments: dPreviewB.geoEndowments,
      srvEndowments: dPreviewB.srvEndowments,
      serviceClusters: assigned.serviceB,
      resourceBasins: assigned.basinsB,
      parties,
    });

    setSideA((prev) => {
      const nextName = prev.nameDirty ? prev.name : sugA;
      const keepManual = prev.leanMode === "manual" && prev.leanDirty;
      return {
        ...prev,
        name: nextName,
        code: prev.codeDirty ? prev.code : makeShortCode(nextName),
        capital: assigned.serviceA[0]?.name || assigned.basinsA[0]?.name || `${nextName} City`,
        leanMode: keepManual ? "manual" : "auto",
        lean: keepManual ? prev.lean : indPreviewA.autoLean,
        serviceClusters: assigned.serviceA,
        resourceBasins: assigned.basinsA,
        defaultCoords: coordsA,
        defaultSvgPt: splitResult.centroidA,
      };
    });
    setSideB((prev) => {
      const nextName = prev.nameDirty ? prev.name : sugB;
      const keepManual = prev.leanMode === "manual" && prev.leanDirty;
      return {
        ...prev,
        name: nextName,
        code: prev.codeDirty ? prev.code : makeShortCode(nextName),
        capital: assigned.serviceB[0]?.name || assigned.basinsB[0]?.name || `${nextName} City`,
        leanMode: keepManual ? "manual" : "auto",
        lean: keepManual ? prev.lean : indPreviewB.autoLean,
        serviceClusters: assigned.serviceB,
        resourceBasins: assigned.basinsB,
        defaultCoords: coordsB,
        defaultSvgPt: splitResult.centroidB,
      };
    });
  }, [
    mode,
    splitResult?.svgPathDA,
    splitResult?.svgPathDB,
    parentMeta,
    targetStateName,
    parties,
  ]);

  const derivedA = useMemo(() => {
    if (!parentMeta) {
      return { geoEndowments: {}, srvEndowments: {}, clusterScoreSum: 100, leanDelta: 0 };
    }
    return deriveEndowmentsFromClusters({
      serviceClusters: sideA.serviceClusters,
      resourceBasins: sideA.resourceBasins,
      parentGeo: parentMeta.parentGeo,
      parentSrv: parentMeta.parentSrv,
      areaShare: mode === "split" ? splitResult?.areaShareA ?? 0.5 : 0.5,
    });
  }, [parentMeta, sideA.serviceClusters, sideA.resourceBasins, mode, splitResult?.areaShareA]);

  const derivedB = useMemo(() => {
    if (!parentMeta || mode !== "split") {
      return { geoEndowments: {}, srvEndowments: {}, clusterScoreSum: 100, leanDelta: 0 };
    }
    return deriveEndowmentsFromClusters({
      serviceClusters: sideB.serviceClusters,
      resourceBasins: sideB.resourceBasins,
      parentGeo: parentMeta.parentGeo,
      parentSrv: parentMeta.parentSrv,
      areaShare: splitResult?.areaShareB ?? 0.5,
    });
  }, [parentMeta, sideB.serviceClusters, sideB.resourceBasins, mode, splitResult?.areaShareB]);

  const industryEvalA = useMemo(
    () =>
      computeIndustryDrivenPartisanLean({
        geoEndowments: derivedA.geoEndowments,
        srvEndowments: derivedA.srvEndowments,
        serviceClusters: sideA.serviceClusters,
        resourceBasins: sideA.resourceBasins,
        parties,
      }),
    [derivedA, sideA.serviceClusters, sideA.resourceBasins, parties]
  );

  const industryEvalB = useMemo(
    () =>
      computeIndustryDrivenPartisanLean({
        geoEndowments: derivedB.geoEndowments,
        srvEndowments: derivedB.srvEndowments,
        serviceClusters: sideB.serviceClusters,
        resourceBasins: sideB.resourceBasins,
        parties,
      }),
    [derivedB, sideB.serviceClusters, sideB.resourceBasins, parties]
  );

  const estimates = useMemo(() => {
    if (mode !== "split" || !splitResult?.ok || !parentMeta) {
      return {
        shareA: 100,
        shareB: 0,
        evA: parentMeta?.ev || 3,
        evB: 0,
        hA: parentMeta?.houseSeats || 1,
        hB: 0,
      };
    }
    const sumClusters = Math.max(1, derivedA.clusterScoreSum + derivedB.clusterScoreSum);
    const wA = 0.35 * splitResult.areaShareA + 0.65 * (derivedA.clusterScoreSum / sumClusters);
    const wB = 0.35 * splitResult.areaShareB + 0.65 * (derivedB.clusterScoreSum / sumClusters);
    const tot = Math.max(1e-6, wA + wB);
    const fracA = wA / tot;
    const isDc = parentMeta.rootStateName === "District of Columbia";
    const hA = isDc ? 0 : Math.max(1, Math.round(parentMeta.houseSeats * fracA));
    const hB = isDc ? 0 : Math.max(1, parentMeta.houseSeats - hA);
    return {
      shareA: Math.round(fracA * 100),
      shareB: Math.round((1 - fracA) * 100),
      evA: isDc ? Math.max(1, Math.round(parentMeta.ev * fracA)) : hA + 2,
      evB: isDc ? Math.max(1, Math.round(parentMeta.ev * (1 - fracA))) : hB + 2,
      hA,
      hB,
    };
  }, [mode, splitResult, parentMeta, derivedA.clusterScoreSum, derivedB.clusterScoreSum]);

  if (!isOpen || !geoInfo || !parentMeta) return null;

  const clientToSvg = (clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM?.();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const transformed = pt.matrixTransform(ctm.inverse());
      return [Number(transformed.x.toFixed(2)), Number(transformed.y.toFixed(2))];
    }
    const rect = svg.getBoundingClientRect();
    const x = viewBoxInfo.vx + ((clientX - rect.left) / Math.max(1, rect.width)) * viewBoxInfo.vw;
    const y = viewBoxInfo.vy + ((clientY - rect.top) / Math.max(1, rect.height)) * viewBoxInfo.vh;
    return [Number(x.toFixed(2)), Number(y.toFixed(2))];
  };

  const handleDropPin = (pt) => {
    const coords = invertGeoPointForState(pt[0], pt[1], parentMeta.rootStateName);
    const targetSide =
      mode === "split" && splitResult?.ok && pointInRings(pt, splitResult.polygonsB) ? "B" : "A";
    const newItem =
      drawMode === "add_service"
        ? {
            id: `pin_srv_${Date.now().toString(36)}`,
            name: "New Pinned Tech Hub",
            type: "tech",
            coords,
            svgPt: pt,
            intensity: 110,
            geoAwarded: true,
            desc: "Pinned on border canvas",
          }
        : {
            id: `pin_bas_${Date.now().toString(36)}`,
            name: "New Pinned Basin",
            type: "mineral",
            coords,
            svgPt: pt,
            intensity: 110,
            geoAwarded: true,
            desc: "Pinned on border canvas",
          };
    const setter = targetSide === "B" ? setSideB : setSideA;
    const listKey = drawMode === "add_service" ? "serviceClusters" : "resourceBasins";
    setter((prev) => ({
      ...prev,
      [listKey]: [...(prev[listKey] || []), newItem],
    }));
  };

  const handleSvgPointerDown = (e) => {
    const pt = clientToSvg(e.clientX, e.clientY);
    if (!pt) return;
    setErrorMsg("");

    if (drawMode === "add_service" || drawMode === "add_basin") {
      handleDropPin(pt);
      return;
    }

    if (mode !== "split") return;
    if (drawMode === "drag") {
      setIsDragging(true);
      setDrawnPoints([pt]);
    } else {
      setDrawnPoints((prev) => [...prev, pt]);
    }
  };

  const handleSvgPointerMove = (e) => {
    if (mode !== "split" || drawMode !== "drag" || !isDragging) return;
    const pt = clientToSvg(e.clientX, e.clientY);
    if (!pt) return;
    setDrawnPoints((prev) => {
      const last = prev[prev.length - 1];
      if (!last || Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= viewBoxInfo.strokeScale * 2.5) {
        return [...prev, pt];
      }
      return prev;
    });
  };

  const handleSvgPointerUp = () => {
    if (isDragging) setIsDragging(false);
  };

  const applyLinePreset = (kind) => {
    setErrorMsg("");
    const midY = (bbox.minY + bbox.maxY) / 2;
    const midX = (bbox.minX + bbox.maxX) / 2;
    const padX = Math.max(15, (bbox.maxX - bbox.minX) * 0.12);
    const padY = Math.max(15, (bbox.maxY - bbox.minY) * 0.12);
    if (kind === "horizontal") {
      setDrawnPoints([
        [bbox.minX - padX, midY],
        [bbox.maxX + padX, midY],
      ]);
    } else {
      setDrawnPoints([
        [midX, bbox.minY - padY],
        [midX, bbox.maxY + padY],
      ]);
    }
  };

  const transferItem = (fromSide, kind, idx) => {
    const listKey = kind === "service" ? "serviceClusters" : "resourceBasins";
    if (fromSide === "A") {
      const item = sideA[listKey][idx];
      if (!item) return;
      setSideA((prev) => ({
        ...prev,
        [listKey]: prev[listKey].filter((_, i) => i !== idx),
      }));
      setSideB((prev) => ({
        ...prev,
        [listKey]: [...prev[listKey], { ...item, geoAwarded: false }],
      }));
    } else {
      const item = sideB[listKey][idx];
      if (!item) return;
      setSideB((prev) => ({
        ...prev,
        [listKey]: prev[listKey].filter((_, i) => i !== idx),
      }));
      setSideA((prev) => ({
        ...prev,
        [listKey]: [...prev[listKey], { ...item, geoAwarded: false }],
      }));
    }
  };

  const handleSubmit = async () => {
    setErrorMsg("");
    setSaving(true);
    try {
      if (mode === "edit_clusters") {
        const modeA = sideA.leanMode === "manual" ? "manual" : "auto";
        await onSaveClusterEdits?.(geoInfo.customState?.id || targetStateName, {
          name: sideA.name,
          code: sideA.code,
          capital: sideA.capital,
          leanMode: modeA,
          lean: modeA === "auto" ? industryEvalA.autoLean : sideA.lean,
          serviceClusters: sideA.serviceClusters,
          resourceBasins: sideA.resourceBasins,
        });
        onClose();
        return;
      }

      if (!splitResult?.ok) {
        setErrorMsg(splitResult?.error || "Draw a valid border crossing the state before saving.");
        return;
      }

      const modeA = sideA.leanMode === "manual" ? "manual" : "auto";
      const modeB = sideB.leanMode === "manual" ? "manual" : "auto";
      await onConfirmSplit?.({
        parentStateName: targetStateName,
        childA: {
          name: sideA.name,
          code: sideA.code,
          capital: sideA.capital,
          leanMode: modeA,
          lean: modeA === "auto" ? industryEvalA.autoLean : sideA.lean,
          svgPolygons: splitResult.polygonsA,
          svgPathD: splitResult.svgPathDA,
          centroid: splitResult.centroidA,
          areaShare: splitResult.areaShareA,
          serviceClusters: sideA.serviceClusters,
          resourceBasins: sideA.resourceBasins,
        },
        childB: {
          name: sideB.name,
          code: sideB.code,
          capital: sideB.capital,
          leanMode: modeB,
          lean: modeB === "auto" ? industryEvalB.autoLean : sideB.lean,
          svgPolygons: splitResult.polygonsB,
          svgPathD: splitResult.svgPathDB,
          centroid: splitResult.centroidB,
          areaShare: splitResult.areaShareB,
          serviceClusters: sideB.serviceClusters,
          resourceBasins: sideB.resourceBasins,
        },
      });
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Failed to save state partition.");
    } finally {
      setSaving(false);
    }
  };

  const strokeW = viewBoxInfo.strokeScale;
  const pinR = strokeW * 3.8;
  const parentPathD = polygonsToSvgPathD(geoInfo.polygons);

  const displayedClusters =
    mode === "split" && splitResult?.ok
      ? [
          ...(sideA.serviceClusters || []).map((c) => ({ ...c, side: "A" })),
          ...(sideB.serviceClusters || []).map((c) => ({ ...c, side: "B" })),
        ]
      : (sideA.serviceClusters?.length ? sideA.serviceClusters : parentMeta.serviceClusters || []).map(
          (c) => ({ ...c, side: "A" })
        );
  const displayedBasins =
    mode === "split" && splitResult?.ok
      ? [
          ...(sideA.resourceBasins || []).map((b) => ({ ...b, side: "A" })),
          ...(sideB.resourceBasins || []).map((b) => ({ ...b, side: "B" })),
        ]
      : (sideA.resourceBasins?.length ? sideA.resourceBasins : parentMeta.resourceBasins || []).map(
          (b) => ({ ...b, side: "A" })
        );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="rbac-unlocked w-full max-w-6xl bg-[#0b1120] border border-cyan-500/45 rounded-2xl shadow-2xl flex flex-col max-h-[94vh] overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
              <Scissors className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {mode === "split"
                  ? `Split "${targetStateName}" by Physical Border & Configure Regional Clusters`
                  : `Configure Regional Clusters & Identity — ${targetStateName}`}
              </h3>
              <p className="text-[11px] text-slate-400">
                {mode === "split"
                  ? "Draw a border line across the state below. Clusters & basins inside each territory are automatically awarded by coordinates and can be customized separately."
                  : "Adjust existing cluster intensities, add new pinned clusters, or fine-tune partisan lean and capitals."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left / Top SVG Drawing & Pin Canvas */}
            <div className="lg:col-span-5 bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2.5 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-1">
                  {mode === "split" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setDrawMode("click")}
                        className={`px-2 py-1 rounded-md border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                          drawMode === "click"
                            ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50"
                            : "bg-slate-900 text-slate-400 border-slate-800"
                        }`}
                      >
                        <MousePointer className="w-3 h-3" /> Click Border
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrawMode("drag")}
                        className={`px-2 py-1 rounded-md border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                          drawMode === "drag"
                            ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50"
                            : "bg-slate-900 text-slate-400 border-slate-800"
                        }`}
                      >
                        <PenTool className="w-3 h-3" /> Freehand Drag
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setDrawMode("add_service")}
                    className={`px-2 py-1 rounded-md border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                      drawMode === "add_service"
                        ? "bg-sky-500/20 text-sky-200 border-sky-400"
                        : "bg-slate-900 text-slate-400 border-slate-800"
                    }`}
                  >
                    <MapPin className="w-3 h-3" /> Pin Tech/Finance
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawMode("add_basin")}
                    className={`px-2 py-1 rounded-md border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                      drawMode === "add_basin"
                        ? "bg-amber-500/20 text-amber-200 border-amber-400"
                        : "bg-slate-900 text-slate-400 border-slate-800"
                    }`}
                  >
                    <MapPin className="w-3 h-3" /> Pin Basin
                  </button>
                </div>

                {mode === "split" && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDrawnPoints((p) => p.slice(0, -1))}
                      disabled={drawnPoints.length === 0}
                      className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-35 cursor-pointer"
                      title="Undo last point"
                    >
                      <Undo2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawnPoints([])}
                      disabled={drawnPoints.length === 0}
                      className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-35 cursor-pointer"
                      title="Clear drawn line"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              {mode === "split" && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span>
                    {drawMode === "click"
                      ? "Click vertices along the border you want to carve."
                      : drawMode === "drag"
                      ? "Click and drag across the state to trace a custom border."
                      : "Click inside either region to pin a new cluster at that location."}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => applyLinePreset("horizontal")}
                      className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                    >
                      ― Horizontal Cut
                    </button>
                    <button
                      type="button"
                      onClick={() => applyLinePreset("vertical")}
                      className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                    >
                      │ Vertical Cut
                    </button>
                  </div>
                </div>
              )}

              {/* Interactive SVG Canvas */}
              <div className="relative bg-[#060b14] border border-slate-800 rounded-xl overflow-hidden">
                <svg
                  ref={svgRef}
                  viewBox={viewBoxInfo.str}
                  className="w-full h-[300px] sm:h-[340px] select-none cursor-crosshair touch-none"
                  onPointerDown={handleSvgPointerDown}
                  onPointerMove={handleSvgPointerMove}
                  onPointerUp={handleSvgPointerUp}
                  onPointerLeave={handleSvgPointerUp}
                >
                  {mode === "split" && splitResult?.ok ? (
                    <>
                      <path
                        d={splitResult.svgPathDA}
                        fill="#06b6d4"
                        fillOpacity="0.34"
                        stroke="#22d3ee"
                        strokeWidth={strokeW * 1.4}
                      />
                      <path
                        d={splitResult.svgPathDB}
                        fill="#f59e0b"
                        fillOpacity="0.34"
                        stroke="#fbbf24"
                        strokeWidth={strokeW * 1.4}
                      />
                    </>
                  ) : (
                    <path
                      d={parentPathD}
                      fill="#1e293b"
                      fillOpacity="0.82"
                      stroke="#38bdf8"
                      strokeWidth={strokeW * 1.3}
                    />
                  )}

                  {/* Drawn Cut Polyline */}
                  {drawnPoints.length >= 2 && mode === "split" && (
                    <polyline
                      points={drawnPoints.map((p) => `${p[0]},${p[1]}`).join(" ")}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={strokeW * 1.8}
                      strokeDasharray={`${strokeW * 3} ${strokeW * 2}`}
                      strokeLinecap="round"
                    />
                  )}
                  {mode === "split" &&
                    drawMode === "click" &&
                    drawnPoints.map((p, idx) => (
                      <circle
                        key={`v-${idx}`}
                        cx={p[0]}
                        cy={p[1]}
                        r={pinR * 0.75}
                        fill="#ffffff"
                        stroke="#020617"
                        strokeWidth={strokeW * 0.8}
                      />
                    ))}

                  {/* Service Clusters Pins */}
                  {displayedClusters.map((cl, idx) => {
                    const pt =
                      Array.isArray(cl.svgPt) && cl.svgPt.length === 2
                        ? cl.svgPt
                        : Array.isArray(cl.coords)
                        ? projectGeoPointForState(cl.coords[0], cl.coords[1], parentMeta.rootStateName)
                        : null;
                    if (!pt || !Number.isFinite(pt[0])) return null;
                    const sideColor = cl.side === "B" ? "#fbbf24" : "#22d3ee";
                    return (
                      <g key={`c-${idx}`} transform={`translate(${pt[0]}, ${pt[1]})`} className="pointer-events-none">
                        <rect
                          x={-pinR}
                          y={-pinR}
                          width={pinR * 2}
                          height={pinR * 2}
                          rx={pinR * 0.45}
                          fill={sideColor}
                          stroke="#020617"
                          strokeWidth={strokeW}
                        />
                        <text
                          y={-pinR * 1.35}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize={strokeW * 6.5}
                          fontWeight="700"
                          style={{ textShadow: "0 1px 2px #000" }}
                        >
                          {cl.name}
                        </text>
                      </g>
                    );
                  })}

                  {/* Resource Basins Pins */}
                  {displayedBasins.map((b, idx) => {
                    const pt =
                      Array.isArray(b.svgPt) && b.svgPt.length === 2
                        ? b.svgPt
                        : Array.isArray(b.coords)
                        ? projectGeoPointForState(b.coords[0], b.coords[1], parentMeta.rootStateName)
                        : null;
                    if (!pt || !Number.isFinite(pt[0])) return null;
                    const sideColor = b.side === "B" ? "#f97316" : "#10b981";
                    return (
                      <g key={`b-${idx}`} transform={`translate(${pt[0]}, ${pt[1]})`} className="pointer-events-none">
                        <circle
                          r={pinR}
                          fill={sideColor}
                          stroke="#020617"
                          strokeWidth={strokeW}
                        />
                        <text
                          y={pinR * 2.4}
                          textAnchor="middle"
                          fill="#fde68a"
                          fontSize={strokeW * 6}
                          fontWeight="700"
                          style={{ textShadow: "0 1px 2px #000" }}
                        >
                          {b.name}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Split Geometry Status */}
              {mode === "split" && (
                <div className="text-[11px]">
                  {splitResult?.ok ? (
                    <div className="flex items-center gap-1.5 text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-2.5 py-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Clean split ready: <strong>{sideA.name}</strong> ({Math.round(splitResult.areaShareA * 100)}%) &amp;{" "}
                        <strong>{sideB.name}</strong> ({Math.round(splitResult.areaShareB * 100)}%).
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {splitResult?.error ||
                          "Draw at least 2 points across the state polygon (or click Horizontal/Vertical Cut) to slice."}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Configurable Cluster & Identity Panels */}
            <div className={`lg:col-span-7 grid grid-cols-1 ${mode === "split" ? "md:grid-cols-2" : ""} gap-3.5`}>
              <ClusterConfigColumn
                title={mode === "split" ? "Territory 1 (Cyan Region)" : `Territory Profile (${sideA.code})`}
                accentClass="border-cyan-500/45"
                sideConfig={sideA}
                onChangeSide={setSideA}
                derived={derivedA}
                industryEval={industryEvalA}
                areaShare={mode === "split" ? splitResult?.areaShareA ?? 0.5 : 1}
                estSharePct={estimates.shareA}
                estEv={estimates.evA}
                estHouse={estimates.hA}
                isSplitMode={mode === "split"}
                onTransferItem={(kind, idx) => transferItem("A", kind, idx)}
                onActivatePinDrop={(tool) => setDrawMode(tool)}
              />

              {mode === "split" && (
                <ClusterConfigColumn
                  title="Territory 2 (Amber Region)"
                  accentClass="border-amber-500/45"
                  sideConfig={sideB}
                  onChangeSide={setSideB}
                  derived={derivedB}
                  industryEval={industryEvalB}
                  areaShare={splitResult?.areaShareB ?? 0.5}
                  estSharePct={estimates.shareB}
                  estEv={estimates.evB}
                  estHouse={estimates.hB}
                  isSplitMode={true}
                  onTransferItem={(kind, idx) => transferItem("B", kind, idx)}
                  onActivatePinDrop={(tool) => setDrawMode(tool)}
                />
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-900/80 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-400">
            Clusters marked <span className="text-emerald-300 font-bold">GEO</span> were awarded automatically based on their map location.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || (mode === "split" && !splitResult?.ok)}
              onClick={handleSubmit}
              className="px-4 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-cyan-500/20"
            >
              <Scissors className="w-3.5 h-3.5" />
              {saving
                ? "Applying..."
                : mode === "split"
                ? "Apply State Split & Save Clusters"
                : "Save Cluster Configuration"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
