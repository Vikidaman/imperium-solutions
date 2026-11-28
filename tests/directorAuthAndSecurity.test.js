import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { verifyTelegramWidgetSignature } from "../server/telegramAuthEngine.js";
import { userHasPermission, ALL_PERMISSION_KEYS } from "../src/data/authRolesConfig.js";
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

describe("Approved Telegram 2FA Authentication and RBAC Permissions", () => {
  it("validates Telegram Login Widget HMAC-SHA256 signatures and rejects tampering or stale timestamps", () => {
    const botToken = "123456789:TEST_BOT_TOKEN_XYZ";
    const nowSec = 1795000000;
    const valid = signTelegramWidget(
      {
        id: 777001,
        first_name: "Alice",
        username: "alice_gov",
        auth_date: nowSec - 120,
      },
      botToken
    );

    assert.equal(verifyTelegramWidgetSignature(valid, botToken, nowSec), true);
    assert.equal(
      verifyTelegramWidgetSignature({ ...valid, username: "attacker" }, botToken, nowSec),
      false,
      "Tampered username must invalidate HMAC signature"
    );
    assert.equal(
      verifyTelegramWidgetSignature({ ...valid, hash: "0".repeat(64) }, botToken, nowSec),
      false,
      "Wrong hash must be rejected"
    );
    const stale = signTelegramWidget(
      { id: 777001, username: "alice_gov", auth_date: nowSec - 100000 },
      botToken
    );
    assert.equal(
      verifyTelegramWidgetSignature(stale, botToken, nowSec),
      false,
      "Stale auth_date > 24h must be rejected"
    );
  });

  it("enforces pure Telegram 2FA bootstrap, allowlist-only access, granular RBAC, and instant session revocation", async () => {
    const botToken = "999888777:AAFakeTelegramBotTokenForTests";
    const sentMessages = [];
    let updatesList = [
      {
        message: {
          chat: { id: 1001, first_name: "Vikidaman", username: "vikidaman" },
          from: { id: 1001, first_name: "Vikidaman", username: "vikidaman" },
          text: "/start",
        },
      },
    ];

    const mockFetch = async (url, init) => {
      const u = String(url);
      if (u.endsWith("/getMe")) {
        return new Response(
          JSON.stringify({ ok: true, result: { id: 999888777, username: "imperium_2fa_bot", first_name: "Imperium 2FA" } }),
          { status: 200 }
        );
      }
      if (u.endsWith("/getUpdates")) {
        return new Response(JSON.stringify({ ok: true, result: updatesList }), { status: 200 });
      }
      if (u.includes("/getChat?")) {
        return new Response(
          JSON.stringify({ ok: true, result: { id: 1001, username: "vikidaman", first_name: "Vikidaman" } }),
          { status: 200 }
        );
      }
      if (u.endsWith("/sendMessage")) {
        const payload = JSON.parse(init.body);
        sentMessages.push(payload);
        return new Response(JSON.stringify({ ok: true, result: { message_id: sentMessages.length } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: false }), { status: 404 });
    };

    const callWorker = (path, method = "GET", body = null, token = null) => {
      const headers = { "Content-Type": "application/json" };
      if (token) headers["X-Director-Key"] = token;
      const req = new Request(`https://imperium.test${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      return handleWorkerRequest(req, {}, mockFetch);
    };

    const extractLastOtp = (chatId) => {
      const msg = [...sentMessages].reverse().find((m) => String(m.chat_id) === String(chatId));
      const match = msg?.text?.match(/`(\d{6})`/);
      return match ? match[1] : null;
    };

    // 1. Legacy master password / directLogin endpoint must be disabled (410)
    const legacyRes = await callWorker("/api/auth/login", "POST", {
      username: "Vikidaman",
      password: "imperium-2026",
      directLogin: true,
    });
    assert.equal(legacyRes.status, 410, "Legacy password login must return 410 Gone");

    // 2. Public GET /api/sessions reads cleanly without login, while mutating endpoints reject unauthenticated calls
    const pubSessRes = await callWorker("/api/sessions/interstellar-default", "GET");
    assert.equal(pubSessRes.status, 200, "Public visitors must view simulation without logging in");
    const unauthMutate = await callWorker("/api/sessions/interstellar-default/time", "POST", { daysToAdd: 90 });
    assert.equal(unauthMutate.status, 401, "Unauthenticated mutation must return 401");

    // 3. Initial Founding Owner Bootstrap via Telegram Bot /start + 6-digit OTP
    const detectRes = await callWorker("/api/auth/bootstrap-detect", "POST", { botToken });
    assert.equal(detectRes.status, 200);
    const detected = await detectRes.json();
    assert.equal(detected.chatId, "1001");
    assert.equal(detected.username, "vikidaman");

    const bootReqRes = await callWorker("/api/auth/bootstrap-request", "POST", {
      botToken,
      chatId: detected.chatId,
      username: detected.username,
      displayName: detected.displayName,
    });
    assert.equal(bootReqRes.status, 200);
    const bootReqData = await bootReqRes.json();
    const ownerOtp1 = extractLastOtp("1001");
    assert.ok(ownerOtp1 && ownerOtp1.length === 6, "Bot must dispatch a 6-digit OTP to Telegram chat");

    const bootVerRes = await callWorker("/api/auth/bootstrap-verify", "POST", {
      challengeId: bootReqData.challengeId,
      otpCode: ownerOtp1,
    });
    assert.equal(bootVerRes.status, 200);
    const ownerAuth = await bootVerRes.json();
    assert.ok(ownerAuth.sessionToken, "Owner must receive Telegram 2FA session token");
    assert.equal(ownerAuth.user.role, "owner");
    assert.equal(userHasPermission(ownerAuth.user, "manage_users"), true);
    assert.deepEqual(ownerAuth.user.permissions.length, ALL_PERMISSION_KEYS.length);

    // 4. Subsequent bootstrap attempts must be strictly blocked (403) once Owner is established
    const rogueBoot = await callWorker("/api/auth/bootstrap-detect", "POST", { botToken });
    assert.equal(rogueBoot.status, 403, "Re-bootstrapping without manage_users must be blocked");

    // 5. Reject unapproved Telegram users (both direct OTP request & Widget OAuth)
    const intruderReq = await callWorker("/api/auth/telegram-request-code", "POST", { identifier: "@unapproved_guy" });
    assert.equal(intruderReq.status, 403, "Unapproved @username must be rejected");

    const signedIntruder = signTelegramWidget(
      { id: 99999, first_name: "Mallory", username: "mallory", auth_date: Math.floor(Date.now() / 1000) },
      botToken
    );
    const intruderWidget = await callWorker("/api/auth/telegram-widget", "POST", signedIntruder);
    assert.equal(intruderWidget.status, 403, "Unapproved Telegram Widget user must be rejected");

    // 6. Owner approves a scoped Party Studio user (`@policy_editor`) with ONLY `manage_parties`
    const addRes = await callWorker(
      "/api/auth/users",
      "POST",
      {
        username: "@policy_editor",
        telegramId: "2002",
        displayName: "Policy Editor",
        role: "custom",
        permissions: ["manage_parties"],
      },
      ownerAuth.sessionToken
    );
    assert.equal(addRes.status, 200);
    const addedUser = (await addRes.json()).user;
    assert.equal(addedUser.username, "policy_editor");

    // Approved scoped user signs in via Official Telegram Login Widget + 2FA OTP
    const signedEditor = signTelegramWidget(
      { id: 2002, first_name: "Policy", last_name: "Editor", username: "policy_editor", auth_date: Math.floor(Date.now() / 1000) },
      botToken
    );
    const editorWidgetRes = await callWorker("/api/auth/telegram-widget", "POST", signedEditor);
    assert.equal(editorWidgetRes.status, 200);
    const editorChallenge = await editorWidgetRes.json();
    const editorOtp = extractLastOtp("2002");
    assert.ok(editorOtp, "Scoped user must receive 2FA code in Telegram");

    const editorVerify = await callWorker("/api/auth/verify-2fa", "POST", {
      challengeId: editorChallenge.challengeId,
      otpCode: editorOtp,
    });
    assert.equal(editorVerify.status, 200);
    const editorAuth = await editorVerify.json();
    assert.deepEqual(editorAuth.user.permissions, ["manage_parties"]);

    // 7. RBAC enforcement on API routes
    const allowedPartyEdit = await callWorker(
      "/api/sessions/interstellar-default/parties/Democratic",
      "PATCH",
      { name: "Democratic", baseTaxLevel: 0.25, taxDistributionMode: 0.62 },
      editorAuth.sessionToken
    );
    assert.equal(allowedPartyEdit.status, 200, "User with manage_parties must be allowed to edit parties");

    const forbiddenTimeAdvance = await callWorker(
      "/api/sessions/interstellar-default/time",
      "POST",
      { daysToAdd: 90 },
      editorAuth.sessionToken
    );
    assert.equal(forbiddenTimeAdvance.status, 403, "User without manage_time_ledger must be denied (403)");

    const forbiddenUserAdmin = await callWorker("/api/auth/users", "GET", null, editorAuth.sessionToken);
    assert.equal(forbiddenUserAdmin.status, 403, "User without manage_users must not view/manage allowlist");

    // 8. Suspending the scoped user immediately revokes their live session
    const suspendRes = await callWorker(
      `/api/auth/users/${encodeURIComponent(addedUser.id)}`,
      "PATCH",
      { enabled: false },
      ownerAuth.sessionToken
    );
    assert.equal(suspendRes.status, 200);

    const statusAfterSuspend = await callWorker("/api/auth/status", "GET", null, editorAuth.sessionToken);
    assert.equal((await statusAfterSuspend.json()).authenticated, false, "Suspended user session must invalidate");

    const partyEditAfterSuspend = await callWorker(
      "/api/sessions/interstellar-default/parties/Democratic",
      "PATCH",
      { name: "Democratic", baseTaxLevel: 0.24 },
      editorAuth.sessionToken
    );
    assert.equal(partyEditAfterSuspend.status, 401, "Suspended user token must be rejected immediately");
  });

  it("migrates legacy paired owner config (botToken + chatId) into approved_users seamlessly", async () => {
    const { handleAuthRequest } = await import("../server/telegramAuthEngine.js");
    const kv = new Map();
    kv.set("config", {
      botToken: "111222333:AA_LEGACY_BOT_TOKEN",
      chatId: "5551233860",
    });
    const store = {
      getVal: async (k, f = null) => (kv.has(k) ? kv.get(k) : f),
      setVal: async (k, v) => kv.set(k, v),
      env: {},
    };
    const fakeFetch = async (url) => {
      const u = String(url);
      if (u.endsWith("/getMe")) {
        return new Response(JSON.stringify({ ok: true, result: { username: "legacy_imperium_bot", first_name: "Imperium" } }));
      }
      if (u.includes("/getChat?")) {
        return new Response(JSON.stringify({ ok: true, result: { id: 5551233860, username: "legacy_owner", first_name: "Legacy Owner" } }));
      }
      return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }));
    };

    const statusOut = await handleAuthRequest(store, { method: "GET", subRoute: "status" }, fakeFetch);
    assert.equal(statusOut.status, 200);
    assert.equal(statusOut.data.telegramConfigured, true);
    assert.equal(statusOut.data.hasOwnerWithChatId, true);
    assert.equal(statusOut.data.ownerMaskedChatId, "***3860");
    assert.equal(statusOut.data.ownerUsername, "legacy_owner");
    assert.equal(statusOut.data.botUsername, "legacy_imperium_bot");

    const migrated = kv.get("approved_users");
    assert.equal(migrated.length, 1);
    assert.equal(migrated[0].role, "owner");
    assert.equal(migrated[0].telegramId, "5551233860");
  });
});
