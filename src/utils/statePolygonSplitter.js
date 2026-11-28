/**
 * Pure 2D Vector Geometry, Albers Conic Projection (+ Exact Closed-Form Inverses),
 * Planar Subdivision Polygon Splitting, and Geographic Cluster Attribution.
 * Zero .json imports — safe for both Node/Cloudflare Workers and Browser Vite builds.
 */

// --- ALBERS CONIC PROJECTION & EXACT CLOSED-FORM INVERSES ---

const ALBERS_RAD = Math.PI / 180;
const ALBERS_PHI0 = 37.5 * ALBERS_RAD;
const ALBERS_PHI1 = 29.5 * ALBERS_RAD;
const ALBERS_PHI2 = 45.5 * ALBERS_RAD;
const ALBERS_LAM0 = -96 * ALBERS_RAD;
const ALBERS_N = 0.5 * (Math.sin(ALBERS_PHI1) + Math.sin(ALBERS_PHI2));
const ALBERS_C = Math.cos(ALBERS_PHI1) ** 2 + 2 * ALBERS_N * Math.sin(ALBERS_PHI1);
const ALBERS_RHO0 =
  Math.sqrt(Math.max(0.0001, ALBERS_C - 2 * ALBERS_N * Math.sin(ALBERS_PHI0))) / ALBERS_N;
const ALBERS_SCALE = 1040;

export function projectConusAlbers(lon, lat) {
  const phi = lat * ALBERS_RAD;
  const lam = lon * ALBERS_RAD;
  const rho =
    Math.sqrt(Math.max(0.0001, ALBERS_C - 2 * ALBERS_N * Math.sin(phi))) / ALBERS_N;
  const theta = ALBERS_N * (lam - ALBERS_LAM0);
  const x = 475 + ALBERS_SCALE * rho * Math.sin(theta);
  const y = 265 - ALBERS_SCALE * (ALBERS_RHO0 - rho * Math.cos(theta));
  return [x, y];
}

export function invertConusAlbers(x, y) {
  const dx = (x - 475) / ALBERS_SCALE;
  const dy = ALBERS_RHO0 - (265 - y) / ALBERS_SCALE;
  const rho = Math.hypot(dx, dy);
  const theta = Math.atan2(dx, dy);
  const lam = ALBERS_LAM0 + theta / ALBERS_N;
  const sinPhi = Math.max(
    -0.9999,
    Math.min(0.9999, (ALBERS_C - (ALBERS_N * rho) ** 2) / (2 * ALBERS_N))
  );
  const phi = Math.asin(sinPhi);
  return [Number((lam / ALBERS_RAD).toFixed(4)), Number((phi / ALBERS_RAD).toFixed(4))];
}

export function projectAlaska(lon, lat) {
  const unwrapped = lon > 0 ? lon - 360 : lon;
  const x = 42 + ((unwrapped + 174) / (174 - 129)) * 165;
  const y = 415 + ((72 - lat) / (72 - 51)) * 120;
  return [x, y];
}

export function invertAlaska(x, y) {
  let lon = ((x - 42) / 165) * 45 - 174;
  if (lon < -180) lon += 360;
  const lat = 72 - ((y - 415) / 120) * 21;
  return [Number(lon.toFixed(4)), Number(lat.toFixed(4))];
}

export function projectHawaii(lon, lat) {
  const x = 225 + ((lon + 161) / 7.5) * 95;
  const y = 465 + ((22.6 - lat) / 4.2) * 65;
  return [x, y];
}

export function invertHawaii(x, y) {
  const lon = ((x - 225) / 95) * 7.5 - 161;
  const lat = 22.6 - ((y - 465) / 65) * 4.2;
  return [Number(lon.toFixed(4)), Number(lat.toFixed(4))];
}

export function projectGeoPointForState(lon, lat, stateName = "") {
  if (stateName === "Hawaii" || (lat < 25 && lon < -145)) {
    return projectHawaii(lon, lat);
  }
  if (stateName === "Alaska" || lat > 50 || lon < -128) {
    return projectAlaska(lon, lat);
  }
  return projectConusAlbers(lon, lat);
}

export function invertGeoPointForState(x, y, rootStateName = "") {
  if (rootStateName === "Alaska") return invertAlaska(x, y);
  if (rootStateName === "Hawaii") return invertHawaii(x, y);
  return invertConusAlbers(x, y);
}

// --- 2D RING & POLYGON UTILITIES ---

export function ringSignedArea(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    sum += x0 * y1 - x1 * y0;
  }
  return sum / 2;
}

export function ensurePositiveArea(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return [];
  const cleaned = [];
  for (let i = 0; i < ring.length; i++) {
    const pt = ring[i];
    if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) continue;
    const prev = cleaned[cleaned.length - 1];
    if (!prev || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > 1e-6) {
      cleaned.push([Number(pt[0]), Number(pt[1])]);
    }
  }
  if (
    cleaned.length > 2 &&
    Math.hypot(
      cleaned[0][0] - cleaned[cleaned.length - 1][0],
      cleaned[0][1] - cleaned[cleaned.length - 1][1]
    ) < 1e-6
  ) {
    cleaned.pop();
  }
  if (cleaned.length < 3) return [];
  return ringSignedArea(cleaned) < 0 ? [...cleaned].reverse() : cleaned;
}

