import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import * as topojson from "topojson-client";
import { buildSimplifiedSeed } from "../server/simplifiedSeedConfig.js";
import {
  evaluateSimulation,
  splitStateInSimulation,
  updateCustomStateClustersInSimulation,
  restoreRootStateInSimulation,
  upsertPoliticalPartyInState,
} from "../server/engine.js";
import { PRIMARY_SECTOR_CATALOG } from "../server/simplifiedSeedConfig.js";
import { getUsStateEndowment } from "../src/data/usGeographicEndowments.js";
import { getUsStateServicesEndowment } from "../src/data/usServicesEndowments.js";
import {
  buildStateMetricsLookup,
  getEffectiveMapMarkers,
} from "../src/data/preloadedMapsCatalog.js";
import {
  projectGeoPointForState,
  invertGeoPointForState,
  ringSignedArea,
  ensurePositiveArea,
  splitPolygonsByPolyline,
  assignClustersByGeography,
  getPolygonsBoundingBox,
  filterCountiesForSplitPolygons,
  computeIndustryDrivenPartisanLean,
  deriveEndowmentsFromClusters,
} from "../src/utils/statePolygonSplitter.js";
import { handleWorkerRequest } from "../worker.js";

function loadRealStatePolygons(stateName) {
  const usAtlas = JSON.parse(
    fs.readFileSync("node_modules/us-atlas/states-10m.json", "utf-8")
  );
  const geo = topojson.feature(usAtlas, usAtlas.objects.states);
  const feat = geo.features.find((f) => f.properties?.name === stateName);
  assert.ok(feat, `Must find ${stateName} in us-atlas`);
  const rings =
    feat.geometry.type === "Polygon"
      ? [feat.geometry.coordinates[0]]
      : feat.geometry.coordinates.map((p) => p[0]);
  return rings
    .map((r) =>
      ensurePositiveArea(
        r.map(([lon, lat]) => projectGeoPointForState(lon, lat, stateName))
      )
    )
    .filter((r) => r.length >= 3);
}

function signTelegramWidget(payload, botToken) {
  const pairs = [];
  for (const key of Object.keys(payload).sort()) {
    if (key === "hash") continue;
    const val = payload[key];
    if (val === undefined || val === null || val === "") continue;
    pairs.push(`${key}=${val}`);
  }
  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const hash = crypto.createHmac("sha256", secretKey).update(pairs.join("\n")).digest("hex");
  return { ...payload, hash };
}

