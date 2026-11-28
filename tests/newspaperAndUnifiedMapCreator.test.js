import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import { buildSimplifiedSeed } from "../server/simplifiedSeedConfig.js";
import {
  evaluateSimulation,
  advanceSimulationTime,
  updateNewspaperInState,
  upsertCustomMapInState,
  deleteCustomMapInState,
} from "../server/engine.js";
import {
  PRELOADED_MAPS_CATALOG,
  buildStateMetricsLookup,
  evaluateStateMapLayer,
} from "../src/data/preloadedMapsCatalog.js";
import { handleWorkerRequest } from "../worker.js";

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

describe("Newspaper Front-Page Gazette & Unified Vector Map Creator", () => {
  it("retires legacy CountryAdm1Map.jsx completely from the codebase", () => {
    assert.equal(
      fs.existsSync("src/components/CountryAdm1Map.jsx"),
      false,
      "Buggy CountryAdm1Map.jsx must be deleted once replaced by UnifiedUsAtlas.jsx"
    );
  });

  it("generates newspaperDispatch with dates, 5 government figures, approval polls, and dynamic Good Governance side-headlines", () => {
    const state = buildSimplifiedSeed();
    evaluateSimulation(state);

    assert.ok(state.newspaper, "state.newspaper must be initialized");
    assert.ok(state.newspaperDispatch, "state.newspaperDispatch must be generated");

    const d = state.newspaperDispatch;
    assert.equal(d.masthead.crisisDate, "2025-01-01");
    assert.equal(d.masthead.quarterNumber, 1);
    assert.ok(d.masthead.nextMidtermDate, "Must expose next midterm date");
    assert.ok(d.masthead.nextElectionDate, "Must expose next presidential date");

    assert.equal(d.governmentFigures.length, 5, "Must surface 5 prominent government figure cards");
    assert.equal(d.approvalSummary.approvePct + d.approvalSummary.disapprovePct, 100);
    assert.equal(d.sideHeadlines.length, 4, "Must always populate 4 front-page side headlines");
    assert.ok(
      d.sideHeadlines.every((s) => s.headline && s.description && s.valueFormatted),
      "Each side headline must embed governance figure description and formatted telemetry"
    );

    // 1. Trigger Dramatic Surge via Landmark Policies + Advance 1 Quarter
    const usa = state.nations[0];
    usa.enactedPolicies.education = { enacted: true, funding: "landmark" };
    usa.enactedPolicies.infrastructure = { enacted: true, funding: "landmark" };
    usa.enactedPolicies.innovation = { enacted: true, funding: "landmark" };
    advanceSimulationTime(state, 90);

    const afterSurge = state.newspaperDispatch.sideHeadlines;
    assert.ok(
      afterSurge.some((item) => item.severity === "surge"),
      "Landmark policy investment must trigger a dramatic Good Governance surge side-headline"
    );

    // 2. Trigger High-Governance Malus (>94% literacy -> graduate underemployment)
    usa.literacyRate = 0.98;
    evaluateSimulation(state);
    const litEntry = state.newspaperDispatch.governanceBoard.find((g) => g.key === "literacy");
    assert.equal(litEntry.malusActive, true, "Literacy >= 98% must trigger high-governance malus");

    // 3. Trigger Crisis Drop & Patronage Corruption Side-Headlines
    usa.literacyRate = 0.89;
    usa.enactedPolicies.education = { enacted: false, funding: "underfunded" };
    usa.enactedPolicies.publicSafety = { enacted: false, funding: "underfunded" };
    usa.socialPolicies.businessLicensing = "low";
    usa.socialPolicies.corruptionOversight = "low";
    evaluateSimulation(state);

    const crisisBoard = state.newspaperDispatch.sideHeadlines;
    assert.ok(
      crisisBoard.some((item) => item.severity === "crisis"),
      "Repealed acts & patronage corruption must surface CRISIS DROP / CRISIS ALERT headlines"
    );
    const corrCard = crisisBoard.find((item) => item.key === "corruption");
    assert.ok(corrCard && corrCard.severity === "crisis", "Patronage graft must appear in side headlines");
  });

  it("supports admin newspaper headline, byline, and government figure overrides with auto-wire revert", () => {
    const state = buildSimplifiedSeed();
    evaluateSimulation(state);

    updateNewspaperInState(
      state,
      {
        mastheadTitle: "The Sovereign Daily Dispatch",
        mode: "custom",
        leadHeadline: "Congress Approves Historic AI Infrastructure Compact",
        leadSubhead: "Bipartisan coalition clears $400B grid upgrade.",
        governmentFigures: {
          presidentName: "President Elena Vance",
          fedChairName: "Chair Marcus Sterling",
        },
      },
      "@vikidaman"
    );

    assert.equal(state.newspaperDispatch.masthead.mastheadTitle, "The Sovereign Daily Dispatch");
    assert.equal(state.newspaperDispatch.leadStory.isCustom, true);
    assert.equal(
      state.newspaperDispatch.leadStory.headline,
      "Congress Approves Historic AI Infrastructure Compact"
    );
    assert.equal(state.newspaperDispatch.governmentFigures[0].name, "President Elena Vance");
    assert.equal(state.newspaperDispatch.governmentFigures[3].name, "Chair Marcus Sterling");

    updateNewspaperInState(state, { action: "reset_to_auto" }, "@vikidaman");
    assert.equal(state.newspaperDispatch.leadStory.isCustom, false);
    assert.equal(
      state.newspaperDispatch.leadStory.headline,
      state.newspaperDispatch.leadStory.autoHeadline
    );
  });

  it("evaluates all 6 pre-loaded vector maps (50 states + DC) and supports custom weighted & painted maps", () => {
    assert.equal(PRELOADED_MAPS_CATALOG.length, 6);
    const state = buildSimplifiedSeed();
    evaluateSimulation(state);

    const lookup = buildStateMetricsLookup(state);
    assert.equal(lookup.size, 51, "Must cover all 50 constituent states + District of Columbia");

    for (const preloaded of PRELOADED_MAPS_CATALOG) {
      const res = evaluateStateMapLayer(preloaded, lookup);
      assert.equal(
        Object.keys(res.byState).length,
        51,
        `${preloaded.id} must evaluate all 51 jurisdictions`
      );
      assert.ok(res.byState["District of Columbia"]?.fill, `${preloaded.id} must color DC`);
      assert.ok(res.byState["California"]?.fill, `${preloaded.id} must color California`);
      assert.ok(res.legendItems.length >= 1, `${preloaded.id} must generate legend items`);
    }

    const created = upsertCustomMapInState(
      state,
      {
        title: "Strategic Energy & STEM Axis",
        dataMode: "weighted_formula",
        formulaWeights: { hydrocarbonIndex: 50, humanCapitalIndex: 50 },
        colorPalette: "cyan_violet",
        manualStateValues: {
          Texas: { value: 98, label: "Anchor Producer", overrideColor: "#f59e0b" },
        },
        published: true,
      },
      null,
      "@press_editor"
    );
    assert.equal(state.customMaps.length, 1);

    const evaluatedCustom = evaluateStateMapLayer(created, lookup);
    assert.equal(evaluatedCustom.byState["Texas"].fill, "#f59e0b");
    assert.equal(evaluatedCustom.byState["Texas"].formattedValue, "98 pts");
    assert.ok(evaluatedCustom.byState["California"].numericValue > 0);

    deleteCustomMapInState(state, created.id);
    assert.equal(state.customMaps.length, 0);
  });

  it("enforces edit_headlines & manage_maps RBAC permissions on Worker endpoints and exposes updates to Public View", async () => {
    const botToken = "888777666:AAFakeWorkerBotTokenTest";
    const sentMessages = [];
    const mockFetch = async (url, init) => {
      const u = String(url);
      if (u.endsWith("/getMe")) {
        return new Response(
          JSON.stringify({ ok: true, result: { id: 888777666, username: "test2fa_bot", first_name: "Test 2FA" } }),
          { status: 200 }
        );
      }
      if (u.includes("/getChat?")) {
        return new Response(
          JSON.stringify({ ok: true, result: { id: 1001, username: "vikidaman", first_name: "Vikidaman" } }),
          { status: 200 }
        );
      }
      if (u.endsWith("/sendMessage")) {
        const body = JSON.parse(init.body);
        sentMessages.push(body);
        return new Response(JSON.stringify({ ok: true, result: { message_id: sentMessages.length } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: false }), { status: 404 });
    };

    const extractLastOtp = (chatId) => {
      const msg = [...sentMessages].reverse().find((m) => String(m.chat_id) === String(chatId));
      const match = msg?.text?.match(/`(\d{6})`/);
      return match ? match[1] : null;
    };

    const callWorker = (path, method = "GET", body = null, token = null) =>
      handleWorkerRequest(
        new Request(`https://imperium-test.pages.dev${path}`, {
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

    // Bootstrap Owner via 2FA challenge + verify
    const bootReq = await callWorker("/api/auth/bootstrap-request", "POST", {
      botToken,
      chatId: "1001",
      username: "vikidaman",
      displayName: "Owner",
    });
    assert.equal(bootReq.status, 200);
    const bootChal = await bootReq.json();
    const ownerOtp = extractLastOtp("1001");
    assert.ok(ownerOtp);

    const bootVer = await callWorker("/api/auth/bootstrap-verify", "POST", {
      challengeId: bootChal.challengeId,
      otpCode: ownerOtp,
    });
    assert.equal(bootVer.status, 200);
    const ownerToken = (await bootVer.json()).sessionToken;

    // Add Cabinet Minister (no headlines, no maps) & Press/Map Editor (headlines + maps)
    const addCabinet = await callWorker(
      "/api/auth/users",
      "POST",
      { telegramId: "2002", username: "cabinet_user", role: "cabinet_minister" },
      ownerToken
    );
    assert.equal(addCabinet.status, 200);

    const addPress = await callWorker(
      "/api/auth/users",
      "POST",
      { telegramId: "3003", username: "press_user", role: "press_cartographer" },
      ownerToken
    );
    assert.equal(addPress.status, 200);

    const signInViaWidget2Fa = async (id, username) => {
      const nowSec = Math.floor(Date.now() / 1000);
      const wRes = await callWorker(
        "/api/auth/telegram-widget",
        "POST",
        signTelegramWidget({ id, username, auth_date: nowSec }, botToken)
      );
      assert.equal(wRes.status, 200);
      const chal = await wRes.json();
      const otp = extractLastOtp(String(id));
      assert.ok(otp);
      const vRes = await callWorker("/api/auth/verify-2fa", "POST", {
        challengeId: chal.challengeId,
        otpCode: otp,
      });
      assert.equal(vRes.status, 200);
      return (await vRes.json()).sessionToken;
    };

    const cabToken = await signInViaWidget2Fa(2002, "cabinet_user");
    const pressToken = await signInViaWidget2Fa(3003, "press_user");

    // Unauthenticated spectator blocked from mutating newspaper or maps
    assert.equal(
      (
        await callWorker("/api/sessions/interstellar-default/newspaper", "PATCH", {
          mode: "custom",
          leadHeadline: "Unauthorized",
        })
      ).status,
      401
    );
    assert.equal(
      (
        await callWorker("/api/sessions/interstellar-default/maps", "POST", {
          title: "Unauthorized Map",
        })
      ).status,
      401
    );

    // Cabinet Minister lacks edit_headlines & manage_maps -> 403
    assert.equal(
      (
        await callWorker(
          "/api/sessions/interstellar-default/newspaper",
          "PATCH",
          { mode: "custom", leadHeadline: "Forbidden" },
          cabToken
        )
      ).status,
      403
    );
    assert.equal(
      (
        await callWorker(
          "/api/sessions/interstellar-default/maps",
          "POST",
          { title: "Forbidden Map" },
          cabToken
        )
      ).status,
      403
    );

    // Press & Map Editor succeeds on both endpoints -> 200
    const newsRes = await callWorker(
      "/api/sessions/interstellar-default/newspaper",
      "PATCH",
      { mode: "custom", leadHeadline: "Senate Debates Energy Atlas Accord" },
      pressToken
    );
    assert.equal(newsRes.status, 200);

    const mapRes = await callWorker(
      "/api/sessions/interstellar-default/maps",
      "POST",
      { title: "Midwest Heartland Corridor", dataMode: "metric", metricKey: "arableLandIndex", published: true },
      pressToken
    );
    assert.equal(mapRes.status, 200);

    // Public unauthenticated view immediately observes the custom headline and published custom map
    const publicSession = await callWorker("/api/sessions/interstellar-default", "GET");
    assert.equal(publicSession.status, 200);
    const publicJson = await publicSession.json();
    assert.equal(
      publicJson.session.state.newspaperDispatch.leadStory.headline,
      "Senate Debates Energy Atlas Accord"
    );
    assert.equal(publicJson.session.state.customMaps[0].title, "Midwest Heartland Corridor");
  });
});