export function pointInRing(pt, ring) {
  const [px, py] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInRings(pt, polygons = []) {
  for (const ring of polygons || []) {
    if (pointInRing(pt, ring)) return true;
  }
  return false;
}

function pointToSegmentDistSq(pt, a, b) {
  const [px, py] = pt;
  const [ax, ay] = a;
  const [bx, by] = b;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return (px - ax) ** 2 + (py - ay) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return (px - cx) ** 2 + (py - cy) ** 2;
}

export function minDistToPolygons(pt, polygons = []) {
  let best = Infinity;
  for (const ring of polygons || []) {
    for (let i = 0; i < ring.length; i++) {
      const d = pointToSegmentDistSq(pt, ring[i], ring[(i + 1) % ring.length]);
      if (d < best) best = d;
    }
  }
  return Math.sqrt(best);
}

function minDistToRingBoundary(pt, ring) {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const d = pointToSegmentDistSq(pt, ring[i], ring[(i + 1) % ring.length]);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/**
 * Finds a guaranteed strictly-interior point for any simple polygon (including thin concave crescents).
 */
export function findInteriorSamplePoint(ring) {
  if (!ring || ring.length < 3) return [0, 0];
  let sumX = 0;
  let sumY = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  const ySet = new Set();
  for (const [x, y] of ring) {
    sumX += x;
    sumY += y;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    ySet.add(y);
  }
  const avgPt = [sumX / ring.length, sumY / ring.length];
  if (pointInRing(avgPt, ring) && minDistToRingBoundary(avgPt, ring) > 1e-3) {
    return avgPt;
  }

  // Scanline midpoints across sorted distinct y coordinates
  const ys = [...ySet].sort((a, b) => a - b);
  let bestSpan = -1;
  let bestPt = avgPt;
  const candidateYs = [];
  for (let i = 0; i < ys.length - 1; i++) {
    candidateYs.push((ys[i] + ys[i + 1]) / 2);
  }
  candidateYs.push(minY + (maxY - minY) * 0.5);

  for (const y of candidateYs) {
    const xs = [];
    for (let i = 0; i < ring.length; i++) {
      const [x1, y1] = ring[i];
      const [x2, y2] = ring[(i + 1) % ring.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const span = xs[i + 1] - xs[i];
      if (span > bestSpan) {
        bestSpan = span;
        bestPt = [(xs[i] + xs[i + 1]) / 2, y];
      }
    }
  }
  return bestPt;
}

export function polygonsToSvgPathD(polygons = []) {
  return (polygons || [])
    .filter((ring) => Array.isArray(ring) && ring.length >= 3)
    .map((ring) => {
      let d = "";
      for (let i = 0; i < ring.length; i++) {
        d += `${i === 0 ? "M" : "L"}${Number(ring[i][0]).toFixed(1)},${Number(ring[i][1]).toFixed(1)}`;
      }
      return d + "Z";
    })
    .join(" ");
}

export function computePolygonsCentroid(polygons = []) {
  let bestRing = null;
  let bestArea = -1;
  for (const ring of polygons || []) {
    const a = Math.abs(ringSignedArea(ring));
    if (a > bestArea) {
      bestArea = a;
      bestRing = ring;
    }
  }
  if (!bestRing || bestRing.length < 3) return [475, 265];
  let cx = 0;
  let cy = 0;
  let area6 = 0;
  for (let i = 0; i < bestRing.length; i++) {
    const [x0, y0] = bestRing[i];
    const [x1, y1] = bestRing[(i + 1) % bestRing.length];
    const cross = x0 * y1 - x1 * y0;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
    area6 += cross;
  }
  if (Math.abs(area6) < 1e-4) {
    return findInteriorSamplePoint(bestRing);
  }
  const cand = [Number((cx / (3 * area6)).toFixed(1)), Number((cy / (3 * area6)).toFixed(1))];
  if (pointInRing(cand, bestRing)) return cand;
  const fallback = findInteriorSamplePoint(bestRing);
  return [Number(fallback[0].toFixed(1)), Number(fallback[1].toFixed(1))];
}

export function getPolygonsBoundingBox(polygons = []) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of polygons || []) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (!Number.isFinite(minX)) return { minX: 0, minY: 0, maxX: 940, maxY: 560, diag: 1094 };
  return {
    minX,
    minY,
    maxX,
    maxY,
    diag: Math.hypot(maxX - minX, maxY - minY),
  };
}

// --- POLYLINE PREPROCESSING & PLANAR SUBDIVISION SPLITTER ---

function rdpStep(pts, eps) {
  if (pts.length <= 2) return pts;
  let maxD = 0;
  let idx = 0;
  const a = pts[0];
  const b = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.sqrt(pointToSegmentDistSq(pts[i], a, b));
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > eps) {
    const left = rdpStep(pts.slice(0, idx + 1), eps);
    const right = rdpStep(pts.slice(idx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [a, b];
}

export function simplifyPolylineRdp(points = [], epsilon = 1.4) {
  const dedup = [];
  for (const pt of points || []) {
    if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) continue;
    const prev = dedup[dedup.length - 1];
    if (!prev || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > 0.6) {
      dedup.push([Number(pt[0]), Number(pt[1])]);
    }
  }
  if (dedup.length <= 2) return dedup;
  const simplified = dedup.length > 3 ? rdpStep(dedup, epsilon) : dedup;

  // Untangle accidental freehand self-intersections
  const clean = [...simplified];
  let changed = true;
  let guard = 30;
  while (changed && guard-- > 0 && clean.length >= 4) {
    changed = false;
    for (let i = 0; i < clean.length - 3 && !changed; i++) {
      for (let j = i + 2; j < clean.length - 1; j++) {
        const hit = segmentIntersection(clean[i], clean[i + 1], clean[j], clean[j + 1]);
        if (hit && hit.t1 > 1e-4 && hit.t1 < 1 - 1e-4 && hit.t2 > 1e-4 && hit.t2 < 1 - 1e-4) {
          clean.splice(i + 1, j - i, hit.point);
          changed = true;
          break;
        }
      }
    }
  }
  return clean;
}

function segmentIntersection(a, b, c, d) {
  const rX = b[0] - a[0];
  const rY = b[1] - a[1];
  const sX = d[0] - c[0];
  const sY = d[1] - c[1];
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-9) return null;
  const qpx = c[0] - a[0];
  const qpy = c[1] - a[1];
  const t1 = (qpx * sY - qpy * sX) / denom;
  const t2 = (qpx * rY - qpy * rX) / denom;
  if (t1 < -1e-6 || t1 > 1 + 1e-6 || t2 < -1e-6 || t2 > 1 + 1e-6) return null;
  const ct1 = Math.max(0, Math.min(1, t1));
  const ct2 = Math.max(0, Math.min(1, t2));
  return {
    point: [a[0] + ct1 * rX, a[1] + ct1 * rY],
    t1: ct1,
    t2: ct2,
  };
}

function boxPerimeterParam([x, y], b) {
  const w = Math.max(1e-6, b.maxX - b.minX);
  const h = Math.max(1e-6, b.maxY - b.minY);
  const dTop = Math.abs(y - b.minY);
  const dRight = Math.abs(x - b.maxX);
  const dBottom = Math.abs(y - b.maxY);
  const dLeft = Math.abs(x - b.minX);
  const minD = Math.min(dTop, dRight, dBottom, dLeft);
  if (minD === dTop) return (x - b.minX) / w;
  if (minD === dRight) return 1 + (y - b.minY) / h;
  if (minD === dBottom) return 2 + (b.maxX - x) / w;
  return 3 + (b.maxY - y) / h;
}

function buildExtendedChordAndClipBox(drawnPts, polyBox) {
  const pad = Math.max(90, polyBox.diag * 0.75);
  const b = {
    minX: polyBox.minX - pad,
    minY: polyBox.minY - pad,
    maxX: polyBox.maxX + pad,
    maxY: polyBox.maxY + pad,
  };
  const extLen = Math.max(400, polyBox.diag * 3.5);
  const pts = drawnPts.map((p) => [p[0], p[1]]);
  const [p0x, p0y] = pts[0];
  const [p1x, p1y] = pts[1];
  const l0 = Math.max(1e-6, Math.hypot(p0x - p1x, p0y - p1y));
  const qStart = [p0x + ((p0x - p1x) / l0) * extLen, p0y + ((p0y - p1y) / l0) * extLen];

  const n = pts.length;
  const [pAx, pAy] = pts[n - 2];
  const [pBx, pBy] = pts[n - 1];
  const lN = Math.max(1e-6, Math.hypot(pBx - pAx, pBy - pAy));
  const qEnd = [pBx + ((pBx - pAx) / lN) * extLen, pBy + ((pBy - pAy) / lN) * extLen];

  const extPoly = [qStart, ...pts, qEnd];
  const boxEdges = [
    [[b.minX, b.minY], [b.maxX, b.minY]],
    [[b.maxX, b.minY], [b.maxX, b.maxY]],
    [[b.maxX, b.maxY], [b.minX, b.maxY]],
    [[b.minX, b.maxY], [b.minX, b.minY]],
  ];

  const hits = [];
  for (let i = 0; i < extPoly.length - 1; i++) {
    for (const [eA, eB] of boxEdges) {
      const res = segmentIntersection(extPoly[i], extPoly[i + 1], eA, eB);
      if (res) {
        hits.push({ s: i + res.t1, segIdx: i, pt: res.point });
      }
    }
  }
  hits.sort((u, v) => u.s - v.s);

  // Deduplicate corner hits with identical s
  const uniqueHits = [];
  for (const h of hits) {
    if (!uniqueHits.length || Math.hypot(h.pt[0] - uniqueHits[uniqueHits.length - 1].pt[0], h.pt[1] - uniqueHits[uniqueHits.length - 1].pt[1]) > 1e-3) {
      uniqueHits.push(h);
    }
  }

  if (uniqueHits.length < 2) {
    return null;
  }

  const first = uniqueHits[0];
  const last = uniqueHits[uniqueHits.length - 1];
  const chord = [first.pt];
  for (let idx = first.segIdx + 1; idx <= last.segIdx; idx++) {
    const pt = extPoly[idx];
    if (Math.hypot(pt[0] - chord[chord.length - 1][0], pt[1] - chord[chord.length - 1][1]) > 0.25) {
      chord.push(pt);
    }
  }
  if (Math.hypot(last.pt[0] - chord[chord.length - 1][0], last.pt[1] - chord[chord.length - 1][1]) > 0.25) {
    chord.push(last.pt);
  }

  // Construct clipLeft by closing chord along bounding box perimeter (positive orientation)
  const pOut = boxPerimeterParam(last.pt, b);
  const pIn = boxPerimeterParam(first.pt, b);
  const corners = [
    [1, [b.maxX, b.minY]],
    [2, [b.maxX, b.maxY]],
    [3, [b.minX, b.maxY]],
    [0, [b.minX, b.minY]],
  ];
  const clipLeft = [...chord];
  const delta = (pIn - pOut + 4) % 4;
  // Walk strictly increasing perimeter parameter (mod 4) from pOut to pIn
  const orderedCorners = corners
    .map(([cp, pt]) => ({ dist: (cp - pOut + 4) % 4, pt }))
    .filter((c) => c.dist > 1e-5 && c.dist < delta - 1e-5)
    .sort((u, v) => u.dist - v.dist);
  for (const c of orderedCorners) clipLeft.push(c.pt);

  return { chord, clipLeft: ensurePositiveArea(clipLeft) };
}

function splitSingleRingByChord(rawRing, chord, clipLeft) {
  const ring = ensurePositiveArea(rawRing);
  if (ring.length < 3) return { left: [], right: [] };

  const boundarySegs = ring.map((a, i) => ({
    a,
    b: ring[(i + 1) % ring.length],
    isCut: false,
    ts: [0, 1],
  }));
  const cutSegs = [];
  for (let i = 0; i < chord.length - 1; i++) {
    cutSegs.push({ a: chord[i], b: chord[i + 1], isCut: true, ts: [0, 1] });
  }

  let hasInteriorCut = false;
  for (const bs of boundarySegs) {
    for (const cs of cutSegs) {
      const hit = segmentIntersection(bs.a, bs.b, cs.a, cs.b);
      if (hit) {
        bs.ts.push(hit.t1);
        cs.ts.push(hit.t2);
      }
    }
  }

  // Spatial vertex registry (0.002 px snap tolerance to weld endpoints consistently)
  const SNAP = 2e-3;
  const vertices = [];
  const getVertexId = (pt) => {
    for (let i = 0; i < vertices.length; i++) {
      if (Math.hypot(vertices[i][0] - pt[0], vertices[i][1] - pt[1]) < SNAP) {
        return i;
      }
    }
    vertices.push([pt[0], pt[1]]);
    return vertices.length - 1;
  };

  const splitIntoSubEdges = (seg) => {
    const sorted = [...seg.ts].sort((u, v) => u - v);
    const dedupT = [];
    for (const t of sorted) {
      if (!dedupT.length || t - dedupT[dedupT.length - 1] > 1e-6) dedupT.push(t);
    }
    const edges = [];
    for (let i = 0; i < dedupT.length - 1; i++) {
      const t0 = dedupT[i];
      const t1 = dedupT[i + 1];
      const p0 = [seg.a[0] + t0 * (seg.b[0] - seg.a[0]), seg.a[1] + t0 * (seg.b[1] - seg.a[1])];
      const p1 = [seg.a[0] + t1 * (seg.b[0] - seg.a[0]), seg.a[1] + t1 * (seg.b[1] - seg.a[1])];
      const u = getVertexId(p0);
      const v = getVertexId(p1);
      if (u !== v) edges.push([u, v]);
    }
    return edges;
  };

  const halfEdges = [];
  const seenBoundaryPairs = new Set();
  for (const bs of boundarySegs) {
    for (const [u, v] of splitIntoSubEdges(bs)) {
      const key = `${u}->${v}`;
      if (!seenBoundaryPairs.has(key)) {
        seenBoundaryPairs.add(key);
        halfEdges.push({ from: u, to: v, isCut: false, used: false });
      }
    }
  }

  for (const cs of cutSegs) {
    for (const [u, v] of splitIntoSubEdges(cs)) {
      const pa = vertices[u];
      const pb = vertices[v];
      const mid = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
      if (
        !seenBoundaryPairs.has(`${u}->${v}`) &&
        !seenBoundaryPairs.has(`${v}->${u}`) &&
        pointInRing(mid, ring) &&
        minDistToRingBoundary(mid, ring) > 1e-3
      ) {
        hasInteriorCut = true;
        halfEdges.push({ from: u, to: v, isCut: true, used: false });
        halfEdges.push({ from: v, to: u, isCut: true, used: false });
      }
    }
  }

  if (!hasInteriorCut) {
    const sample = findInteriorSamplePoint(ring);
    return pointInRing(sample, clipLeft) ? { left: [ring], right: [] } : { left: [], right: [ring] };
  }

  // Prune any degree-1 cut dead-ends iteratively
  let activeEdges = halfEdges;
  let pruned = true;
  while (pruned) {
    pruned = false;
    const outCount = new Map();
    const inCount = new Map();
    for (const e of activeEdges) {
      outCount.set(e.from, (outCount.get(e.from) || 0) + 1);
      inCount.set(e.to, (inCount.get(e.to) || 0) + 1);
    }
    const deadVerts = new Set();
    for (const [v, oc] of outCount.entries()) {
      if (oc <= 1 && (inCount.get(v) || 0) <= 1) {
        const hasOnlyCut = activeEdges.every((e) => (e.from !== v && e.to !== v) || e.isCut);
        if (hasOnlyCut) deadVerts.add(v);
      }
    }
    if (deadVerts.size > 0) {
      activeEdges = activeEdges.filter((e) => !deadVerts.has(e.from) && !deadVerts.has(e.to));
      pruned = true;
    }
  }

  const normAngle = (a) => {
    const m = a % (2 * Math.PI);
    return m < 0 ? m + 2 * Math.PI : m;
  };

  // Build adjacency sorted by outgoing angle [0, 2*PI)
  const adj = new Map();
  for (let i = 0; i < activeEdges.length; i++) {
    const e = activeEdges[i];
    const [fx, fy] = vertices[e.from];
    const [tx, ty] = vertices[e.to];
    e.angle = normAngle(Math.atan2(ty - fy, tx - fx));
    if (!adj.has(e.from)) adj.set(e.from, []);
    adj.get(e.from).push(i);
  }
  for (const list of adj.values()) {
    list.sort((ia, ib) => activeEdges[ia].angle - activeEdges[ib].angle);
  }

  const pickNextHalfEdge = (currEdge) => {
    const atV = adj.get(currEdge.to);
    if (!atV || atV.length === 0) return -1;
    const [ax, ay] = vertices[currEdge.from];
    const [bx, by] = vertices[currEdge.to];
    const revAngle = normAngle(Math.atan2(ay - by, ax - bx));
    // Largest angle strictly less than revAngle (wrapping around 2*PI) -> minimal CCW/positive interior turn
    let candidate = -1;
    for (let k = atV.length - 1; k >= 0; k--) {
      const idx = atV[k];
      if (activeEdges[idx].to === currEdge.from) continue;
      if (activeEdges[idx].angle < revAngle - 1e-6) {
        candidate = idx;
        break;
      }
    }
    if (candidate === -1) {
      for (let k = atV.length - 1; k >= 0; k--) {
        const idx = atV[k];
        if (activeEdges[idx].to !== currEdge.from) {
          candidate = idx;
          break;
        }
      }
    }
    return candidate;
  };

  const left = [];
  const right = [];
  for (let startIdx = 0; startIdx < activeEdges.length; startIdx++) {
    if (activeEdges[startIdx].used) continue;
    const facePts = [];
    let currIdx = startIdx;
    let steps = 0;
    const maxSteps = activeEdges.length + 5;
    let closed = false;
    while (currIdx !== -1 && !activeEdges[currIdx].used && steps < maxSteps) {
      const e = activeEdges[currIdx];
      e.used = true;
      facePts.push(vertices[e.from]);
      currIdx = pickNextHalfEdge(e);
      steps++;
      if (currIdx === startIdx) {
        closed = true;
        break;
      }
    }
    if (!closed || facePts.length < 3) continue;
    const sArea = ringSignedArea(facePts);
    if (sArea <= 0.05) continue;
    const sample = findInteriorSamplePoint(facePts);
    if (!pointInRing(sample, ring)) continue;
    if (pointInRing(sample, clipLeft)) {
      left.push(facePts);
    } else {
      right.push(facePts);
    }
  }

  return { left, right };
}

/**
 * Splits a multi-polygon state geometry along a drawn polyline (`[x, y][]` in SVG coordinates).
 */
export function splitPolygonsByPolyline(inputPolygons = [], rawDrawnPoints = []) {
  const polygons = (inputPolygons || []).map(ensurePositiveArea).filter((r) => r.length >= 3);
  if (polygons.length === 0) {
    return { ok: false, error: "Selected state geometry is empty." };
  }

  const drawnPoints = simplifyPolylineRdp(rawDrawnPoints, 1.4);
  if (drawnPoints.length < 2) {
    return { ok: false, error: "Draw a line with at least 2 distinct points across the state." };
  }

  const polyBox = getPolygonsBoundingBox(polygons);
  const clipInfo = buildExtendedChordAndClipBox(drawnPoints, polyBox);
  if (!clipInfo) {
    return { ok: false, error: "Unable to extend the border line across the state's bounding box." };
  }

  const polygonsA = [];
  const polygonsB = [];
  for (const ring of polygons) {
    const { left, right } = splitSingleRingByChord(ring, clipInfo.chord, clipInfo.clipLeft);
    polygonsA.push(...left);
    polygonsB.push(...right);
  }

  const totalArea = polygons.reduce((s, r) => s + Math.abs(ringSignedArea(r)), 0);
  const areaA = polygonsA.reduce((s, r) => s + Math.abs(ringSignedArea(r)), 0);
  const areaB = polygonsB.reduce((s, r) => s + Math.abs(ringSignedArea(r)), 0);

  if (polygonsA.length === 0 || polygonsB.length === 0 || areaA < totalArea * 0.015 || areaB < totalArea * 0.015) {
    return {
      ok: false,
      error: "The drawn border must slice cleanly across the state interior so both resulting states contain territory.",
    };
  }

  const areaShareA = Number((areaA / Math.max(1e-6, areaA + areaB)).toFixed(4));
  const areaShareB = Number((1 - areaShareA).toFixed(4));

  return {
    ok: true,
    polygonsA,
    polygonsB,
    svgPathDA: polygonsToSvgPathD(polygonsA),
    svgPathDB: polygonsToSvgPathD(polygonsB),
    centroidA: computePolygonsCentroid(polygonsA),
    centroidB: computePolygonsCentroid(polygonsB),
    areaA: Number(areaA.toFixed(2)),
    areaB: Number(areaB.toFixed(2)),
    areaShareA,
    areaShareB,
    clippedChord: clipInfo.chord,
  };
}

// --- GEOGRAPHIC CLUSTER AWARDING & CLUSTER-DRIVEN ENDOWMENTS ---

/**
 * Assigns each existing service cluster and resource basin to side A or side B
 * purely by its physical geographic coordinates relative to the split polygons.
 */
export function assignClustersByGeography({
  serviceClusters = [],
  resourceBasins = [],
  polygonsA = [],
  polygonsB = [],
  rootStateName = "",
}) {
  const classifyItem = (item, idx, prefix) => {
    const pt =
      Array.isArray(item.svgPt) && item.svgPt.length === 2
        ? item.svgPt
        : Array.isArray(item.coords) && item.coords.length === 2
        ? projectGeoPointForState(item.coords[0], item.coords[1], rootStateName)
        : [475, 265];
    const inA = pointInRings(pt, polygonsA);
    const inB = pointInRings(pt, polygonsB);
    let side = "A";
    if (inA && !inB) side = "A";
    else if (inB && !inA) side = "B";
    else {
      side = minDistToPolygons(pt, polygonsA) <= minDistToPolygons(pt, polygonsB) ? "A" : "B";
    }
    return {
      side,
      enriched: {
        ...item,
        id: item.id || `${prefix}_${idx}_${Math.round(pt[0])}_${Math.round(pt[1])}`,
        intensity: Number(item.intensity ?? 100),
        geoAwarded: true,
        svgPt: [Number(pt[0].toFixed(1)), Number(pt[1].toFixed(1))],
      },
    };
  };

  const serviceA = [];
  const serviceB = [];
  (serviceClusters || []).forEach((cl, idx) => {
    const res = classifyItem(cl, idx, "srv");
    if (res.side === "A") serviceA.push(res.enriched);
    else serviceB.push(res.enriched);
  });

  const basinsA = [];
  const basinsB = [];
  (resourceBasins || []).forEach((b, idx) => {
    const res = classifyItem(b, idx, "bas");
    if (res.side === "A") basinsA.push(res.enriched);
    else basinsB.push(res.enriched);
  });

  return { serviceA, serviceB, basinsA, basinsB };
}

/**
 * Derives 4 natural-resource indices and 5 service/knowledge indices directly from the
 * configured clusters & resource basins present inside a custom split state.
 */
export function deriveEndowmentsFromClusters({
  serviceClusters = [],
  resourceBasins = [],
  parentGeo = {},
  parentSrv = {},
  areaShare = 0.5,
}) {
  const clampIdx = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

  const evalBasinDim = (typeKey, parentVal) => {
    const matched = (resourceBasins || []).filter((b) => b.type === typeKey);
    const baseVal = Number(parentVal || 0);
    if (matched.length === 0) {
      // Non-existent basins drop sharply unless arable baseline extends regionally
      return typeKey === "agri"
        ? clampIdx(baseVal * (0.35 + 0.35 * areaShare))
        : clampIdx(baseVal <= 15 ? 0 : baseVal * 0.16);
    }
    const avgIntensity =
      matched.reduce((s, b) => s + Math.max(10, Math.min(200, Number(b.intensity ?? 100))), 0) /
      matched.length;
    const countBoost = 1 + Math.min(0.18, (matched.length - 1) * 0.06);
    const anchor = Math.max(baseVal, 62);
    return clampIdx(anchor * (avgIntensity / 100) * countBoost);
  };

  const geoEndowments = {
    hydrocarbonIndex: evalBasinDim("oil_gas", parentGeo.hydrocarbonIndex),
    mineralIndex: evalBasinDim("mineral", parentGeo.mineralIndex),
    arableLandIndex: evalBasinDim("agri", parentGeo.arableLandIndex),
    logisticsWaterwayIndex: evalBasinDim("port", parentGeo.logisticsWaterwayIndex),
  };

  const totalSrvIntensity = (types) => {
    const matched = (serviceClusters || []).filter((c) => types.includes(c.type));
    if (matched.length === 0) return null;
    const avg =
      matched.reduce((s, c) => s + Math.max(10, Math.min(200, Number(c.intensity ?? 100))), 0) /
      matched.length;
    return { count: matched.length, avg };
  };

  const evalServiceDim = (types, parentVal, nonEmptyFloor = 64) => {
    const pVal = Number(parentVal || 52);
    const info = totalSrvIntensity(types);
    if (!info) {
      // Without dedicated metro clusters, sub-region reverts toward rural/baseline service capacity
      return clampIdx(Math.min(54, pVal * 0.62 + 12 * areaShare));
    }
    const countBoost = 1 + Math.min(0.15, (info.count - 1) * 0.05);
    const anchor = Math.max(pVal, nonEmptyFloor);
    return clampIdx(anchor * (info.avg / 100) * countBoost);
  };

  const allSrvCount = (serviceClusters || []).length;
  const allSrvAvgInt =
    allSrvCount > 0
      ? serviceClusters.reduce((s, c) => s + Number(c.intensity ?? 100), 0) / allSrvCount
      : 75;

  const srvEndowments = {
    humanCapitalIndex: evalServiceDim(["research", "tech"], parentSrv.humanCapitalIndex, 68),
    digitalConnectivityIndex: evalServiceDim(["tech", "research"], parentSrv.digitalConnectivityIndex, 66),
    financialDepthIndex: evalServiceDim(["finance"], parentSrv.financialDepthIndex, 62),
    consumerAmenityIndex: evalServiceDim(["hospitality", "finance"], parentSrv.consumerAmenityIndex, 62),
    urbanAgglomerationIndex: clampIdx(
      allSrvCount > 0
        ? Math.max(Number(parentSrv.urbanAgglomerationIndex || 55), 58) * (allSrvAvgInt / 100)
        : Number(parentSrv.urbanAgglomerationIndex || 50) * 0.58 + 10
    ),
  };

  // Weighted economic gravity from configured cluster intensities + territorial baseline
  const clusterScoreSum =
    (serviceClusters || []).reduce((s, c) => s + Math.max(15, Number(c.intensity ?? 100)), 0) +
    (resourceBasins || []).reduce((s, b) => s + Math.max(15, Number(b.intensity ?? 100)) * 0.85, 0);

  // Urban metro clusters nudge political lean mildly Democratic (+), extractive/agri nudge Republican (-)
  const blueWeight = (serviceClusters || [])
    .filter((c) => ["tech", "research", "finance"].includes(c.type))
    .reduce((s, c) => s + Number(c.intensity ?? 100) / 100, 0);
  const redWeight = (resourceBasins || [])
    .filter((b) => ["oil_gas", "mineral", "agri"].includes(b.type))
    .reduce((s, b) => s + Number(b.intensity ?? 100) / 100, 0);
  const leanDelta = Number(Math.max(-0.22, Math.min(0.22, (blueWeight - redWeight) * 0.045)).toFixed(3));

  return {
    geoEndowments,
    srvEndowments,
    clusterScoreSum: Number(clusterScoreSum.toFixed(1)),
    leanDelta,
  };
}

/**
 * Filters a root state's GeoJSON county features down to those belonging inside
 * a custom split state's SVG polygons, checking county centroids and ring vertices,
 * with a nearest-county fallback when a small split lies inside a single large county.
 */
export function filterCountiesForSplitPolygons(
  feats = [],
  svgPolygons = [],
  rootStateName = "",
  fips = ""
) {
  if (!Array.isArray(feats) || feats.length === 0) return [];
  if (!Array.isArray(svgPolygons) || svgPolygons.length === 0) return feats;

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

  const featureCenters = [];
  const inside = [];
  for (const feat of feats) {
    let sLon = 0;
    let sLat = 0;
    let cnt = 0;
    let vertexInside = false;
    iterateRings(feat.geometry, (ring) => {
      const step = Math.max(1, Math.floor(ring.length / 24));
      for (let i = 0; i < ring.length; i++) {
        const [rawLon, lat] = ring[i];
        const lon = normLon(rawLon);
        sLon += lon;
        sLat += lat;
        cnt++;
        if (!vertexInside && i % step === 0) {
          const pt = projectGeoPointForState(lon, lat, rootStateName);
          if (pointInRings(pt, svgPolygons)) {
            vertexInside = true;
          }
        }
      }
    });
    if (!cnt) continue;
    const centerSvg = projectGeoPointForState(sLon / cnt, sLat / cnt, rootStateName);
    featureCenters.push({ feat, centerSvg });
    if (pointInRings(centerSvg, svgPolygons) || vertexInside) {
      inside.push(feat);
    }
  }

  if (inside.length > 0) {
    return inside;
  }

  // Tiny split carved wholly inside a single county -> pick closest county centroid
  const targetCentroid = computePolygonsCentroid(svgPolygons);
  let bestFeat = null;
  let bestDist = Infinity;
  for (const item of featureCenters) {
    const d = Math.hypot(
      item.centerSvg[0] - targetCentroid[0],
      item.centerSvg[1] - targetCentroid[1]
    );
    if (d < bestDist) {
      bestDist = d;
      bestFeat = item.feat;
    }
  }
  return bestFeat ? [bestFeat] : feats;
}

/**
 * Evaluates a state or custom split state's 7 sector strength scores (0-100)
 * and identifies its dominant and secondary economic industries.
 */
export function computeStateIndustryProfile({
  geoEndowments = {},
  srvEndowments = {},
  serviceClusters = [],
  resourceBasins = [],
} = {}) {
  const clamp = (v) => Math.max(0, Math.min(100, Number(v.toFixed(1))));
  const geo = geoEndowments || {};
  const srv = srvEndowments || {};

  const sumClusterIntensity = (list, types) =>
    (list || [])
      .filter((item) => types.includes(item.type))
      .reduce((s, item) => s + Math.max(10, Math.min(200, Number(item.intensity ?? 100))) / 100, 0);

  const techBoost = sumClusterIntensity(serviceClusters, ["tech"]);
  const researchBoost = sumClusterIntensity(serviceClusters, ["research"]);
  const financeBoost = sumClusterIntensity(serviceClusters, ["finance"]);
  const hospBoost = sumClusterIntensity(serviceClusters, ["hospitality"]);
  const oilGasBoost = sumClusterIntensity(resourceBasins, ["oil_gas"]);
  const mineralBoost = sumClusterIntensity(resourceBasins, ["mineral"]);
  const agriBoost = sumClusterIntensity(resourceBasins, ["agri"]);
  const portBoost = sumClusterIntensity(resourceBasins, ["port"]);

  const digital = Number(srv.digitalConnectivityIndex ?? 52);
  const humanCap = Number(srv.humanCapitalIndex ?? 52);
  const financeIdx = Number(srv.financialDepthIndex ?? 48);
  const urban = Number(srv.urbanAgglomerationIndex ?? 52);
  const amenity = Number(srv.consumerAmenityIndex ?? 52);

  const hydro = Number(geo.hydrocarbonIndex ?? 20);
  const mineral = Number(geo.mineralIndex ?? 25);
  const arable = Number(geo.arableLandIndex ?? 35);
  const logistics = Number(geo.logisticsWaterwayIndex ?? 40);

  const sectorScores = {
    technology: clamp(0.68 * digital + 0.14 * urban + Math.min(30, techBoost * 18)),
    research_stem: clamp(0.68 * humanCap + 0.10 * digital + Math.min(28, researchBoost * 16)),
    finance: clamp(0.68 * financeIdx + 0.10 * urban + Math.min(28, financeBoost * 16)),
    energy_mining: clamp(0.48 * hydro + 0.42 * mineral + Math.min(34, (oilGasBoost + mineralBoost) * 16)),
    agriculture: clamp(0.78 * arable + Math.min(28, agriBoost * 16)),
    logistics_ports: clamp(0.74 * logistics + Math.min(28, portBoost * 16)),
    hospitality_services: clamp(0.72 * amenity + Math.min(28, hospBoost * 16)),
  };

  const rankedSectors = Object.entries(sectorScores)
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);

  const scoresArr = rankedSectors.map((r) => r.score);
  const meanScore = scoresArr.reduce((s, x) => s + x, 0) / Math.max(1, scoresArr.length);

  return {
    sectorScores,
    rankedSectors,
    dominantSector: rankedSectors[0]?.id || "technology",
    secondarySector: rankedSectors[1]?.id || rankedSectors[0]?.id || "finance",
    meanScore: Number(meanScore.toFixed(1)),
  };
}