describe("Map Creator Tutorial & Border-Drawing State Splitter", () => {
  it("inverts Albers, Alaska, and Hawaii projections accurately back to geographic coordinates", () => {
    const samples = [
      { state: "California", coords: [-122.419, 37.774] },
      { state: "Texas", coords: [-95.369, 29.76] },
      { state: "New York", coords: [-74.006, 40.7128] },
      { state: "Alaska", coords: [-149.9, 61.21] },
      { state: "Hawaii", coords: [-157.85, 21.3] },
    ];
    for (const s of samples) {
      const [px, py] = projectGeoPointForState(s.coords[0], s.coords[1], s.state);
      const [invLon, invLat] = invertGeoPointForState(px, py, s.state);
      assert.ok(
        Math.abs(invLon - s.coords[0]) < 0.02 && Math.abs(invLat - s.coords[1]) < 0.02,
        `${s.state} inverse round-trip failed: got [${invLon}, ${invLat}] vs [${s.coords}]`
      );
    }
  });

  it("splits convex, concave U-shaped, and multi-vertex jagged polygons while conserving total area", () => {
    // 1. Convex square 100x100 split by 3-vertex jagged cut
    const square = [
      [
        [100, 100],
        [200, 100],
        [200, 200],
        [100, 200],
      ],
    ];
    const sqRes = splitPolygonsByPolyline(square, [
      [140, 110],
      [160, 150],
      [140, 190],
    ]);
    assert.equal(sqRes.ok, true);
    assert.ok(Math.abs(sqRes.areaA + sqRes.areaB - 10000) < 20, "Square area must be conserved");

    // 2. Concave U-shaped polygon split horizontally across BOTH upper prongs
    const uShape = [
      [
        [0, 0],
        [30, 0],
        [30, 60],
        [70, 60],
        [70, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ],
    ];
    const uArea = Math.abs(ringSignedArea(uShape[0]));
    const uRes = splitPolygonsByPolyline(uShape, [
      [-10, 30],
      [110, 30],
    ]);
    assert.equal(uRes.ok, true, "Concave U-shape split must succeed");
    assert.equal(
      uRes.polygonsA.length + uRes.polygonsB.length,
      3,
      "Cutting across both prongs must produce 2 prong caps + 1 lower U-bridge (3 faces)"
    );
    assert.ok(
      Math.abs(uRes.areaA + uRes.areaB - uArea) < 25,
      "Concave U-shape area must be conserved"
    );

    // 3. Invalid exterior stroke that misses state entirely
    const missRes = splitPolygonsByPolyline(square, [
      [500, 500],
      [600, 500],
    ]);
    assert.equal(missRes.ok, false, "Stroke missing polygon must fail cleanly");
  });

  it("splits real California border geometry and geographically awards Bay Area vs SoCal clusters", () => {
    const caPolys = loadRealStatePolygons("California");
    const box = getPolygonsBoundingBox(caPolys);
    const midY = (box.minY + box.maxY) / 2;

    const caSplit = splitPolygonsByPolyline(caPolys, [
      [box.minX - 25, midY],
      [box.maxX + 25, midY],
    ]);
    assert.equal(caSplit.ok, true, "Real California polygon must split cleanly");
    assert.ok(caSplit.areaShareA > 0.25 && caSplit.areaShareB > 0.25);

    const northPoly = caSplit.centroidA[1] < caSplit.centroidB[1] ? caSplit.polygonsA : caSplit.polygonsB;
    const southPoly = caSplit.centroidA[1] < caSplit.centroidB[1] ? caSplit.polygonsB : caSplit.polygonsA;

    const caSrv = getUsStateServicesEndowment("California");
    const caGeo = getUsStateEndowment("California");
    const assigned = assignClustersByGeography({
      serviceClusters: caSrv.primaryClusters,
      resourceBasins: caGeo.primaryBasins,
      polygonsA: northPoly,
      polygonsB: southPoly,
      rootStateName: "California",
    });

    assert.ok(
      assigned.serviceA.some((c) => c.name.includes("Silicon Valley") || c.name.includes("San Francisco")),
      "Silicon Valley / SF cluster must be awarded automatically to North California"
    );
    assert.ok(
      assigned.serviceB.some((c) => c.name.includes("Los Angeles") || c.name.includes("San Diego")),
      "Los Angeles / San Diego cluster must be awarded automatically to South California"
    );

    // Full Simulation State Split + Separate Cluster Configuration + Recursive Split + Restore
    const state = buildSimplifiedSeed();
    evaluateSimulation(state);

    const northName = "North California";
    const southName = "South California";
    splitStateInSimulation(
      state,
      {
        parentStateName: "California",
        childA: {
          name: northName,
          code: "NCA",
          capital: "San Francisco",
          svgPolygons: northPoly,
          areaShare: caSplit.centroidA[1] < caSplit.centroidB[1] ? caSplit.areaShareA : caSplit.areaShareB,
          serviceClusters: assigned.serviceA,
          resourceBasins: assigned.basinsA,
        },
        childB: {
          name: southName,
          code: "SCA",
          capital: "Los Angeles",
          svgPolygons: southPoly,
          areaShare: caSplit.centroidA[1] < caSplit.centroidB[1] ? caSplit.areaShareB : caSplit.areaShareA,
          serviceClusters: assigned.serviceB,
          resourceBasins: assigned.basinsB,
        },
      },
      "@vikidaman"
    );

    assert.equal(state.customStates.length, 2);
    const lookupAfterSplit = buildStateMetricsLookup(state);
    assert.equal(lookupAfterSplit.size, 52, "Replacing CA with North + South CA yields 52 jurisdictions");
    assert.equal(lookupAfterSplit.has("California"), false);
    assert.equal(lookupAfterSplit.has(northName), true);
    assert.equal(lookupAfterSplit.has(southName), true);
    assert.equal(state.electionForecast.totalElectoralVotes, 540, "Creating a new state adds 2 Senate EVs -> 540 total");

    const markersAfterSplit = getEffectiveMapMarkers(state);
    assert.ok(
      markersAfterSplit.serviceClusters.some((m) => m.state === northName) &&
        markersAfterSplit.serviceClusters.some((m) => m.state === southName)
    );

    // Configure North California's clusters independently (boost intensity + add new Hub)
    const ncaBefore = lookupAfterSplit.get(northName);
    const prevDigital = ncaBefore.digitalConnectivityIndex;
    const ncaCustom = state.customStates.find((cs) => cs.name === northName);
    updateCustomStateClustersInSimulation(
      state,
      ncaCustom.id,
      {
        serviceClusters: [
          ...ncaCustom.serviceClusters.map((c) => ({ ...c, intensity: 165 })),
          { name: "Sacramento AI Lab", type: "research", coords: [-121.49, 38.58], intensity: 150 },
        ],
      },
      "@vikidaman"
    );
    const lookupAfterBoost = buildStateMetricsLookup(state);
    assert.ok(
      lookupAfterBoost.get(northName).digitalConnectivityIndex >= prevDigital,
      "Boosting custom cluster intensity must raise state services score"
    );

    // Recursively split North California into 2 further states
    const ncaBox = getPolygonsBoundingBox(northPoly);
    const subCutX = (ncaBox.minX + ncaBox.maxX) / 2;
    const subSplit = splitPolygonsByPolyline(northPoly, [
      [subCutX, ncaBox.minY - 20],
      [subCutX, ncaBox.maxY + 20],
    ]);
    assert.equal(subSplit.ok, true);
    splitStateInSimulation(
      state,
      {
        parentStateName: northName,
        childA: { name: "Bay Coast", code: "BAY", svgPolygons: subSplit.polygonsA, serviceClusters: ncaCustom.serviceClusters, resourceBasins: [] },
        childB: { name: "Sierra Inland", code: "SIR", svgPolygons: subSplit.polygonsB, serviceClusters: [], resourceBasins: ncaCustom.resourceBasins },
      },
      "@vikidaman"
    );
    assert.equal(state.customStates.length, 3, "Leaf list must replace North CA with Bay Coast + Sierra Inland + South CA");

    // Restore original California cleanly
    restoreRootStateInSimulation(state, "California");
    assert.equal(state.customStates.length, 0);
    assert.equal(state.electionForecast.totalElectoralVotes, 538);
    assert.equal(buildStateMetricsLookup(state).size, 51);
  });

  it("enforces manage_maps RBAC on Worker /custom-states endpoints", async () => {
    const botToken = "777666555:AAFakeCustomStateBotToken";
    const sentMessages = [];
    const mockFetch = async (url, init) => {
      const u = String(url);
      if (u.endsWith("/getMe")) {
        return new Response(
          JSON.stringify({ ok: true, result: { id: 777666555, username: "cs2fa_bot", first_name: "CS 2FA" } }),
          { status: 200 }
        );
      }
      if (u.endsWith("/sendMessage")) {
        sentMessages.push(JSON.parse(init.body));
        return new Response(JSON.stringify({ ok: true, result: { message_id: sentMessages.length } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: false }), { status: 404 });
    };

    const extractOtp = (chatId) => {
      const m = [...sentMessages].reverse().find((x) => String(x.chat_id) === String(chatId));
      return m?.text?.match(/`(\d{6})`/)?.[1] || null;
    };

    const callWorker = (path, method = "GET", body = null, token = null) =>
      handleWorkerRequest(
        new Request(`https://imperium-split.pages.dev${path}`, {
          method,
          headers: {
            "Content-Type": "application/json",
            ...(token ? { "X-Director-Key": token } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
        }),
        {},
        mockFetch
      );

    // Bootstrap owner + create Cabinet & Cartographer users
    const br = await callWorker("/api/auth/bootstrap-request", "POST", {
      botToken,
      chatId: "1001",
      username: "vikidaman",
      displayName: "Owner",
    });
    const bChal = await br.json();
    const bv = await callWorker("/api/auth/bootstrap-verify", "POST", {
      challengeId: bChal.challengeId,
      otpCode: extractOtp("1001"),
    });
    const ownerToken = (await bv.json()).sessionToken;

    await callWorker(
      "/api/auth/users",
      "POST",
      { telegramId: "2002", username: "cab_only", role: "cabinet_minister" },
      ownerToken
    );
    await callWorker(
      "/api/auth/users",
      "POST",
      { telegramId: "3003", username: "map_maker", role: "press_cartographer" },
      ownerToken
    );

    const loginWidget = async (id, username) => {
      const wr = await callWorker(
        "/api/auth/telegram-widget",
        "POST",
        signTelegramWidget({ id, username, auth_date: Math.floor(Date.now() / 1000) }, botToken)
      );
      const wc = await wr.json();
      const vr = await callWorker("/api/auth/verify-2fa", "POST", {
        challengeId: wc.challengeId,
        otpCode: extractOtp(String(id)),
      });
      return (await vr.json()).sessionToken;
    };

    const cabToken = await loginWidget(2002, "cab_only");
    const mapToken = await loginWidget(3003, "map_maker");

    const splitBody = {
      parentStateName: "Wyoming",
      childA: {
        name: "North Wyoming",
        code: "NWY",
        svgPolygons: [[[10, 10], [40, 10], [40, 25], [10, 25]]],
        serviceClusters: [],
        resourceBasins: [],
      },
      childB: {
        name: "South Wyoming",
        code: "SWY",
        svgPolygons: [[[10, 25], [40, 25], [40, 40], [10, 40]]],
        serviceClusters: [],
        resourceBasins: [],
      },
    };

    assert.equal(
      (await callWorker("/api/sessions/interstellar-default/custom-states/split", "POST", splitBody)).status,
      401
    );
    assert.equal(
      (await callWorker("/api/sessions/interstellar-default/custom-states/split", "POST", splitBody, cabToken)).status,
      403
    );

    const okSplit = await callWorker(
      "/api/sessions/interstellar-default/custom-states/split",
      "POST",
      splitBody,
      mapToken
    );
    assert.equal(okSplit.status, 200);
    const okJson = await okSplit.json();
    assert.equal(okJson.customStates.length, 2);

    const pubGet = await callWorker("/api/sessions/interstellar-default", "GET");
    assert.equal(pubGet.status, 200);
    const pubJson = await pubGet.json();
    assert.equal(pubJson.session.state.customStates.length, 2);
  });

  it("filters county geometries cleanly for split states including tiny single-county fallback", () => {
    const caPolys = loadRealStatePolygons("California");
    const box = getPolygonsBoundingBox(caPolys);
    const midY = (box.minY + box.maxY) / 2;
    const caSplit = splitPolygonsByPolyline(caPolys, [
      [box.minX - 25, midY],
      [box.maxX + 25, midY],
    ]);
    assert.equal(caSplit.ok, true);

    const countiesAtlas = JSON.parse(
      fs.readFileSync("node_modules/us-atlas/counties-10m.json", "utf-8")
    );
    const caCounties = topojson
      .feature(countiesAtlas, countiesAtlas.objects.counties)
      .features.filter((f) => String(f.id || "").padStart(5, "0").startsWith("06"));
    assert.equal(caCounties.length, 58);

    const northCounties = filterCountiesForSplitPolygons(
      caCounties,
      caSplit.polygonsA,
      "California",
      "06"
    );
    const southCounties = filterCountiesForSplitPolygons(
      caCounties,
      caSplit.polygonsB,
      "California",
      "06"
    );
    assert.ok(northCounties.length > 5 && northCounties.length < 58);
    assert.ok(southCounties.length > 5 && southCounties.length < 58);

    // Tiny micro-split inside Bay Area -> must fall back to nearest county (>= 1), not all 58 counties
    const sfPt = projectGeoPointForState(-122.419, 37.774, "California");
    const tinySquare = [
      [
        [sfPt[0] - 0.1, sfPt[1] - 0.1],
        [sfPt[0] + 0.1, sfPt[1] - 0.1],
        [sfPt[0] + 0.1, sfPt[1] + 0.1],
        [sfPt[0] - 0.1, sfPt[1] + 0.1],
      ],
    ];
    const tinyCounties = filterCountiesForSplitPolygons(caCounties, tinySquare, "California", "06");
    assert.ok(tinyCounties.length >= 1 && tinyCounties.length <= 4);
  });

  it("auto-calculates state baseline partisan lean from dominant industry and party primarySector platform while preserving fatigue shifts", () => {
    const state = buildSimplifiedSeed();
    evaluateSimulation(state);

    const caPolys = loadRealStatePolygons("California");
    const box = getPolygonsBoundingBox(caPolys);
    const midY = (box.minY + box.maxY) / 2;
    const caSplit = splitPolygonsByPolyline(caPolys, [
      [box.minX - 25, midY],
      [box.maxX + 25, midY],
    ]);
    assert.equal(caSplit.ok, true);

    const assigned = assignClustersByGeography({
      serviceClusters: getUsStateServicesEndowment("California").primaryClusters,
      resourceBasins: getUsStateEndowment("California").primaryBasins,
      polygonsA: caSplit.polygonsA,
      polygonsB: caSplit.polygonsB,
      rootStateName: "California",
    });

    // Tech-heavy Bay Area partition vs oil/ag heavy comparison
    const bayServices = assigned.serviceA.some((c) => c.type === "tech")
      ? assigned.serviceA
      : assigned.serviceB;
    const bayDerived = deriveEndowmentsFromClusters({
      serviceClusters: bayServices,
      resourceBasins: [],
      parentGeo: getUsStateEndowment("California"),
      parentSrv: getUsStateServicesEndowment("California"),
      areaShare: 0.45,
    });
    const bayIndustry = computeIndustryDrivenPartisanLean({
      geoEndowments: bayDerived.geoEndowments,
      srvEndowments: bayDerived.srvEndowments,
      serviceClusters: bayServices,
      resourceBasins: [],
      parties: state.politicalParties,
    });
    assert.equal(bayIndustry.dominantSector, "technology");
    assert.ok(
      bayIndustry.autoLean > 0.08,
      `Expected Democratic industry lean for tech hub, got ${bayIndustry.autoLean}`
    );

    const wyIndustry = computeIndustryDrivenPartisanLean({
      geoEndowments: getUsStateEndowment("Wyoming"),
      srvEndowments: getUsStateServicesEndowment("Wyoming"),
      serviceClusters: getUsStateServicesEndowment("Wyoming").primaryClusters,
      resourceBasins: getUsStateEndowment("Wyoming").primaryBasins,
      parties: state.politicalParties,
    });
    assert.equal(wyIndustry.dominantSector, "energy_mining");
    assert.ok(
      wyIndustry.autoLean < -0.08,
      `Expected Republican industry lean for energy/mining state, got ${wyIndustry.autoLean}`
    );

    // Split California and verify auto-calculated lean persists & reacts to cluster updates
    const res = splitStateInSimulation(
      state,
      {
        parentStateName: "California",
        childA: {
          name: "Tech California",
          code: "TCA",
          svgPolygons: caSplit.polygonsA,
          leanMode: "auto",
          serviceClusters: bayServices,
          resourceBasins: [],
        },
        childB: {
          name: "Valley Resource",
          code: "VRC",
          svgPolygons: caSplit.polygonsB,
          leanMode: "auto",
          serviceClusters: [],
          resourceBasins: [
            { id: "test_oil", name: "Permian West Basin", type: "oil_gas", intensity: 175, coords: [-119.5, 35.4] },
            { id: "test_min", name: "Mojave Lithium", type: "mineral", intensity: 165, coords: [-115.5, 34.8] },
          ],
        },
      },
      "@vikidaman"
    );
    const [techState, oilState] = res.created;
    assert.equal(techState.dominantSector, "technology");
    assert.ok(techState.lean > 0.08);
    assert.equal(oilState.dominantSector, "energy_mining");
    assert.ok(oilState.lean < -0.05);

    // Swap Democratic -> energy_mining & Republican -> technology via Party Studio upsert
    assert.ok(PRIMARY_SECTOR_CATALOG.technology && PRIMARY_SECTOR_CATALOG.energy_mining);
    upsertPoliticalPartyInState(state, { name: "Democratic", primarySector: "energy_mining" }, "Democratic");
    upsertPoliticalPartyInState(state, { name: "Republican", primarySector: "technology" }, "Republican");
    const techResAfterSwap = state.electionForecast.stateResults.find((s) => s.stateName === "Tech California");
    const oilResAfterSwap = state.electionForecast.stateResults.find((s) => s.stateName === "Valley Resource");
    assert.ok(techResAfterSwap.industryAutoLean < 0, "Tech California autoLean must flip Republican when GOP champions Technology");
    assert.ok(oilResAfterSwap.industryAutoLean > 0, "Valley Resource autoLean must flip Democratic when Dems champion Mining & Energy");

    // Verify reconfiguring a split state's clusters recalculates auto lean automatically
    const updatedOil = updateCustomStateClustersInSimulation(state, oilState.id, {
      leanMode: "auto",
      serviceClusters: [
        { id: "new_tech_1", name: "Bakersfield Cloud", type: "tech", intensity: 190, coords: [-119.0, 35.3] },
      ],
      resourceBasins: [],
    });
    assert.equal(updatedOil.dominantSector, "technology");

    // Dynamic post-configuration economic performance & Government Fatigue still shift incumbent share
    const lowFatiguePct = state.electionForecast.nationalPolls.find((p) => p.name === state.nations[0].rulingParty).pollPct;
    state.nations[0].governmentFatigue = 80;
    evaluateSimulation(state);
    const highFatiguePct = state.electionForecast.nationalPolls.find((p) => p.name === state.nations[0].rulingParty).pollPct;
    assert.ok(highFatiguePct < lowFatiguePct, "Government fatigue must still erode incumbent share regardless of industry baselines");
  });
});
