import crypto from "node:crypto";
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_CATALOG,
  ROLE_PRESETS,
  normalizeTelegramUsername,
  maskTelegramId,
  userHasPermission,
} from "../src/data/authRolesConfig.js";

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

export {
  ALL_PERMISSION_KEYS,
  PERMISSION_CATALOG,
  ROLE_PRESETS,
  normalizeTelegramUsername,
  maskTelegramId,
  userHasPermission,
};

export function sha256Hex(input) {
  return crypto.createHash("sha256").update(String(input || "")).digest("hex");
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateToken(prefix = "tg2fa_") {
  return `${prefix}${crypto.randomBytes(24).toString("hex")}`;
}

/**
 * Cryptographically verifies an Official Telegram Login Widget payload
 * per https://core.telegram.org/widgets/login#checking-authorization
 */
export function verifyTelegramWidgetSignature(payload, botToken, nowSec = Math.floor(Date.now() / 1000)) {
  if (!payload || typeof payload !== "object" || !botToken) return false;
  const providedHash = String(payload.hash || "").trim().toLowerCase();
  const authDate = Number(payload.auth_date);
  const idStr = payload.id !== undefined && payload.id !== null ? String(payload.id).trim() : "";

  if (!idStr || !/^[0-9a-f]{64}$/.test(providedHash) || !Number.isFinite(authDate)) {
    return false;
  }
  // Reject stale payloads (> 24 hours old) or far-future timestamps
  if (nowSec - authDate > 86400 || authDate - nowSec > 300) {
    return false;
  }

  const pairs = [];
  for (const key of Object.keys(payload).sort()) {
    if (key === "hash") continue;
    const val = payload[key];
    if (val === undefined || val === null || val === "") continue;
    pairs.push(`${key}=${val}`);
  }
  const dataCheckString = pairs.join("\n");
  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const computedHex = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  const bufA = Buffer.from(computedHex, "hex");
  const bufB = Buffer.from(providedHash, "hex");
  if (bufA.length !== 32 || bufB.length !== 32) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sanitizePermissions(perms, role = "custom") {
  if (role === "owner") return [...ALL_PERMISSION_KEYS];
  if (Array.isArray(perms)) {
    const valid = perms.filter((k) => ALL_PERMISSION_KEYS.includes(k));
    return Array.from(new Set(valid));
  }
  const preset = ROLE_PRESETS[role];
  return preset ? [...preset.permissions] : [];
}

export function sanitizeUserForClient(user, includeFullTelegramId = false) {
  if (!user) return null;
  return {
    id: user.id,
    telegramId: includeFullTelegramId ? user.telegramId || null : maskTelegramId(user.telegramId),
    maskedTelegramId: maskTelegramId(user.telegramId),
    hasLinkedChat: Boolean(user.telegramId),
    username: user.username || "",
    displayName: user.displayName || (user.username ? `@${user.username}` : "Telegram Admin"),
    photoUrl: user.photoUrl || null,
    role: user.role || "custom",
    permissions: sanitizePermissions(user.permissions, user.role),
    enabled: user.enabled !== false,
    createdAt: user.createdAt || null,
    lastLoginAt: user.lastLoginAt || null,
    addedBy: user.addedBy || null,
  };
}

function getHeader(headers, name) {
  if (!headers) return "";
  const lower = name.toLowerCase();
  if (typeof headers.get === "function") {
    return headers.get(name) || headers.get(lower) || "";
  }
  return headers[name] || headers[lower] || "";
}

async function telegramApiCall(botToken, methodName, payload = null, fetchImpl = fetch) {
  const url = `https://api.telegram.org/bot${botToken}/${methodName}`;
  const res = payload
    ? await fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    : await fetchImpl(url);
  const data = await res.json();
  return data;
}

/**
 * Loads config & approved_users from the persistence store, cleanly migrating any legacy
 * single-owner `config.chatId` + `config.botToken` into `approved_users` on first read.
 */
export async function loadAndSyncAuthState(store, fetchImpl = fetch) {
  const rawCfg = (await store.getVal("config", {})) || {};
  const cfg = { ...rawCfg };
  const botToken = String(cfg.botToken || store.env?.TELEGRAM_BOT_TOKEN || "").trim();

  let users = await store.getVal("approved_users", null);
  let usersDirty = false;
  let cfgDirty = false;

  if (!Array.isArray(users) || users.length === 0) {
    users = [];
    const legacyChatId = String(cfg.chatId || store.env?.TELEGRAM_CHAT_ID || "").trim();
    if (legacyChatId) {
      users.push({
        id: "usr_owner_1",
        telegramId: legacyChatId,
        username: normalizeTelegramUsername(cfg.ownerUsername || ""),
        displayName: cfg.ownerDisplayName || "Founding Owner",
        role: "owner",
        permissions: [...ALL_PERMISSION_KEYS],
        enabled: true,
        profileChecked: false,
        createdAt: cfg.updatedAt || new Date().toISOString(),
        addedBy: "System Migration",
      });
      usersDirty = true;
    }
  }

  // Enrich bot @username once from Telegram API if missing
  if (botToken && !cfg.botUsername && typeof fetchImpl === "function") {
    try {
      const me = await telegramApiCall(botToken, "getMe", null, fetchImpl);
      if (me?.ok && me.result?.username) {
        cfg.botUsername = me.result.username;
        cfg.botFirstName = me.result.first_name || "Imperium 2FA Bot";
        cfgDirty = true;
      }
    } catch {
      // Non-fatal network issue; retry later
    }
  }

  // Enrich legacy owner's @username / displayName once from Telegram API if linked by numeric ID only
  const primaryOwner = users.find((u) => u.role === "owner" && u.enabled !== false && u.telegramId);
  if (
    botToken &&
    primaryOwner &&
    !primaryOwner.username &&
    !primaryOwner.profileChecked &&
    typeof fetchImpl === "function"
  ) {
    primaryOwner.profileChecked = true;
    usersDirty = true;
    try {
      const chatRes = await telegramApiCall(
        botToken,
        `getChat?chat_id=${encodeURIComponent(primaryOwner.telegramId)}`,
        null,
        fetchImpl
      );
      if (chatRes?.ok && chatRes.result) {
        if (chatRes.result.username) {
          primaryOwner.username = normalizeTelegramUsername(chatRes.result.username);
        }
        const fullName = [chatRes.result.first_name, chatRes.result.last_name].filter(Boolean).join(" ").trim();
        if (fullName) {
          primaryOwner.displayName = fullName;
        }
      }
    } catch {
      // Ignore if Telegram unreachable
    }
  }

  if (cfgDirty) {
    await store.setVal("config", cfg);
  }
  if (usersDirty) {
    await store.setVal("approved_users", users);
  }

  return { cfg, botToken, users };
}

function findMatchingApprovedUser(users, { telegramId = null, username = null }) {
  const tid = telegramId !== undefined && telegramId !== null ? String(telegramId).trim() : "";
  const uname = normalizeTelegramUsername(username || "");
  return (
    users.find(
      (u) =>
        (tid && String(u.telegramId || "").trim() === tid) ||
        (uname && normalizeTelegramUsername(u.username) === uname)
    ) || null
  );
}

/**
 * Resolves the caller from headers or query params, cross-checking against live `approved_users`.
 */
export async function resolveAuthenticatedUser(store, { headers, url } = {}, fetchImpl = fetch) {
  const token =
    getHeader(headers, "x-director-key") ||
    url?.searchParams?.get("token") ||
    url?.searchParams?.get("access") ||
    "";

  if (!token) return { authenticated: false, user: null, token: "" };

  // Explicitly configured CI / CLI secret key in env only (disabled by default)
  if (store.env?.DIRECTOR_SECRET_KEY && token === store.env.DIRECTOR_SECRET_KEY) {
    return {
      authenticated: true,
      token,
      user: {
        id: "env_director",
        telegramId: "env",
        username: "director_cli",
        displayName: "System Director Key",
        role: "owner",
        permissions: [...ALL_PERMISSION_KEYS],
        enabled: true,
      },
    };
  }

  const { users } = await loadAndSyncAuthState(store, fetchImpl);
  const sessions = (await store.getVal("sessions", {})) || {};
  const sess = sessions[token];
  if (!sess || typeof sess !== "object") {
    return { authenticated: false, user: null, token };
  }
  if (sess.expiresAt && Date.now() > Number(sess.expiresAt)) {
    delete sessions[token];
    await store.setVal("sessions", sessions);
    return { authenticated: false, user: null, token };
  }

  const matchedUser = users.find(
    (u) =>
      (sess.userId && u.id === sess.userId) ||
      (sess.telegramId && String(u.telegramId) === String(sess.telegramId))
  );

  // Immediately revoke sessions if user was deleted or suspended
  if (!matchedUser || matchedUser.enabled === false) {
    delete sessions[token];
    await store.setVal("sessions", sessions);
    return { authenticated: false, user: null, token };
  }

  return {
    authenticated: true,
    token,
    user: {
      ...matchedUser,
      permissions: sanitizePermissions(matchedUser.permissions, matchedUser.role),
    },
  };
}

/**
 * Determines which RBAC permission key is required to mutate a given API endpoint.
 */
export function getRequiredPermissionsForRoute(method, pathname = "", body = null) {
  const m = String(method || "GET").toUpperCase();
  if (!["POST", "PATCH", "DELETE", "PUT"].includes(m)) return null;
  if (pathname.startsWith("/api/auth/")) return null;

  // Sessions & time / rollback / reset routes
  if (pathname === "/api/sessions" && m === "POST") return ["manage_time_ledger"];
  if (/^\/api\/sessions\/[^/]+\/(time|reset|rollback)(\/|$)/.test(pathname)) {
    return ["manage_time_ledger"];
  }
  if (/^\/api\/sessions\/[^/]+\/companion(\/|$)/.test(pathname)) {
    return ["manage_markets_tech"];
  }
  if (/^\/api\/sessions\/[^/]+\/nations\/[^/]+\/market(\/|$)/.test(pathname)) {
    return ["manage_markets_tech"];
  }
  if (/^\/api\/sessions\/[^/]+\/nations\/[^/]+(\/|$)/.test(pathname)) {
    // Switching rulingParty from Party Studio or Seat Winner requires manage_parties OR manage_fiscal_monetary
    if (body && body.rulingParty !== undefined) {
      return ["manage_parties", "manage_fiscal_monetary"];
    }
    return ["manage_fiscal_monetary"];
  }
  if (/^\/api\/sessions\/[^/]+\/parties(\/|$)/.test(pathname)) {
    return ["manage_parties"];
  }
  if (/^\/api\/sessions\/[^/]+\/elections(\/|$)/.test(pathname)) {
    return ["manage_elections"];
  }
  if (/^\/api\/sessions\/[^/]+\/newspaper(\/|$)/.test(pathname)) {
    return ["edit_headlines"];
  }
  if (/^\/api\/sessions\/[^/]+\/(maps|custom-states)(\/|$)/.test(pathname)) {
    return ["manage_maps"];
  }
  // Fallback for any other state mutation
  return ["manage_users"];
}

export async function authorizeApiMutation(store, { method, pathname, headers, url, body = null }, fetchImpl = fetch) {
  const required = getRequiredPermissionsForRoute(method, pathname, body);
  if (!required || required.length === 0) {
    return { ok: true, user: null };
  }

  const auth = await resolveAuthenticatedUser(store, { headers, url }, fetchImpl);
  if (!auth.authenticated || !auth.user) {
    return {
      ok: false,
      status: 401,
      error: "Authentication required: Sign in with an approved Telegram account + 2FA to make changes.",
    };
  }

  const allowed = required.some((perm) => userHasPermission(auth.user, perm));
  if (!allowed) {
    const labels = required
      .map((id) => PERMISSION_CATALOG.find((p) => p.id === id)?.label || id)
      .join(" or ");
    return {
      ok: false,
      status: 403,
      error: `Permission Denied: Your account (${auth.user.username ? `@${auth.user.username}` : auth.user.displayName}) lacks "${labels}" permission.`,
    };
  }

  return { ok: true, user: auth.user };
}

function pruneChallenges(challenges) {
  const now = Date.now();
  const next = {};
  for (const [k, v] of Object.entries(challenges || {})) {
    if (v && v.expiresAt && Number(v.expiresAt) > now && Number(v.attempts || 0) < MAX_OTP_ATTEMPTS) {
      next[k] = v;
    }
  }
  return next;
}

async function createAndSendOtpChallenge({
  store,
  botToken,
  user,
  via = "Telegram 2FA",
  fetchImpl = fetch,
}) {
  const code = generateOtpCode();
  const challengeId = generateToken("chl_");
  const challenges = pruneChallenges(await store.getVal("pending_challenges", {}));
  challenges[challengeId] = {
    codeHash: sha256Hex(code),
    userId: user.id,
    telegramId: String(user.telegramId),
    username: user.username || "",
    displayName: user.displayName || "",
    expiresAt: Date.now() + CHALLENGE_TTL_MS,
    attempts: 0,
  };
  await store.setVal("pending_challenges", challenges);

  const roleLabel = ROLE_PRESETS[user.role]?.label || user.role || "Member";
  const permNames =
    user.role === "owner"
      ? "All Permissions (Owner)"
      : (user.permissions || [])
          .map((p) => PERMISSION_CATALOG.find((c) => c.id === p)?.shortLabel || p)
          .join(", ") || "Read-Only";

  const text =
    `🏛 *IMPERIUM US SIMULATOR — TELEGRAM 2FA*\n\n` +
    `👤 *Account:* ${user.displayName || "Approved User"}${user.username ? ` (\`@${user.username}\`)` : ""}\n` +
    `🔑 *Role:* \`${roleLabel}\`\n` +
    `🛡 *Permissions:* \`${permNames}\`\n` +
    `🔐 *Your 6-Digit 2FA Code:* \`${code}\`\n\n` +
    `_Verified via ${via}. Expires in 5 minutes._`;

  const tgData = await telegramApiCall(
    botToken,
    "sendMessage",
    {
      chat_id: String(user.telegramId),
      text,
      parse_mode: "Markdown",
    },
    fetchImpl
  );

  if (!tgData?.ok) {
    const errMsg = tgData?.description || "Telegram failed to deliver 2FA message";
    return { ok: false, error: `Telegram rejected 2FA message: ${errMsg}` };
  }

  return {
    ok: true,
    step: "otp",
    challengeId,
    maskedChatId: maskTelegramId(user.telegramId),
    displayName: user.displayName || (user.username ? `@${user.username}` : "Approved User"),
    username: user.username || "",
    message: `6-digit 2FA verification code sent via Telegram to ${
      user.username ? `@${user.username} (${maskTelegramId(user.telegramId)})` : maskTelegramId(user.telegramId)
    }.`,
  };
}

/**
 * Handles all `/api/auth/*` HTTP routes uniformly for Express (SQLite) and Cloudflare Workers (D1).
 */
export async function handleAuthRequest(
  store,
  { method, subRoute, extraPart = null, headers, url, body = {} },
  fetchImpl = fetch
) {
  const m = String(method || "GET").toUpperCase();

  // Disabled legacy password login
  if (subRoute === "login") {
    return {
      status: 410,
      data: {
        error: "Master password login is disabled. Please sign in using your Approved Telegram account and 2FA code.",
      },
    };
  }

  // 1. Public Status Check
  if (subRoute === "status" && m === "GET") {
    const { cfg, botToken, users } = await loadAndSyncAuthState(store, fetchImpl);
    const activeOwners = users.filter((u) => u.role === "owner" && u.enabled !== false && u.telegramId);
    const primaryOwner = activeOwners[0] || null;
    const auth = await resolveAuthenticatedUser(store, { headers, url }, fetchImpl);

    return {
      status: 200,
      data: {
        telegramConfigured: Boolean(botToken && activeOwners.length > 0),
        botUsername: cfg.botUsername || null,
        botFirstName: cfg.botFirstName || null,
        hasOwnerWithChatId: Boolean(primaryOwner?.telegramId),
        ownerMaskedChatId: primaryOwner?.telegramId ? maskTelegramId(primaryOwner.telegramId) : null,
        ownerUsername: primaryOwner?.username || null,
        authenticated: auth.authenticated,
        username: auth.user ? (auth.user.username ? `@${auth.user.username}` : auth.user.displayName) : null,
        user: auth.authenticated ? sanitizeUserForClient(auth.user) : null,
      },
    };
  }

  // 2. Step 1A: Official Telegram Login Widget OAuth -> Verify HMAC + Dispatch Bot 2FA Code
  if (subRoute === "telegram-widget" && m === "POST") {
    const { botToken, users } = await loadAndSyncAuthState(store, fetchImpl);
    if (!botToken) {
      return {
        status: 400,
        data: { error: "Telegram 2FA bot has not been configured yet." },
      };
    }

    if (!verifyTelegramWidgetSignature(body, botToken)) {
      return {
        status: 401,
        data: { error: "Invalid or expired Telegram Login signature." },
      };
    }

    const matched = findMatchingApprovedUser(users, {
      telegramId: body.id,
      username: body.username,
    });
    if (!matched || matched.enabled === false) {
      return {
        status: 403,
        data: {
          error: `Access Denied: Telegram user ${
            body.username ? `@${body.username}` : `ID ${body.id}`
          } is not on the Approved Users list.`,
        },
      };
    }

    // Bind & enrich Telegram profile
    matched.telegramId = String(body.id);
    if (body.username) matched.username = normalizeTelegramUsername(body.username);
    const fullName = [body.first_name, body.last_name].filter(Boolean).join(" ").trim();
    if (fullName) matched.displayName = fullName;
    if (body.photo_url) matched.photoUrl = body.photo_url;
    await store.setVal("approved_users", users);

    try {
      const challengeRes = await createAndSendOtpChallenge({
        store,
        botToken,
        user: matched,
        via: "Telegram Login Widget + 2FA",
        fetchImpl,
      });
      if (!challengeRes.ok) {
        return {
          status: 428,
          data: {
            needsBotStart: true,
            botUsername: (await store.getVal("config", {}))?.botUsername || null,
            error:
              "Telegram identity verified, but the bot cannot message you yet! Open the bot in Telegram, press Start, and try again.",
          },
        };
      }
      return { status: 200, data: challengeRes };
    } catch (err) {
      return { status: 500, data: { error: `Telegram API error: ${err.message}` } };
    }
  }

  // 3. Step 1B: Request 6-digit Telegram 2FA Code by Approved @username / Telegram ID / Owner Shortcut
  if (subRoute === "telegram-request-code" && m === "POST") {
    const { cfg, botToken, users } = await loadAndSyncAuthState(store, fetchImpl);
    if (!botToken || users.length === 0) {
      return {
        status: 400,
        data: {
          needsBootstrap: true,
          error: "Telegram 2FA portal is not yet initialized. Complete initial Owner setup first.",
        },
      };
    }

    const rawId = String(body.identifier || "").trim();
    let matched = null;
    if (rawId === "__OWNER__") {
      const activeOwners = users.filter((u) => u.role === "owner" && u.enabled !== false && u.telegramId);
      if (activeOwners.length === 1) {
        matched = activeOwners[0];
      }
    } else if (/^-?\d+$/.test(rawId)) {
      matched = findMatchingApprovedUser(users, { telegramId: rawId });
    } else if (rawId) {
      matched = findMatchingApprovedUser(users, { username: rawId });
    }

    if (!matched || matched.enabled === false) {
      return {
        status: 403,
        data: {
          error: "Access Denied: This Telegram username or ID is not on the Approved Users list (or is suspended).",
        },
      };
    }

    // If pre-approved by @username only (no numeric chat ID yet), check recent /start updates
    if (!matched.telegramId && matched.username) {
      try {
        const upd = await telegramApiCall(botToken, "getUpdates", null, fetchImpl);
        if (upd?.ok && Array.isArray(upd.result)) {
          for (let i = upd.result.length - 1; i >= 0; i--) {
            const msg = upd.result[i].message || upd.result[i].edited_message;
            const fromUser = msg?.from || msg?.chat;
            if (
              fromUser &&
              normalizeTelegramUsername(fromUser.username) === normalizeTelegramUsername(matched.username)
            ) {
              matched.telegramId = String(msg?.chat?.id || fromUser.id);
              const fullName = [fromUser.first_name, fromUser.last_name].filter(Boolean).join(" ").trim();
              if (fullName && (!matched.displayName || matched.displayName === `@${matched.username}`)) {
                matched.displayName = fullName;
              }
              await store.setVal("approved_users", users);
              break;
            }
          }
        }
      } catch {
        // Ignore network error; handle missing telegramId cleanly below
      }
    }

    if (!matched.telegramId) {
      return {
        status: 428,
        data: {
          needsBotStart: true,
          botUsername: cfg.botUsername || null,
          deepLink: cfg.botUsername
            ? `https://t.me/${cfg.botUsername}?start=imperium_2fa`
            : null,
          error: `Account @${matched.username} is approved, but hasn't started @${
            cfg.botUsername || "the Telegram bot"
          } yet. Open the bot in Telegram, tap Start once, and click Send Code again.`,
        },
      };
    }

    try {
      const challengeRes = await createAndSendOtpChallenge({
        store,
        botToken,
        user: matched,
        via: "Telegram Bot 2FA",
        fetchImpl,
      });
      if (!challengeRes.ok) {
        return { status: 400, data: { error: challengeRes.error } };
      }
      return { status: 200, data: challengeRes };
    } catch (err) {
      return { status: 500, data: { error: `Failed to reach Telegram API: ${err.message}` } };
    }
  }

  // 4. Step 2: Verify 6-Digit 2FA OTP Challenge & Issue Permission-Scoped Session Token
  if (subRoute === "verify-2fa" && m === "POST") {
    const challengeId = String(body.challengeId || "").trim();
    const otpCode = String(body.otpCode || "").trim();
    if (!challengeId || !otpCode) {
      return { status: 400, data: { error: "Verification challenge ID and 6-digit code are required." } };
    }

    const challenges = pruneChallenges(await store.getVal("pending_challenges", {}));
    const ch = challenges[challengeId];
    if (!ch) {
      await store.setVal("pending_challenges", challenges);
      return {
        status: 400,
        data: { error: "No active 2FA challenge found or code expired. Please request a new code." },
      };
    }

    if (Date.now() > Number(ch.expiresAt)) {
      delete challenges[challengeId];
      await store.setVal("pending_challenges", challenges);
      return { status: 400, data: { error: "2FA code has expired. Please request a new code." } };
    }

    if (sha256Hex(otpCode) !== ch.codeHash) {
      ch.attempts = Number(ch.attempts || 0) + 1;
      if (ch.attempts >= MAX_OTP_ATTEMPTS) {
        delete challenges[challengeId];
        await store.setVal("pending_challenges", challenges);
        return { status: 429, data: { error: "Too many incorrect attempts. Request a new Telegram 2FA code." } };
      }
      await store.setVal("pending_challenges", challenges);
      return { status: 401, data: { error: "Invalid 6-digit Telegram 2FA code." } };
    }

    const { users } = await loadAndSyncAuthState(store, fetchImpl);
    const liveUser = users.find(
      (u) =>
        (ch.userId && u.id === ch.userId) ||
        (ch.telegramId && String(u.telegramId) === String(ch.telegramId))
    );
    if (!liveUser || liveUser.enabled === false) {
      delete challenges[challengeId];
      await store.setVal("pending_challenges", challenges);
      return { status: 403, data: { error: "Your account is no longer approved to access this portal." } };
    }

    delete challenges[challengeId];
    await store.setVal("pending_challenges", challenges);

    liveUser.lastLoginAt = new Date().toISOString();
    await store.setVal("approved_users", users);

    const sessionToken = generateToken("tg2fa_");
    const sessions = (await store.getVal("sessions", {})) || {};
    // Prune expired sessions
    const now = Date.now();
    for (const [k, s] of Object.entries(sessions)) {
      if (s?.expiresAt && now > Number(s.expiresAt)) delete sessions[k];
    }
    sessions[sessionToken] = {
      userId: liveUser.id,
      telegramId: liveUser.telegramId,
      username: liveUser.username
        ? `@${liveUser.username}`
        : liveUser.displayName || "Telegram Admin",
      createdAt: new Date().toISOString(),
      expiresAt: now + SESSION_TTL_MS,
    };
    await store.setVal("sessions", sessions);

    const sanitized = sanitizeUserForClient(liveUser);
    return {
      status: 200,
      data: {
        ok: true,
        sessionToken,
        username: sanitized.username ? `@${sanitized.username}` : sanitized.displayName,
        user: sanitized,
      },
    };
  }

  // 5. Initial Founding Owner Bootstrap (ONLY allowed before any owner + bot exists!)
  if (
    (subRoute === "bootstrap-detect" || subRoute === "bootstrap-request" || subRoute === "bootstrap-verify") &&
    m === "POST"
  ) {
    const { cfg, botToken: existingToken, users } = await loadAndSyncAuthState(store, fetchImpl);
    const alreadyConfigured = Boolean(
      existingToken && users.some((u) => u.role === "owner" && u.enabled !== false && u.telegramId)
    );
    const auth = await resolveAuthenticatedUser(store, { headers, url }, fetchImpl);
    if (alreadyConfigured && !userHasPermission(auth.user, "manage_users")) {
      return {
        status: 403,
        data: { error: "Initial Telegram setup is locked. Contact an existing Owner to approve your Telegram account." },
      };
    }

    if (subRoute === "bootstrap-detect") {
      const candidateToken = String(body.botToken || existingToken || "").trim();
      if (!candidateToken || !candidateToken.includes(":")) {
        return { status: 400, data: { error: "Please provide a valid Telegram Bot Token from @BotFather." } };
      }
      try {
        const me = await telegramApiCall(candidateToken, "getMe", null, fetchImpl);
        if (!me?.ok) {
          return { status: 400, data: { error: me?.description || "Invalid Telegram Bot Token." } };
        }
        const upd = await telegramApiCall(candidateToken, "getUpdates", null, fetchImpl);
        const results = upd?.result || [];
        for (let i = results.length - 1; i >= 0; i--) {
          const msg = results[i].message || results[i].edited_message || results[i].channel_post;
          if (msg?.chat?.id) {
            const from = msg.from || msg.chat;
            return {
              status: 200,
              data: {
                ok: true,
                botUsername: me.result?.username || null,
                chatId: String(msg.chat.id),
                username: from.username ? normalizeTelegramUsername(from.username) : "",
                displayName:
                  [from.first_name, from.last_name].filter(Boolean).join(" ").trim() ||
                  (from.username ? `@${from.username}` : "Founding Owner"),
              },
            };
          }
        }
        return {
          status: 404,
          data: {
            botUsername: me.result?.username || null,
            error: `Connected to @${me.result?.username || "bot"}, but no '/start' message found yet. Open your bot in Telegram, send /start, and click Auto-Detect again.`,
          },
        };
      } catch (err) {
        return { status: 500, data: { error: `Telegram API connection error: ${err.message}` } };
      }
    }

    if (subRoute === "bootstrap-request") {
      const candidateToken = String(body.botToken || existingToken || "").trim();
      const chatId = String(body.chatId || "").trim();
      const uname = normalizeTelegramUsername(body.username || "");
      const displayName = String(body.displayName || "").trim() || (uname ? `@${uname}` : "Founding Owner");
      if (!candidateToken || !chatId) {
        return { status: 400, data: { error: "Bot Token and Telegram Chat ID are required." } };
      }
      try {
        const me = await telegramApiCall(candidateToken, "getMe", null, fetchImpl);
        if (!me?.ok) {
          return { status: 400, data: { error: me?.description || "Invalid Telegram Bot Token." } };
        }
        const code = generateOtpCode();
        const challengeId = generateToken("bchl_");
        const challenges = pruneChallenges(await store.getVal("pending_challenges", {}));
        challenges[challengeId] = {
          isBootstrap: true,
          botToken: candidateToken,
          botUsername: me.result?.username || null,
          botFirstName: me.result?.first_name || null,
          codeHash: sha256Hex(code),
          telegramId: chatId,
          username: uname,
          displayName,
          expiresAt: Date.now() + CHALLENGE_TTL_MS,
          attempts: 0,
        };
        await store.setVal("pending_challenges", challenges);

        const tgRes = await telegramApiCall(
          candidateToken,
          "sendMessage",
          {
            chat_id: chatId,
            text:
              `🏛 *IMPERIUM US SIMULATOR — OWNER 2FA SETUP*\n\n` +
              `🔐 *Verification Code:* \`${code}\`\n` +
              `Enter this code to activate your Founding Owner account & lock portal setup.`,
            parse_mode: "Markdown",
          },
          fetchImpl
        );
        if (!tgRes?.ok) {
          return { status: 400, data: { error: `Telegram failed to send code: ${tgRes?.description || "Unknown error"}` } };
        }
        return {
          status: 200,
          data: {
            ok: true,
            challengeId,
            maskedChatId: maskTelegramId(chatId),
            botUsername: me.result?.username || cfg.botUsername || null,
            message: `6-digit setup verification code sent to ${maskTelegramId(chatId)}!`,
          },
        };
      } catch (err) {
        return { status: 500, data: { error: `Telegram API error: ${err.message}` } };
      }
    }

    if (subRoute === "bootstrap-verify") {
      const challengeId = String(body.challengeId || "").trim();
      const otpCode = String(body.otpCode || "").trim();
      const challenges = pruneChallenges(await store.getVal("pending_challenges", {}));
      const ch = challenges[challengeId];
      if (!ch || !ch.isBootstrap) {
        return { status: 400, data: { error: "Bootstrap challenge expired or invalid." } };
      }
      if (sha256Hex(otpCode) !== ch.codeHash) {
        ch.attempts = Number(ch.attempts || 0) + 1;
        await store.setVal("pending_challenges", challenges);
        return { status: 401, data: { error: "Invalid 6-digit verification code." } };
      }

      delete challenges[challengeId];
      await store.setVal("pending_challenges", challenges);

      const nextCfg = {
        ...cfg,
        botToken: ch.botToken,
        chatId: ch.telegramId,
        botUsername: ch.botUsername || cfg.botUsername || null,
        botFirstName: ch.botFirstName || cfg.botFirstName || null,
        updatedAt: new Date().toISOString(),
      };
      await store.setVal("config", nextCfg);

      const existingIdx = users.findIndex(
        (u) =>
          String(u.telegramId || "") === String(ch.telegramId) ||
          (ch.username && normalizeTelegramUsername(u.username) === ch.username)
      );
      const ownerUser = {
        id: existingIdx >= 0 ? users[existingIdx].id : "usr_owner_1",
        telegramId: String(ch.telegramId),
        username: ch.username || "",
        displayName: ch.displayName || "Founding Owner",
        role: "owner",
        permissions: [...ALL_PERMISSION_KEYS],
        enabled: true,
        profileChecked: true,
        createdAt: existingIdx >= 0 ? users[existingIdx].createdAt : new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        addedBy: "Bootstrap Setup",
      };
      if (existingIdx >= 0) users[existingIdx] = ownerUser;
      else users.unshift(ownerUser);
      await store.setVal("approved_users", users);

      const sessionToken = generateToken("tg2fa_");
      const sessions = (await store.getVal("sessions", {})) || {};
      sessions[sessionToken] = {
        userId: ownerUser.id,
        telegramId: ownerUser.telegramId,
        username: ownerUser.username ? `@${ownerUser.username}` : ownerUser.displayName,
        createdAt: new Date().toISOString(),
        expiresAt: Date.now() + SESSION_TTL_MS,
      };
      await store.setVal("sessions", sessions);

      const sanitized = sanitizeUserForClient(ownerUser);
      return {
        status: 200,
        data: {
          ok: true,
          sessionToken,
          username: sanitized.username ? `@${sanitized.username}` : sanitized.displayName,
          user: sanitized,
        },
      };
    }
  }

  // 6. Logout
  if (subRoute === "logout" && m === "POST") {
    const providedToken = getHeader(headers, "x-director-key") || body?.sessionToken;
    if (providedToken) {
      const sessions = (await store.getVal("sessions", {})) || {};
      delete sessions[providedToken];
      await store.setVal("sessions", sessions);
    }
    return { status: 200, data: { ok: true } };
  }

  // 7. Approved Users & Permissions Management (Requires `manage_users`)
  if (subRoute === "users") {
    const auth = await resolveAuthenticatedUser(store, { headers, url }, fetchImpl);
    if (!auth.authenticated || !userHasPermission(auth.user, "manage_users")) {
      return {
        status: auth.authenticated ? 403 : 401,
        data: { error: "Access & Permissions Admin privilege required to manage approved Telegram users." },
      };
    }

    const { users } = await loadAndSyncAuthState(store, fetchImpl);

    if (m === "GET" && !extraPart) {
      return {
        status: 200,
        data: {
          users: users.map((u) => sanitizeUserForClient(u, true)),
        },
      };
    }

    if (m === "POST" && !extraPart) {
      const uname = normalizeTelegramUsername(body.username || "");
      const tid = body.telegramId !== undefined && body.telegramId !== null ? String(body.telegramId).trim() : "";
      if (!uname && !tid) {
        return { status: 400, data: { error: "Provide a Telegram @username or numeric Telegram ID." } };
      }
      if (tid && !/^-?\d+$/.test(tid)) {
        return { status: 400, data: { error: "Numeric Telegram ID must contain digits only." } };
      }
      const dup = findMatchingApprovedUser(users, { telegramId: tid, username: uname });
      if (dup) {
        return { status: 409, data: { error: "An approved user with that Telegram username or ID already exists." } };
      }

      const role = ROLE_PRESETS[body.role] ? body.role : "custom";
      // Only an existing owner may create another owner
      const finalRole = role === "owner" && auth.user.role !== "owner" ? "admin" : role;
      const newUser = {
        id: generateToken("usr_").slice(0, 18),
        telegramId: tid || "",
        username: uname,
        displayName: String(body.displayName || "").trim() || (uname ? `@${uname}` : `User ${maskTelegramId(tid)}`),
        role: finalRole,
        permissions: sanitizePermissions(body.permissions, finalRole),
        enabled: body.enabled !== false,
        createdAt: new Date().toISOString(),
        addedBy: auth.user.username ? `@${auth.user.username}` : auth.user.displayName,
      };
      users.push(newUser);
      await store.setVal("approved_users", users);
      return {
        status: 200,
        data: { ok: true, user: sanitizeUserForClient(newUser, true) },
      };
    }

    if (m === "PATCH" && extraPart) {
      const targetIdx = users.findIndex((u) => u.id === extraPart);
      if (targetIdx < 0) return { status: 404, data: { error: "Approved user not found." } };
      const target = { ...users[targetIdx] };

      if (body.username !== undefined) target.username = normalizeTelegramUsername(body.username);
      if (body.telegramId !== undefined) {
        const nextTid = String(body.telegramId || "").trim();
        if (nextTid && !/^-?\d+$/.test(nextTid)) {
          return { status: 400, data: { error: "Numeric Telegram ID must contain digits only." } };
        }
        target.telegramId = nextTid;
      }
      if (body.displayName !== undefined) {
        target.displayName = String(body.displayName || "").trim() || target.displayName;
      }
      if (body.role !== undefined && ROLE_PRESETS[body.role]) {
        target.role = body.role === "owner" && auth.user.role !== "owner" ? target.role : body.role;
      }
      if (body.permissions !== undefined || body.role !== undefined) {
        target.permissions = sanitizePermissions(
          body.permissions !== undefined ? body.permissions : ROLE_PRESETS[target.role]?.permissions,
          target.role
        );
      }
      if (body.enabled !== undefined) {
        target.enabled = Boolean(body.enabled);
      }

      // Safety invariant: always keep at least 1 active user with `manage_users` (and 1 active owner if any owner existed)
      const nextList = users.map((u, idx) => (idx === targetIdx ? target : u));
      const activeAdmins = nextList.filter((u) => u.enabled !== false && userHasPermission(u, "manage_users"));
      if (activeAdmins.length === 0) {
        return {
          status: 400,
          data: { error: "At least one active admin with Users & 2FA management permission must remain." },
        };
      }
      if (users[targetIdx].role === "owner" && (target.role !== "owner" || !target.enabled)) {
        const activeOwners = nextList.filter((u) => u.role === "owner" && u.enabled !== false);
        if (activeOwners.length === 0) {
          return {
            status: 400,
            data: { error: "Cannot demote or suspend the last active Owner." },
          };
        }
      }

      await store.setVal("approved_users", nextList);
      if (!target.enabled) {
        const sessions = (await store.getVal("sessions", {})) || {};
        for (const [k, s] of Object.entries(sessions)) {
          if (s?.userId === target.id) delete sessions[k];
        }
        await store.setVal("sessions", sessions);
      }
      return {
        status: 200,
        data: { ok: true, user: sanitizeUserForClient(target, true) },
      };
    }

    if (m === "DELETE" && extraPart) {
      const targetIdx = users.findIndex((u) => u.id === extraPart);
      if (targetIdx < 0) return { status: 404, data: { error: "Approved user not found." } };
      const target = users[targetIdx];
      if (target.id === auth.user.id) {
        return { status: 400, data: { error: "You cannot delete your own currently signed-in account." } };
      }
      const nextList = users.filter((u) => u.id !== extraPart);
      const activeAdmins = nextList.filter((u) => u.enabled !== false && userHasPermission(u, "manage_users"));
      if (activeAdmins.length === 0 || (target.role === "owner" && !nextList.some((u) => u.role === "owner" && u.enabled !== false))) {
        return { status: 400, data: { error: "Cannot remove the last active Owner / Admin." } };
      }
      await store.setVal("approved_users", nextList);
      const sessions = (await store.getVal("sessions", {})) || {};
      for (const [k, s] of Object.entries(sessions)) {
        if (s?.userId === extraPart) delete sessions[k];
      }
      await store.setVal("sessions", sessions);
      return { status: 200, data: { ok: true } };
    }
  }

  // 8. Admin Bot Config Refresh / Token Update (Requires `manage_users`)
  if (subRoute === "bot-config" && m === "POST") {
    const auth = await resolveAuthenticatedUser(store, { headers, url }, fetchImpl);
    if (!auth.authenticated || !userHasPermission(auth.user, "manage_users")) {
      return { status: 403, data: { error: "Access & Permissions Admin privilege required." } };
    }
    const { cfg } = await loadAndSyncAuthState(store, fetchImpl);
    const nextToken = String(body.botToken || cfg.botToken || "").trim();
    if (!nextToken) {
      return { status: 400, data: { error: "Bot Token is required." } };
    }
    try {
      const me = await telegramApiCall(nextToken, "getMe", null, fetchImpl);
      if (!me?.ok) {
        return { status: 400, data: { error: me?.description || "Invalid Telegram Bot Token." } };
      }
      const updatedCfg = {
        ...cfg,
        botToken: nextToken,
        botUsername: me.result?.username || cfg.botUsername || null,
        botFirstName: me.result?.first_name || cfg.botFirstName || null,
        updatedAt: new Date().toISOString(),
      };
      await store.setVal("config", updatedCfg);
      return {
        status: 200,
        data: {
          ok: true,
          botUsername: updatedCfg.botUsername,
          botFirstName: updatedCfg.botFirstName,
        },
      };
    } catch (err) {
      return { status: 500, data: { error: `Telegram API error: ${err.message}` } };
    }
  }

  return { status: 404, data: { error: "Auth endpoint not found." } };
}
