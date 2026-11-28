import * as topojson from "topojson-client";
import usAtlas from "us-atlas/states-10m.json";
import usCountiesAtlas from "us-atlas/counties-10m.json";
import {
  projectConusAlbers,
  projectAlaska,
  projectHawaii,
  projectGeoPointForState,
  invertGeoPointForState,
  ensurePositiveArea,
  polygonsToSvgPathD,
  computePolygonsCentroid,
} from "./statePolygonSplitter.js";

export {
  projectConusAlbers,
  projectAlaska,
  projectHawaii,
  projectGeoPointForState,
  invertGeoPointForState,
};

export const NORTHEAST_CALLOUT_CODES = ["VT", "NH", "MA", "RI", "CT", "NJ", "DE", "MD", "DC"];

export const US_STATES_GEO = topojson.feature(usAtlas, usAtlas.objects.states);
export const US_COUNTIES_GEO = topojson.feature(usCountiesAtlas, usCountiesAtlas.objects.counties);

function ringToSvgPath(ring, projectFn) {
  let d = "";
  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    const [x, y] = projectFn(lon, lat);
    d += `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return d + "Z";
}

function computeRingCentroidAndArea(ring, projectFn) {
  if (!Array.isArray(ring) || ring.length < 3) return { x: 0, y: 0, area: 0 };
  let areaSum = 0;
  let cxSum = 0;
  let cySum = 0;
  const pts = ring.map(([lon, lat]) => projectFn(lon, lat));
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    const cross = x0 * y1 - x1 * y0;
    areaSum += cross;
    cxSum += (x0 + x1) * cross;
    cySum += (y0 + y1) * cross;
  }
  const area = Math.abs(areaSum) / 2;
  if (area < 1e-3 || Math.abs(areaSum) < 1e-6) {
    const avgX = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const avgY = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return { x: avgX, y: avgY, area: pts.length };
  }
  return {
    x: cxSum / (3 * areaSum),
    y: cySum / (3 * areaSum),
    area,
  };
}

const CENTROID_TWEAKS = {
  Michigan: [12, 16],
  Florida: [14, 0],
  Louisiana: [-6, 4],
  Idaho: [0, 10],
  California: [-6, 0],
  Alaska: [-4, 18],
  Hawaii: [20, 14],
};

let cachedStateFeatures = null;

/**
 * Builds projected SVG paths & mainland label centroids for all 50 US states + District of Columbia.
 */
export function getProjectedUsStateFeatures() {
  if (cachedStateFeatures) return cachedStateFeatures;

  const features = [];
  for (const feat of US_STATES_GEO.features) {
    const name = feat.properties?.name || "";
    if (!name || name === "Puerto Rico" || !feat.geometry) continue;

    const proj =
      name === "Alaska"
        ? projectAlaska
        : name === "Hawaii"
        ? projectHawaii
        : projectConusAlbers;

    const { type, coordinates } = feat.geometry;
    const outerRings =
      type === "Polygon"
        ? [coordinates[0]]
        : type === "MultiPolygon"
        ? coordinates.map((poly) => poly[0])
        : [];

    const d =
      type === "Polygon"
        ? coordinates.map((r) => ringToSvgPath(r, proj)).join(" ")
        : type === "MultiPolygon"
        ? coordinates.map((poly) => poly.map((r) => ringToSvgPath(r, proj)).join(" ")).join(" ")
        : "";

    let bestCentroid = { x: 475, y: 265, area: -1 };
    for (const r of outerRings) {
      const c = computeRingCentroidAndArea(r, proj);
      if (c.area > bestCentroid.area) {
        bestCentroid = c;
      }
    }
    const tweak = CENTROID_TWEAKS[name] || [0, 0];
    features.push({
      name,
      d,
      centroid: [
        Number((bestCentroid.x + tweak[0]).toFixed(1)),
        Number((bestCentroid.y + tweak[1]).toFixed(1)),
      ],
    });
  }

  cachedStateFeatures = features;
  return cachedStateFeatures;
}

/**
 * Returns projected 2D SVG polygons (`Array<Array<[x, y]>>`) for any canonical US state
 * OR an existing custom split state so physical borders can be drawn across either.
 */
export function getRawStatePolygonsFromGeo(stateName, customStates = []) {
  const customMatch = (customStates || []).find((cs) => cs.name === stateName || cs.id === stateName);
  if (customMatch && Array.isArray(customMatch.svgPolygons) && customMatch.svgPolygons.length > 0) {
    return {
      polygons: customMatch.svgPolygons,
      rootStateName: customMatch.rootStateName || customMatch.name,
      isCustom: true,
      customState: customMatch,
    };
  }

  const feat = US_STATES_GEO.features.find((f) => f.properties?.name === stateName);
  if (!feat || !feat.geometry) return null;

  const proj =
    stateName === "Alaska"
      ? projectAlaska
      : stateName === "Hawaii"
      ? projectHawaii
      : projectConusAlbers;

  const { type, coordinates } = feat.geometry;
  const outerRings =
    type === "Polygon"
      ? [coordinates[0]]
      : type === "MultiPolygon"
      ? coordinates.map((poly) => poly[0])
      : [];

  const polygons = outerRings
    .map((ring) => ensurePositiveArea(ring.map(([lon, lat]) => proj(lon, lat))))
    .filter((r) => r.length >= 3);

  return {
    polygons,
    rootStateName: stateName,
    isCustom: false,
    customState: null,
  };
}

/**
 * Returns active projected SVG features combining canonical US states (excluding replaced root states)
 * and all user-created split states in `state.customStates`.
 */
export function getEffectiveProjectedStateFeatures(state = {}) {
  const customStates = Array.isArray(state?.customStates) ? state.customStates : [];
  const replacedRootStates = new Set(customStates.map((cs) => cs.rootStateName).filter(Boolean));

  const base = getProjectedUsStateFeatures()
    .filter((f) => !replacedRootStates.has(f.name))
    .map((f) => ({
      ...f,
      isCustom: false,
      rootStateName: f.name,
      customState: null,
    }));

  const custom = customStates.map((cs) => ({
    name: cs.name,
    d: cs.svgPathD || polygonsToSvgPathD(cs.svgPolygons || []),
    centroid: cs.centroid || computePolygonsCentroid(cs.svgPolygons || []),
    isCustom: true,
    rootStateName: cs.rootStateName,
    customState: cs,
  }));

  return [...base, ...custom];
}
