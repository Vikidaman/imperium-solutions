import * as topojson from "topojson-client";
import usAtlas from "us-atlas/states-10m.json";
import usCountiesAtlas from "us-atlas/counties-10m.json";

export const NORTHEAST_CALLOUT_CODES = ["VT", "NH", "MA", "RI", "CT", "NJ", "DE", "MD", "DC"];

export const US_STATES_GEO = topojson.feature(usAtlas, usAtlas.objects.states);
export const US_COUNTIES_GEO = topojson.feature(usCountiesAtlas, usCountiesAtlas.objects.counties);

// Albers Equal-Area Conic projection centered on CONUS -> 940x560 canvas
export function projectConusAlbers(lon, lat) {
  const rad = Math.PI / 180;
  const phi0 = 37.5 * rad;
  const phi1 = 29.5 * rad;
  const phi2 = 45.5 * rad;
  const lam0 = -96 * rad;

  const n = 0.5 * (Math.sin(phi1) + Math.sin(phi2));
  const c = Math.cos(phi1) ** 2 + 2 * n * Math.sin(phi1);
  const rho0 = Math.sqrt(Math.max(0.0001, c - 2 * n * Math.sin(phi0))) / n;

  const phi = lat * rad;
  const lam = lon * rad;
  const rho = Math.sqrt(Math.max(0.0001, c - 2 * n * Math.sin(phi))) / n;
  const theta = n * (lam - lam0);

  const scale = 1040;
  const x = 475 + scale * rho * Math.sin(theta);
  const y = 265 - scale * (rho0 - rho * Math.cos(theta));
  return [x, y];
}

export function projectAlaska(lon, lat) {
  const unwrapped = lon > 0 ? lon - 360 : lon;
  const x = 42 + ((unwrapped + 174) / (174 - 129)) * 165;
  const y = 415 + ((72 - lat) / (72 - 51)) * 120;
  return [x, y];
}

export function projectHawaii(lon, lat) {
  const x = 225 + ((lon + 161) / 7.5) * 95;
  const y = 465 + ((22.6 - lat) / 4.2) * 65;
  return [x, y];
}

export function projectGeoPointForState(lon, lat, stateName = "") {
  if (stateName === "Alaska" || lat > 50 || lon < -128) {
    return projectAlaska(lon, lat);
  }
  if (stateName === "Hawaii" || (lat < 24 && lon < -150)) {
    return projectHawaii(lon, lat);
  }
  return projectConusAlbers(lon, lat);
}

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