/**
 * Auto-calculates a state's baseline partisan lean from its prominent economic industries
 * matched against each political party's configured `primarySector` platform.
 */
export function computeIndustryDrivenPartisanLean({
  geoEndowments = {},
  srvEndowments = {},
  serviceClusters = [],
  resourceBasins = [],
  parties = [],
} = {}) {
  const profile = computeStateIndustryProfile({
    geoEndowments,
    srvEndowments,
    serviceClusters,
    resourceBasins,
  });

  const activeParties =
    Array.isArray(parties) && parties.length > 0
      ? parties
      : [
          {
            name: "Democratic",
            currentSupport: 0.45,
            baseTaxLevel: 0.24,
            taxDistributionMode: 0.62,
            workerShareOfGdp: 0.55,
            primarySector: "technology",
          },
          {
            name: "Republican",
            currentSupport: 0.45,
            baseTaxLevel: 0.20,
            taxDistributionMode: 0.38,
            workerShareOfGdp: 0.48,
            primarySector: "energy_mining",
          },
        ];

  let supportWeightSum = 0;
  let baselineLRSum = 0;
  let affinityWeightSum = 0;
  let affinityLRSum = 0;
  const partySectorAffinities = {};

  for (const p of activeParties) {
    const mode = Number(p.taxDistributionMode ?? 0.52);
    const baseTax = Number(p.baseTaxLevel ?? 0.22);
    const workerShare = Number(p.workerShareOfGdp ?? 0.53);
    const leftRightScore = Math.max(
      -1.2,
      Math.min(
        1.2,
        (0.50 - mode) * 1.45 + (0.22 - baseTax) * 2.1 + (0.52 - workerShare) * 1.6
      )
    );
    const support = Math.max(0.05, Number(p.currentSupport ?? 0.08));
    const sectorId = p.primarySector && profile.sectorScores[p.primarySector] !== undefined
      ? p.primarySector
      : "technology";
    const score = profile.sectorScores[sectorId] ?? 45;
    const isDominant = profile.dominantSector === sectorId;
    const isSecondary = profile.secondarySector === sectorId;
    const relDelta = (score - profile.meanScore) / 100;
    const bonus = Number(
      (relDelta * 0.90 + (isDominant ? 0.30 : isSecondary ? 0.12 : 0)).toFixed(4)
    );
    const affinityWeight =
      support *
      Math.max(0.08, score / 100 + (isDominant ? 0.38 : isSecondary ? 0.14 : 0));

    supportWeightSum += support;
    baselineLRSum += support * leftRightScore;
    affinityWeightSum += affinityWeight;
    affinityLRSum += affinityWeight * leftRightScore;

    partySectorAffinities[p.name] = {
      primarySector: sectorId,
      sectorScore: score,
      isDominant,
      isSecondary,
      bonus,
    };
  }

  const baselineLR = supportWeightSum > 0 ? baselineLRSum / supportWeightSum : 0;
  const weightedLR = affinityWeightSum > 0 ? affinityLRSum / affinityWeightSum : baselineLR;
  const rawAutoLean = -(weightedLR - baselineLR) * 1.45;
  const autoLean = Number(Math.max(-0.5, Math.min(0.5, rawAutoLean)).toFixed(3));

  return {
    profile,
    dominantSector: profile.dominantSector,
    secondarySector: profile.secondarySector,
    sectorScores: profile.sectorScores,
    autoLean,
    partySectorAffinities,
  };
}
