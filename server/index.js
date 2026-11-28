import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ensureDefaultSessions,
  listSessions,
  getSession,
  saveSessionState,
  createSession,
  resetSessionToSeed,
  recordLedgerSnapshot,
  getLedgerHistory,
  logActivity,
  getActivityLog,
  rollbackSession,
  getAuthValue,
  setAuthValue,
} from "./db.js";
import {
  evaluateSimulation,
  advanceSimulationTime,
  runBudgetAndDividendUpdater,
  addDaysToSimDate,
  upsertPoliticalPartyInState,
  deletePoliticalPartyInState,
  executeSimulatedElectionInState,
  syncNationPostureToRulingParty,
  updateNewspaperInState,
  upsertCustomMapInState,
  deleteCustomMapInState,
  splitStateInSimulation,
  updateCustomStateClustersInSimulation,
  restoreRootStateInSimulation,
} from "./engine.js";
import {
  handleAuthRequest,
  authorizeApiMutation,
} from "./telegramAuthEngine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());
app.use(express.json({ limit: "50mb" }));

const sqliteAuthStore = {
  getVal: (key, fallback = null) => getAuthValue(key, fallback),
  setVal: (key, val) => setAuthValue(key, val),
  env: process.env,
};

// --- APPROVED TELEGRAM 2FA & RBAC AUTHENTICATION ROUTES ---
const routeAuthHandler = async (req, res) => {
  try {
    const fullUrl = new URL(`${req.protocol}://${req.get("host") || "localhost"}${req.originalUrl}`);
    const out = await handleAuthRequest(sqliteAuthStore, {
      method: req.method,
      subRoute: req.params.subRoute,
      extraPart: req.params.extraPart ? decodeURIComponent(req.params.extraPart) : null,
      headers: req.headers,
      url: fullUrl,
      body: req.body || {},
    });
    return res.status(out.status).json(out.data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

app.all("/api/auth/:subRoute", routeAuthHandler);
app.all("/api/auth/:subRoute/:extraPart", routeAuthHandler);

// Enforce Public Read-Only Mode vs. Approved Telegram User RBAC Permissions on mutating API endpoints
app.use("/api", async (req, res, next) => {
  if (req.path.startsWith("/auth/")) {
    return next();
  }
  if (["POST", "PATCH", "DELETE", "PUT"].includes(req.method)) {
    try {
      const fullUrl = new URL(`${req.protocol}://${req.get("host") || "localhost"}${req.originalUrl}`);
      const check = await authorizeApiMutation(sqliteAuthStore, {
        method: req.method,
        pathname: req.originalUrl.split("?")[0],
        headers: req.headers,
        url: fullUrl,
        body: req.body || {},
      });
      if (!check.ok) {
        return res.status(check.status || 403).json({ error: check.error });
      }
      req.authUser = check.user;
      if (check.user && req.body && typeof req.body === "object") {
        req.body.actor = check.user.username
          ? `@${check.user.username}`
          : check.user.displayName || req.body.actor || "Authenticated User";
      }
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
  next();
});

ensureDefaultSessions();

const sessionCache = new Map();
const sseClients = new Map();
const liveTimers = new Map();
const lastClientTickMap = new Map();

function getCachedSession(sessionId) {
  if (!sessionCache.has(sessionId)) {
    const sess = getSession(sessionId);
    if (!sess) return null;
    evaluateSimulation(sess.state);
    sessionCache.set(sessionId, sess);
  }
  return sessionCache.get(sessionId);
}

function persistAndBroadcast(sessionId, actor, action, details = "", skipEvaluate = false) {
  const sess = sessionCache.get(sessionId);
  if (!sess) return;
  if (sess.state) {
    sess.state.version = (Number(sess.state.version) || 0) + 1;
    sess.state.lastModifiedAt = Date.now();
  }
  sess.updatedAt = new Date().toISOString();
  if (!skipEvaluate) {
    evaluateSimulation(sess.state);
  }
  setImmediate(() => {
    try {
      saveSessionState(sessionId, sess.state);
      if (action) {
        logActivity(sessionId, actor || "Director", action, details);
      }
    } catch (e) {
      console.error("Background persistence error:", e);
    }
  });
  broadcastSessionUpdate(sessionId, {
    type: "STATE_UPDATED",
    actor: actor || "Director",
    action,
    details,
    timestamp: new Date().toISOString(),
  });
}

function broadcastSessionUpdate(sessionId, payload) {
  const clients = sseClients.get(sessionId);
  if (!clients || clients.size === 0) return;
  const msg = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(msg);
    } catch {
      clients.delete(res);
    }
  }
}

function syncLiveTimer(sessionId) {
  const sess = getCachedSession(sessionId);
  if (!sess) return;
  const tm = sess.state.timeManager;

  if (liveTimers.has(sessionId)) {
    clearInterval(liveTimers.get(sessionId));
    liveTimers.delete(sessionId);
  }

  if (tm && tm.isLive) {
    const timer = setInterval(() => {
      const currentSess = getCachedSession(sessionId);
      if (!currentSess || !currentSess.state.timeManager?.isLive) {
        clearInterval(timer);
        liveTimers.delete(sessionId);
        return;
      }
      const lastClientTick = lastClientTickMap.get(sessionId) || 0;
      if (Date.now() - lastClientTick < 4500) {
        return;
      }
      const rawSpeed = Number(currentSess.state.timeManager.intervalDaysPerHour);
      const speedVal = Number.isFinite(rawSpeed) && rawSpeed > 0 ? rawSpeed : 90;
      const daysToAdd = speedVal / 60;
      const { quartersCrossed } = advanceSimulationTime(currentSess.state, daysToAdd);
      if (quartersCrossed > 0) {
        recordLedgerSnapshot(sessionId, currentSess.state);
      }
      persistAndBroadcast(
        sessionId,
        "Auto-Clock",
        quartersCrossed > 0
          ? `Quarterly Settlement Executed (Q${currentSess.state.timeManager.quarterNumber})`
          : `Timer Tick (+${daysToAdd < 0.1 ? daysToAdd.toFixed(4) : daysToAdd.toFixed(2)}d)`,
        `Date: ${currentSess.state.timeManager.crisisDate}`
      );
    }, 3000);
    liveTimers.set(sessionId, timer);
  }
}

// --- API ROUTES ---

app.get("/api/sessions", (req, res) => {
  res.json({ sessions: listSessions() });
});

app.post("/api/sessions", (req, res) => {
  const { name, description, customState, actor } = req.body;
  if (!name) {
    return res.status(400).json({ error: "Session name is required" });
  }
  const id =
    req.body.id ||
    `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`;
  const created = createSession({
    id,
    name,
    description,
    scenarioType: "usa",
    customState,
  });
  sessionCache.set(id, created);
  if (actor) {
    logActivity(id, actor, "Created Scenario", name);
  }
  res.json({ session: created });
});

app.get("/api/sessions/:id", (req, res) => {
  const sess = getCachedSession(req.params.id);
  if (!sess) {
    return res.status(404).json({ error: "Session not found" });
  }
  res.json({
    session: sess,
    ledgerHistory: getLedgerHistory(req.params.id),
    activityLog: getActivityLog(req.params.id, 60),
  });
});

app.post("/api/sessions/:id/reset", (req, res) => {
  const id = req.params.id;
  if (liveTimers.has(id)) {
    clearInterval(liveTimers.get(id));
    liveTimers.delete(id);
  }
  const fresh = resetSessionToSeed(id);
  if (!fresh) {
    return res.status(404).json({ error: "Session not found" });
  }
  sessionCache.set(id, fresh);
  broadcastSessionUpdate(id, {
    type: "STATE_UPDATED",
    actor: req.body?.actor || "Director",
    action: "Reset Scenario",
    timestamp: new Date().toISOString(),
  });
  res.json({
    session: fresh,
    ledgerHistory: getLedgerHistory(id),
    activityLog: getActivityLog(id, 60),
  });
});

app.post("/api/sessions/:id/rollback", (req, res) => {
  const id = req.params.id;
  const { targetQuarter, targetId, actor } = req.body || {};
  try {
    const rolled = rollbackSession(id, targetQuarter, targetId);
    sessionCache.set(id, rolled);
    broadcastSessionUpdate(id, {
      type: "STATE_UPDATED",
      actor: actor || "Director",
      action: "Simulation Rollback",
      details: `Rolled back to Quarter ${rolled.rolledBackTo} (${rolled.crisisDate})`,
      timestamp: new Date().toISOString(),
    });
    res.json({
      ok: true,
      session: rolled,
      ledgerHistory: getLedgerHistory(id),
      activityLog: getActivityLog(id, 60),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/api/sessions/:id/ledger", (req, res) => {
  res.json({ ledgerHistory: getLedgerHistory(req.params.id) });
});

app.get("/api/sessions/:id/activity", (req, res) => {
  const limit = Math.min(200, parseInt(req.query.limit, 10) || 60);
  res.json({ activityLog: getActivityLog(req.params.id, limit) });
});

app.get("/api/sessions/:id/stream", (req, res) => {
  const id = req.params.id;
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  if (!sseClients.has(id)) {
    sseClients.set(id, new Set());
  }
  const clients = sseClients.get(id);
  clients.add(res);

  res.write(
    `data: ${JSON.stringify({
      type: "CONNECTED",
      onlineCount: clients.size,
    })}\n\n`
  );

  broadcastSessionUpdate(id, {
    type: "PRESENCE",
    onlineCount: clients.size,
  });

  req.on("close", () => {
    clients.delete(res);
    broadcastSessionUpdate(id, {
      type: "PRESENCE",
      onlineCount: clients.size,
    });
  });
});

app.post("/api/sessions/:id/time", (req, res) => {
  const id = req.params.id;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  const {
    command,
    daysToAdd,
    isLive,
    intervalDaysPerHour,
    crisisStartDate,
    actor,
  } = req.body;

  const tm = sess.state.timeManager;
  let actionDesc = "Updated Time Manager";
  let toastMessage = null;

  if (command === "LOAD") {
    if (tm.liveStatus === "VIRGIN") {
      tm.crisisDate = tm.crisisStartDate || "2025-01-01";
    }
    tm.isLive = true;
    tm.liveStatus = "TRUE";
    syncLiveTimer(id);
    toastMessage = "Auto-Clock started.";
    actionDesc = "Started Auto-Clock";
  } else if (command === "LOCK") {
    tm.isLive = false;
    tm.liveStatus = "FALSE";
    syncLiveTimer(id);
    toastMessage = "Auto-Clock paused.";
    actionDesc = "Paused Auto-Clock";
  } else if (command === "RESET_TIMER") {
    tm.isLive = false;
    tm.liveStatus = "VIRGIN";
    syncLiveTimer(id);
    const startStr = tm.crisisStartDate || "2025-01-01";
    tm.crisisDate = startStr;
    tm.fractionalDays = 0;
    tm.nextPaymentDate = addDaysToSimDate(startStr, 90);
    toastMessage = "Time Manager reset to start date.";
    actionDesc = "Reset Time Manager";
  } else if (command === "TIMER_TICK") {
    lastClientTickMap.set(id, Date.now());
    const rawSpeed = Number(tm.intervalDaysPerHour);
    const speedVal = Number.isFinite(rawSpeed) && rawSpeed > 0 ? rawSpeed : 90;
    const d = speedVal / 60;
    const { quartersCrossed } = advanceSimulationTime(sess.state, d);
    if (quartersCrossed > 0) {
      recordLedgerSnapshot(id, sess.state);
    }
    actionDesc =
      quartersCrossed > 0
        ? `Auto-Clock Quarterly Settlement (Q${sess.state.timeManager.quarterNumber})`
        : `Timer Tick (+${d < 0.1 ? d.toFixed(4) : d.toFixed(2)} days)`;
  } else if (command === "NUEVO_GDP_MANAGER") {
    tm.nextPaymentDate = addDaysToSimDate(tm.nextPaymentDate || "2025-04-01", 90);
    runBudgetAndDividendUpdater(sess.state);
    recordLedgerSnapshot(id, sess.state);
    toastMessage = "Quarterly budget & macroeconomic settlement executed!";
    actionDesc = "Quarterly Settlement Executed";
  } else if (command === "SET_START_DATE") {
    const startDate = crisisStartDate || req.body.startDate || "2025-01-01";
    tm.crisisStartDate = startDate;
    tm.crisisDate = startDate;
    tm.fractionalDays = 0;
    tm.nextPaymentDate = addDaysToSimDate(startDate, 90);
    tm.quarterNumber = 1;
    tm.daysElapsed = 0;
    toastMessage = `Start date set to ${startDate}`;
    actionDesc = `Set Start Date to ${startDate}`;
  }

  if (crisisStartDate !== undefined && command !== "SET_START_DATE") {
    tm.crisisStartDate = crisisStartDate;
  }

  if (intervalDaysPerHour !== undefined) {
    const parsedSpeed = Number(intervalDaysPerHour);
    if (Number.isFinite(parsedSpeed) && parsedSpeed > 0) {
      tm.intervalDaysPerHour = parsedSpeed;
      toastMessage = `Auto-clock speed set to ${parsedSpeed} days/hr`;
      actionDesc = `Set Auto-Clock Speed to ${parsedSpeed} d/hr`;
    }
  }

  if (isLive !== undefined && !command) {
    tm.isLive = Boolean(isLive);
    tm.liveStatus = isLive ? "TRUE" : "FALSE";
    syncLiveTimer(id);
  }

  if (daysToAdd && Number(daysToAdd) !== 0) {
    const d = Number(daysToAdd);
    const { quartersCrossed } = advanceSimulationTime(sess.state, d);
    if (quartersCrossed > 0) {
      recordLedgerSnapshot(id, sess.state);
    }
    actionDesc =
      quartersCrossed > 0
        ? `Advanced +${d} days — Quarter Q${sess.state.timeManager.quarterNumber} Settled`
        : `Advanced +${d} days (${sess.state.timeManager.crisisDate})`;
  } else {
    evaluateSimulation(sess.state);
  }

  persistAndBroadcast(id, actor, actionDesc, `Date: ${sess.state.timeManager.crisisDate}`);
  res.json({
    session: sess,
    toastMessage,
    ledgerHistory: getLedgerHistory(id),
    activityLog: getActivityLog(id, 60),
  });
});

app.patch("/api/sessions/:id/nations/:nationId", (req, res) => {
  const { id, nationId } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  const nation = sess.state.nations.find((n) => n.id === nationId) || sess.state.nations[0];
  if (!nation) return res.status(404).json({ error: "Nation not found" });

  const { actor, ...updates } = req.body;
  const allowedFields = [
    "name",
    "consumerSentiment",
    "kFactorScaler",
    "workingPops",
    "literacyRate",
    "urbanisationIndex",
    "infrastructureEfficiency",
    "racialEqualityIndex",
    "crimeControlIndex",
    "rulingParty",
    "enactedPolicies",
    "startingBaseline",
    "federalCooperativity",
    "diplomaticExpenses",
    "treasuryBalance",
    "publicDebt",
    "specializedIndustry",
    "crimePolicy",
    "healthcarePolicy",
    "highImmigration",
    "incomeTaxOverride",
    "salesTaxOverride",
    "corporateTaxOverride",
    "capitalGainsTaxOverride",
    "workerShareOverride",
    "budgetPercentOverride",
    "baseTaxLevel",
    "taxDistributionMode",
    "socialPolicies",
    "governmentFatigue",
    "equalityDrift",
    "centralBankRate",
    "freightDelayFriction",
    "cumulativeGrowthFactor",
  ];

  const prevRulingParty = nation.rulingParty;
  const changedKeys = [];
  for (const key of allowedFields) {
    if (updates[key] !== undefined) {
      nation[key] = updates[key];
      changedKeys.push(key);
    }
  }
  if (updates.rulingParty && updates.rulingParty !== prevRulingParty && updates.governmentFatigue === undefined) {
    nation.governmentFatigue = 0;
  }
  syncNationPostureToRulingParty(sess.state, nation, updates);

  persistAndBroadcast(
    id,
    actor,
    `Updated ${nation.name} Policy`,
    `Modified: ${changedKeys.join(", ")}`
  );

  res.json({
    session: sess,
    activityLog: getActivityLog(id, 60),
  });
});

app.post("/api/sessions/:id/parties", (req, res) => {
  const { id } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const { actor, ...payload } = req.body || {};
    const partyObj = upsertPoliticalPartyInState(sess.state, payload);
    persistAndBroadcast(
      id,
      actor,
      `Configured Party: ${partyObj.name}`,
      `Base Tax ${(partyObj.baseTaxLevel * 100).toFixed(0)}%, Bell Mode P${Math.round(partyObj.taxDistributionMode * 100)}`
    );
    res.json({ session: sess, party: partyObj, activityLog: getActivityLog(id, 60) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch("/api/sessions/:id/parties/:partyName", (req, res) => {
  const { id, partyName } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const { actor, ...payload } = req.body || {};
    const partyObj = upsertPoliticalPartyInState(sess.state, payload, decodeURIComponent(partyName));
    persistAndBroadcast(
      id,
      actor,
      `Updated Party Platform: ${partyObj.name}`,
      `Base Tax ${(partyObj.baseTaxLevel * 100).toFixed(0)}%, Bell Mode P${Math.round(partyObj.taxDistributionMode * 100)}`
    );
    res.json({ session: sess, party: partyObj, activityLog: getActivityLog(id, 60) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete("/api/sessions/:id/parties/:partyName", (req, res) => {
  const { id, partyName } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const decoded = decodeURIComponent(partyName);
    deletePoliticalPartyInState(sess.state, decoded);
    persistAndBroadcast(id, req.body?.actor, `Dissolved Party: ${decoded}`, "");
    res.json({ session: sess, activityLog: getActivityLog(id, 60) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/sessions/:id/elections", (req, res) => {
  const { id } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const {
      inaugurateWinner = false,
      electionType = "Snap Election",
      resetCycleFromToday = false,
      scheduleOnly = false,
      schedule,
      actor,
    } = req.body || {};

    if (schedule) {
      sess.state.electionSchedule = {
        ...(sess.state.electionSchedule || {}),
        enabled: schedule.enabled !== undefined ? Boolean(schedule.enabled) : true,
        nextElectionDate: schedule.nextElectionDate || sess.state.electionSchedule?.nextElectionDate || "2028-11-07",
        cycleYears: Math.max(1, Math.min(20, Number(schedule.cycleYears ?? sess.state.electionSchedule?.cycleYears ?? 4))),
        autoInaugurate: schedule.autoInaugurate !== undefined ? Boolean(schedule.autoInaugurate) : true,
        midtermEnabled:
          schedule.midtermEnabled !== undefined
            ? Boolean(schedule.midtermEnabled)
            : sess.state.electionSchedule?.midtermEnabled ?? true,
        nextMidtermDate:
          schedule.nextMidtermDate || sess.state.electionSchedule?.nextMidtermDate || "2026-11-03",
      };
    }

    if (scheduleOnly) {
      persistAndBroadcast(
        id,
        actor,
        "Updated Election Schedule",
        `Next: ${sess.state.electionSchedule?.nextElectionDate} (${sess.state.electionSchedule?.cycleYears}y cycle)`
      );
      return res.json({
        session: sess,
        toastMessage: `Election schedule saved (Next: ${sess.state.electionSchedule?.nextElectionDate}).`,
        activityLog: getActivityLog(id, 60),
      });
    }

    const { record } = executeSimulatedElectionInState(sess.state, {
      inaugurateWinner,
      electionType,
      resetCycleFromToday,
    });
    const isMidterm = electionType === "Midterm Congressional Election";
    const summaryLabel = isMidterm
      ? `${record.congress?.house?.leaderParty || record.winner} leads House (${record.congress?.house?.standings?.[0]?.seats || 0}/435)`
      : `${record.winner} wins ${record.winnerEv} Electoral Votes (${record.winnerPollPct}% Vote)`;
    persistAndBroadcast(
      id,
      actor,
      `${electionType}: ${summaryLabel}`,
      inaugurateWinner && !isMidterm
        ? `Inaugurated ${record.winner} (fatigue reset on party change)`
        : "Congress & Electoral tally certified"
    );
    res.json({
      session: sess,
      electionRecord: record,
      toastMessage: `${electionType}: ${summaryLabel}.`,
      activityLog: getActivityLog(id, 60),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch("/api/sessions/:id/nations/:nationId/market", (req, res) => {
  const { id, nationId } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  const nation = sess.state.nations.find((n) => n.id === nationId) || sess.state.nations[0];
  if (!nation) return res.status(404).json({ error: "Nation not found" });

  const { goodName, updates, bulkUpdate, actor } = req.body;

  if (bulkUpdate) {
    const sectorGoodSet = new Set(
      (sess.state.goodsCatalog || [])
        .filter((g) => !bulkUpdate.sector || g.sector === bulkUpdate.sector)
        .map((g) => g.name)
    );
    for (const m of nation.market) {
      if (sectorGoodSet.has(m.goodName)) {
        if (bulkUpdate.importTariffRate !== undefined) {
          m.importTariffRate = Number(bulkUpdate.importTariffRate);
        }
        if (bulkUpdate.exportTariffRate !== undefined) {
          m.exportTariffRate = Number(bulkUpdate.exportTariffRate);
        }
        if (bulkUpdate.ddMultiplier !== undefined) {
          m.ddMultiplier = Number(bulkUpdate.ddMultiplier);
        }
        if (bulkUpdate.hype !== undefined) {
          m.hype = Number(bulkUpdate.hype);
        }
      }
    }
    persistAndBroadcast(
      id,
      actor,
      `Bulk Market Policy in ${nation.name}`,
      bulkUpdate.sector || "All Sectors"
    );
  } else if (goodName && updates) {
    let mItem = nation.market.find((m) => m.goodName === goodName);
    if (!mItem) {
      mItem = {
        goodName,
        hype: 50,
        ddMultiplier: 1.0,
        exportTariffRate: 0,
        importTariffRate: 0,
        illegal: false,
      };
      nation.market.push(mItem);
    }
    for (const k of [
      "hype",
      "ddMultiplier",
      "exportTariffRate",
      "importTariffRate",
      "illegal",
    ]) {
      if (updates[k] !== undefined) {
        mItem[k] = updates[k];
      }
    }
    persistAndBroadcast(
      id,
      actor,
      `Adjusted ${goodName} Market (${nation.name})`,
      JSON.stringify(updates)
    );
  }

  res.json({ session: sess, activityLog: getActivityLog(id, 60) });
});

app.patch("/api/sessions/:id/companion", (req, res) => {
  const { id } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  const { techEraName, unlocked, sectorName, sentiment, kFactorBonus, goodName, inputs, actor } =
    req.body;

  let desc = "Updated Companion Settings";
  if (techEraName !== undefined) {
    const era = sess.state.techEras.find((e) => e.name === techEraName);
    if (era) {
      era.unlocked = Boolean(unlocked);
      desc = `${era.unlocked ? "Unlocked" : "Locked"} Tech Era: ${techEraName}`;
    }
  }

  if (sectorName !== undefined) {
    const sec = sess.state.sectorsConfig.find((s) => s.name === sectorName);
    if (sec) {
      if (sentiment !== undefined) sec.sentiment = Number(sentiment);
      if (kFactorBonus !== undefined) sec.kFactorBonus = Number(kFactorBonus);
      desc = `Updated Sector ${sectorName}`;
    }
  }

  if (goodName !== undefined && Array.isArray(inputs)) {
    const g = sess.state.goodsCatalog.find((x) => x.name === goodName);
    if (g) {
      g.inputs = inputs;
      desc = `Updated Production Inputs for ${goodName}`;
    }
  }

  persistAndBroadcast(id, actor, desc, "");
  res.json({ session: sess, activityLog: getActivityLog(id, 60) });
});

app.patch("/api/sessions/:id/newspaper", (req, res) => {
  const { id } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const { actor, ...payload } = req.body || {};
    const newspaper = updateNewspaperInState(sess.state, payload, actor || "Editor");
    const desc =
      payload.action === "reset_to_auto"
        ? "Reverted Front-Page Lead to Auto-Wire"
        : `Published Front-Page Gazette (${newspaper.mode === "custom" ? "Custom Headline" : "Figures / Masthead"})`;
    persistAndBroadcast(id, actor, desc, newspaper.leadHeadline || "");
    res.json({
      session: sess,
      newspaper,
      newspaperDispatch: sess.state.newspaperDispatch,
      activityLog: getActivityLog(id, 60),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/sessions/:id/maps", (req, res) => {
  const { id } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const { actor, ...payload } = req.body || {};
    const savedMap = upsertCustomMapInState(sess.state, payload, null, actor || "Cartographer");
    persistAndBroadcast(id, actor, `Created Atlas Map: ${savedMap.title}`, `Mode: ${savedMap.dataMode}`);
    res.json({ session: sess, map: savedMap, activityLog: getActivityLog(id, 60) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch("/api/sessions/:id/maps/:mapId", (req, res) => {
  const { id, mapId } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const { actor, ...payload } = req.body || {};
    const savedMap = upsertCustomMapInState(
      sess.state,
      payload,
      decodeURIComponent(mapId),
      actor || "Cartographer"
    );
    persistAndBroadcast(id, actor, `Updated Atlas Map: ${savedMap.title}`, `Mode: ${savedMap.dataMode}`);
    res.json({ session: sess, map: savedMap, activityLog: getActivityLog(id, 60) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete("/api/sessions/:id/maps/:mapId", (req, res) => {
  const { id, mapId } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const decoded = decodeURIComponent(mapId);
    deleteCustomMapInState(sess.state, decoded);
    persistAndBroadcast(id, req.body?.actor, `Deleted Custom Map: ${decoded}`, "");
    res.json({ session: sess, activityLog: getActivityLog(id, 60) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/sessions/:id/custom-states/split", (req, res) => {
  const { id } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const { actor, ...payload } = req.body || {};
    const out = splitStateInSimulation(sess.state, payload, actor || "Cartographer");
    persistAndBroadcast(
      id,
      actor,
      `Split ${payload.parentStateName} into ${out.created[0].name} & ${out.created[1].name}`,
      `${out.created[0].code} / ${out.created[1].code}`
    );
    res.json({
      session: sess,
      created: out.created,
      customStates: out.customStates,
      activityLog: getActivityLog(id, 60),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch("/api/sessions/:id/custom-states/:stateId", (req, res) => {
  const { id, stateId } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const { actor, ...payload } = req.body || {};
    const updated = updateCustomStateClustersInSimulation(
      sess.state,
      decodeURIComponent(stateId),
      payload,
      actor || "Cartographer"
    );
    persistAndBroadcast(
      id,
      actor,
      `Configured Clusters for ${updated.name}`,
      `${updated.serviceClusters?.length || 0} service, ${updated.resourceBasins?.length || 0} resource`
    );
    res.json({ session: sess, customState: updated, activityLog: getActivityLog(id, 60) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete("/api/sessions/:id/custom-states/:rootStateName", (req, res) => {
  const { id, rootStateName } = req.params;
  const sess = getCachedSession(id);
  if (!sess) return res.status(404).json({ error: "Session not found" });

  try {
    const decoded = decodeURIComponent(rootStateName);
    const restored = restoreRootStateInSimulation(sess.state, decoded);
    persistAndBroadcast(id, req.body?.actor, `Restored Original State: ${restored}`, "");
    res.json({ session: sess, restoredRoot: restored, activityLog: getActivityLog(id, 60) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "..", "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(
      `Imperium United States Macroeconomic Simulator running at http://localhost:${PORT}`
    );
  });
}

startServer();
