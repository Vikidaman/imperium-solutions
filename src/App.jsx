import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import {
  Globe2,
  GitBranch,
  Clock,
  FastForward,
  Play,
  Pause,
  Radio,
  Calendar,
  RotateCcw,
  Eye,
  ShieldCheck,
  Lock,
  LogOut,
  Vote,
  Users,
  Newspaper,
} from "lucide-react";
import InteractiveWorldMap from "./components/InteractiveWorldMap";
import DirectorLoginPortal from "./components/DirectorLoginPortal";
import { computeTaxRatesFromPosture } from "../server/simplifiedSeedConfig";
import { ROLE_PRESETS, userHasPermission } from "./data/authRolesConfig";

const AdminAccessModal = lazy(() => import("./components/AdminAccessModal"));
const NewspaperFrontPageView = lazy(() => import("./components/NewspaperFrontPageView"));

const MarketsAndTechView = lazy(() => import("./components/MarketsAndTechView"));
const LedgerAndTimeView = lazy(() => import("./components/LedgerAndTimeView"));
const PoliticalPartiesAndElectionsView = lazy(() =>
  import("./components/PoliticalPartiesAndElectionsView")
);

function detectPrivatePortalRoute() {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  const queryKey =
    params.get("access") || params.get("key") || params.get("portal") || params.get("director");
  const pathMatch = window.location.pathname.includes("director");
  return (
    queryKey === "director" ||
    queryKey === "true" ||
    queryKey === "private" ||
    pathMatch
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-900 border border-amber-500/40 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 mx-auto flex items-center justify-center font-bold text-xl">
              !
            </div>
            <h2 className="text-base font-bold text-white">Simulation Module Notice</h2>
            <p className="text-xs text-slate-400">
              {this.state.error?.message || "Module encountered an unexpected issue."}
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Reload Simulator
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [showLoginPortal, setShowLoginPortal] = useState(() =>
    detectPrivatePortalRoute()
  );
  const [directorToken, setDirectorToken] = useState(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("imperium_director_2fa_token") || "";
  });
  const [isDirector, setIsDirector] = useState(false);
  const [authUser, setAuthUser] = useState(null);
  const [showAdminAccessModal, setShowAdminAccessModal] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const isReadOnly = !isDirector;
  const hasPerm = useCallback(
    (permKey) => Boolean(isDirector && userHasPermission(authUser, permKey)),
    [isDirector, authUser]
  );
  const canEditTime = hasPerm("manage_time_ledger");
  const canEditFiscal = hasPerm("manage_fiscal_monetary");
  const canEditHeadlines = hasPerm("edit_headlines");
  const canManageMaps = hasPerm("manage_maps");
  const canEditParties = hasPerm("manage_parties");
  const canEditElections = hasPerm("manage_elections");
  const canEditMarkets = hasPerm("manage_markets_tech");
  const canManageUsers = hasPerm("manage_users");
  const [activeSessionId, setActiveSessionId] = useState("interstellar-default");
  const [sessionData, setSessionData] = useState(null);
  const [ledgerHistory, setLedgerHistory] = useState([]);
  const [activityLog, setActivityLog] = useState([]);
  const [activeTab, setActiveTab] = useState("home");
  const [atlasInitialMapId, setAtlasInitialMapId] = useState("electoral_cnn");
  const [marketsSubTab, setMarketsSubTab] = useState("supplychain");
  const [partiesSubTab, setPartiesSubTab] = useState("elections");
  const [focusedElectionState, setFocusedElectionState] = useState(null);
  const [actorName, setActorName] = useState("Director");
  const [headerSpeedInput, setHeaderSpeedInput] = useState("90");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const lastMutationTimeRef = useRef(0);
  const mutationInFlightRef = useRef(0);
  const stateVersionRef = useRef(0);
  const partySaveChainRef = useRef(Promise.resolve());
  const partySaveSeqRef = useRef(0);

  const handleJumpToTab = useCallback((tabId) => {
    if (tabId === "markets") setMarketsSubTab("supplychain");
    if (tabId === "parties") {
      setPartiesSubTab("elections");
      setFocusedElectionState(null);
    }
    setActiveTab(tabId);
  }, []);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  // Verify saved 2FA session token on load
  const refreshAuthStatus = useCallback(() => {
    if (!directorToken) {
      setIsDirector(false);
      setAuthUser(null);
      setAuthChecking(false);
      return;
    }
    fetch(`/api/auth/status?token=${encodeURIComponent(directorToken)}`, {
      headers: { "X-Director-Key": directorToken },
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.authenticated && data.user) {
          setIsDirector(true);
          setAuthUser(data.user);
          setShowLoginPortal(false);
          if (data.username) setActorName(data.username);
        } else {
          localStorage.removeItem("imperium_director_2fa_token");
          setDirectorToken("");
          setIsDirector(false);
          setAuthUser(null);
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecking(false));
  }, [directorToken]);

  useEffect(() => {
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  const handleDirectorLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Director-Key": directorToken,
        },
      });
    } catch {
      // ignore
    }
    localStorage.removeItem("imperium_director_2fa_token");
    setDirectorToken("");
    setIsDirector(false);
    setAuthUser(null);
    setShowAdminAccessModal(false);
    setShowLoginPortal(detectPrivatePortalRoute());
    showToast("Signed out of Telegram 2FA session.");
  };

  const getMutationHeaders = useCallback(() => {
    return {
      "Content-Type": "application/json",
      ...(isDirector && directorToken
        ? { "X-Director-Key": directorToken }
        : {}),
    };
  }, [isDirector, directorToken]);

  const guardReadOnly = useCallback(
    (requiredPerm = null) => {
      if (isReadOnly) {
        showToast("Public View (Read-Only): Sign in via Approved Telegram 2FA to make changes.");
        return true;
      }
      const allowed = Array.isArray(requiredPerm)
        ? requiredPerm.some((p) => hasPerm(p))
        : requiredPerm
        ? hasPerm(requiredPerm)
        : true;
      if (!allowed) {
        showToast("Permission Denied: Your Telegram role does not have access to this action.");
        return true;
      }
      return false;
    },
    [isReadOnly, hasPerm, showToast]
  );

  const fetchSessionDetail = useCallback(async (id, isBackgroundPoll = false) => {
    const fetchStartedAt = Date.now();
    try {
      const res = await fetch(`/api/sessions/${id}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();

      if (
        isBackgroundPoll &&
        (mutationInFlightRef.current > 0 ||
          fetchStartedAt < lastMutationTimeRef.current ||
          Date.now() - lastMutationTimeRef.current < 8000)
      ) {
        return;
      }

      const incomingVersion = Number(data.session?.state?.version) || 0;
      if (
        isBackgroundPoll &&
        incomingVersion > 0 &&
        stateVersionRef.current > 0 &&
        incomingVersion < stateVersionRef.current
      ) {
        return;
      }
      if (incomingVersion > stateVersionRef.current) {
        stateVersionRef.current = incomingVersion;
      }

      setSessionData(data.session);
      setLedgerHistory(data.ledgerHistory || []);
      setActivityLog(data.activityLog || []);
      setLoading(false);
    } catch (e) {
      console.error("Failed to load session detail", e);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    stateVersionRef.current = 0;
    fetchSessionDetail(activeSessionId, false);

    const es = new EventSource(`/api/sessions/${activeSessionId}/stream`);
    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === "STATE_UPDATED") {
          if (
            mutationInFlightRef.current === 0 &&
            Date.now() - lastMutationTimeRef.current > 8000
          ) {
            fetchSessionDetail(activeSessionId, true);
          }
          if (payload.action) {
            showToast(`${payload.actor}: ${payload.action}`);
          }
        }
      } catch {
        // ignore parse errors
      }
    };

    const pollInterval = setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) {
        if (
          mutationInFlightRef.current === 0 &&
          Date.now() - lastMutationTimeRef.current > 8000
        ) {
          fetchSessionDetail(activeSessionId, true);
        }
      }
    }, 6000);

    return () => {
      es.close();
      clearInterval(pollInterval);
    };
  }, [activeSessionId, fetchSessionDetail, showToast]);

  const handleTimeAction = async (body) => {
    if (guardReadOnly("manage_time_ledger")) return;
    const isAutoTick = body.command === "TIMER_TICK";
    if (
      isAutoTick &&
      (mutationInFlightRef.current > 0 || Date.now() - lastMutationTimeRef.current < 2500)
    ) {
      return;
    }

    const requestStartedAt = Date.now();
    if (!isAutoTick) {
      lastMutationTimeRef.current = requestStartedAt;
      mutationInFlightRef.current += 1;
    }

    if (body.command === "LOAD" || body.command === "LOCK") {
      const nextLive = body.command === "LOAD";
      setSessionData((prev) => {
        if (!prev?.state?.timeManager) return prev;
        return {
          ...prev,
          state: {
            ...prev.state,
            timeManager: {
              ...prev.state.timeManager,
              isLive: nextLive,
              liveStatus: nextLive ? "TRUE" : "FALSE",
            },
          },
        };
      });
    }

    try {
      const res = await fetch(`/api/sessions/${activeSessionId}/time`, {
        method: "POST",
        headers: getMutationHeaders(),
        body: JSON.stringify({ ...body, actor: actorName }),
      });
      if (res.ok) {
        const data = await res.json();
        if (
          isAutoTick &&
          (mutationInFlightRef.current > 0 || requestStartedAt < lastMutationTimeRef.current)
        ) {
          return;
        }
        const nextVer = Number(data.session?.state?.version) || 0;
        if (isAutoTick && stateVersionRef.current > 0 && nextVer > 0 && nextVer < stateVersionRef.current) {
          return;
        }
        if (nextVer > stateVersionRef.current) {
          stateVersionRef.current = nextVer;
        }
        if (!isAutoTick) {
          lastMutationTimeRef.current = Date.now();
        }
        setSessionData(data.session);
        setLedgerHistory(data.ledgerHistory || []);
        setActivityLog(data.activityLog || []);
        if (data.toastMessage) {
          showToast(data.toastMessage);
        }
      }
    } catch (err) {
      console.error("Time action error:", err);
    } finally {
      if (!isAutoTick) {
        mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
      }
    }
  };

  useEffect(() => {
    const srvSpeed = sessionData?.state?.timeManager?.intervalDaysPerHour;
    if (srvSpeed !== undefined && srvSpeed !== null) {
      setHeaderSpeedInput(String(srvSpeed));
    }
  }, [sessionData?.state?.timeManager?.intervalDaysPerHour]);

  useEffect(() => {
    const isLive = sessionData?.state?.timeManager?.isLive;
    if (!isLive || !canEditTime) return;

    let inFlight = false;
    const interval = setInterval(async () => {
      if (
        inFlight ||
        mutationInFlightRef.current > 0 ||
        Date.now() - lastMutationTimeRef.current < 2500
      ) {
        return;
      }
      inFlight = true;
      try {
        await handleTimeAction({ command: "TIMER_TICK" });
      } catch (err) {
        console.error("Auto tick error:", err);
      } finally {
        inFlight = false;
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [sessionData?.state?.timeManager?.isLive, canEditTime, activeSessionId]);

  const handleUpdateNation = async (nationId, updates) => {
    const needPerm =
      updates?.rulingParty !== undefined
        ? ["manage_parties", "manage_fiscal_monetary"]
        : "manage_fiscal_monetary";
    if (guardReadOnly(needPerm)) return;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(
        `/api/sessions/${activeSessionId}/nations/${nationId}`,
        {
          method: "PATCH",
          headers: getMutationHeaders(),
          body: JSON.stringify({ ...updates, actor: actorName }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        stateVersionRef.current = Math.max(
          stateVersionRef.current,
          Number(data.session?.state?.version) || 0
        );
        setSessionData(data.session);
        setActivityLog(data.activityLog || []);
      }
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleUpsertParty = (payload, originalPartyName = null) => {
    if (guardReadOnly("manage_parties")) return Promise.resolve();
    const mySeq = ++partySaveSeqRef.current;
    lastMutationTimeRef.current = Date.now();

    // Immediate optimistic sync so switching between Party Studio and Main Map reflects changes instantly
    const derivedRates = computeTaxRatesFromPosture(
      payload.baseTaxLevel ?? 0.24,
      payload.taxDistributionMode ?? 0.62
    );
    setSessionData((prev) => {
      if (!prev?.state) return prev;
      const prevParties = Array.isArray(prev.state.politicalParties)
        ? [...prev.state.politicalParties]
        : [];
      const lookupKey = originalPartyName || payload.name;
      const idx = prevParties.findIndex((p) => p.name === lookupKey);
      const existing = idx >= 0 ? prevParties[idx] : {};
      const nextParty = {
        ...existing,
        ...payload,
        baseTaxLevel: derivedRates.baseTaxLevel,
        taxDistributionMode: derivedRates.taxDistributionMode,
        incomeTaxPreference: derivedRates.incomeTax,
        corporateTaxRate: derivedRates.corporateTax,
        capitalGainsTaxRate: derivedRates.capitalGainsTax,
        salesTaxPreference: derivedRates.salesTax,
        defaultPolicies: payload.defaultPolicies
          ? structuredClone(payload.defaultPolicies)
          : existing.defaultPolicies,
        socialPolicies: payload.socialPolicies
          ? structuredClone(payload.socialPolicies)
          : existing.socialPolicies,
      };
      if (idx >= 0) prevParties[idx] = nextParty;
      else prevParties.push(nextParty);

      const prevUsa = prev.state.nations?.[0];
      let nextNations = prev.state.nations;
      if (
        prevUsa &&
        (payload.makeRulingParty ||
          (payload.syncRulingNation !== false &&
            (prevUsa.rulingParty === lookupKey || prevUsa.rulingParty === nextParty.name)))
      ) {
        const nextUsa = {
          ...prevUsa,
          rulingParty: nextParty.name,
          baseTaxLevel: derivedRates.baseTaxLevel,
          taxDistributionMode: derivedRates.taxDistributionMode,
          enactedPolicies: nextParty.defaultPolicies
            ? structuredClone(nextParty.defaultPolicies)
            : prevUsa.enactedPolicies,
          socialPolicies: nextParty.socialPolicies
            ? structuredClone(nextParty.socialPolicies)
            : prevUsa.socialPolicies,
          incomeTaxOverride: null,
          corporateTaxOverride: null,
          capitalGainsTaxOverride: null,
          salesTaxOverride: null,
          workerShareOverride: null,
          budgetPercentOverride: null,
          computed: {
            ...(prevUsa.computed || {}),
            baseTaxLevel: derivedRates.baseTaxLevel,
            taxDistributionMode: derivedRates.taxDistributionMode,
            incomeTax: derivedRates.incomeTax,
            corporateTax: derivedRates.corporateTax,
            capitalGainsTax: derivedRates.capitalGainsTax,
            salesTax: derivedRates.salesTax,
            enactedPolicies: nextParty.defaultPolicies
              ? structuredClone(nextParty.defaultPolicies)
              : prevUsa.computed?.enactedPolicies,
            socialPolicyEval: {
              ...(prevUsa.computed?.socialPolicyEval || {}),
              socialPolicies: nextParty.socialPolicies
                ? structuredClone(nextParty.socialPolicies)
                : prevUsa.computed?.socialPolicyEval?.socialPolicies,
            },
          },
        };
        nextNations = [nextUsa, ...(prev.state.nations || []).slice(1)];
      }

      return {
        ...prev,
        state: {
          ...prev.state,
          politicalParties: prevParties,
          nations: nextNations,
        },
      };
    });

    const url = originalPartyName
      ? `/api/sessions/${activeSessionId}/parties/${encodeURIComponent(originalPartyName)}`
      : `/api/sessions/${activeSessionId}/parties`;
    const method = originalPartyName ? "PATCH" : "POST";

    const runSave = async () => {
      mutationInFlightRef.current += 1;
      lastMutationTimeRef.current = Date.now();
      try {
        const res = await fetch(url, {
          method,
          headers: getMutationHeaders(),
          body: JSON.stringify({ ...payload, actor: actorName }),
        });
        if (res.ok) {
          const data = await res.json();
          lastMutationTimeRef.current = Date.now();
          stateVersionRef.current = Math.max(
            stateVersionRef.current,
            Number(data.session?.state?.version) || 0
          );
          if (mySeq === partySaveSeqRef.current) {
            setSessionData(data.session);
            setActivityLog(data.activityLog || []);
          }
          showToast(
            originalPartyName
              ? `Updated posture for ${payload.name}`
              : `Created political party: ${payload.name}`
          );
        } else {
          const err = await res.json().catch(() => ({}));
          showToast(err.error || "Failed to save political party");
        }
      } finally {
        mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
      }
    };

    const chained = partySaveChainRef.current.then(runSave, runSave);
    partySaveChainRef.current = chained.catch(() => {});
    return chained;
  };

  const handleDeleteParty = async (partyName) => {
    if (guardReadOnly("manage_parties")) return;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(
        `/api/sessions/${activeSessionId}/parties/${encodeURIComponent(partyName)}`,
        {
          method: "DELETE",
          headers: getMutationHeaders(),
          body: JSON.stringify({ actor: actorName }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        stateVersionRef.current = Math.max(
          stateVersionRef.current,
          Number(data.session?.state?.version) || 0
        );
        setSessionData(data.session);
        setActivityLog(data.activityLog || []);
        showToast(`Removed party: ${partyName}`);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Failed to delete party");
      }
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleRunElection = async ({
    inaugurateWinner = false,
    electionType = "Snap Election",
    resetCycleFromToday = false,
    scheduleOnly = false,
    schedule = null,
  } = {}) => {
    if (guardReadOnly("manage_elections")) return;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(`/api/sessions/${activeSessionId}/elections`, {
        method: "POST",
        headers: getMutationHeaders(),
        body: JSON.stringify({
          inaugurateWinner,
          electionType,
          resetCycleFromToday,
          scheduleOnly,
          schedule,
          actor: actorName,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        stateVersionRef.current = Math.max(
          stateVersionRef.current,
          Number(data.session?.state?.version) || 0
        );
        setSessionData(data.session);
        setActivityLog(data.activityLog || []);
        showToast(data.toastMessage || "National Election Certified");
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Failed to conduct election");
      }
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleUpdateMarket = async (nationId, payload) => {
    if (guardReadOnly("manage_markets_tech")) return;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(
        `/api/sessions/${activeSessionId}/nations/${nationId}/market`,
        {
          method: "PATCH",
          headers: getMutationHeaders(),
          body: JSON.stringify({ ...payload, actor: actorName }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        stateVersionRef.current = Math.max(
          stateVersionRef.current,
          Number(data.session?.state?.version) || 0
        );
        setSessionData(data.session);
        setActivityLog(data.activityLog || []);
      }
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleUpdateCompanion = async (payload) => {
    if (guardReadOnly("manage_markets_tech")) return;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(`/api/sessions/${activeSessionId}/companion`, {
        method: "PATCH",
        headers: getMutationHeaders(),
        body: JSON.stringify({ ...payload, actor: actorName }),
      });
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        stateVersionRef.current = Math.max(
          stateVersionRef.current,
          Number(data.session?.state?.version) || 0
        );
        setSessionData(data.session);
        setActivityLog(data.activityLog || []);
      }
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleResetScenario = async () => {
    if (guardReadOnly("manage_time_ledger")) return;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(`/api/sessions/${activeSessionId}/reset`, {
        method: "POST",
        headers: getMutationHeaders(),
        body: JSON.stringify({ actor: actorName }),
      });
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        stateVersionRef.current = Math.max(
          stateVersionRef.current,
          Number(data.session?.state?.version) || 0
        );
        setSessionData(data.session);
        setLedgerHistory(data.ledgerHistory || []);
        setActivityLog(data.activityLog || []);
      }
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleCreateNewScenario = async (payload) => {
    if (guardReadOnly("manage_time_ledger")) return;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: getMutationHeaders(),
        body: JSON.stringify({ ...payload, actor: actorName }),
      });
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        setActiveSessionId(data.session.id);
      }
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleRollbackSession = async (targetQuarter, targetId) => {
    if (guardReadOnly("manage_time_ledger")) return;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(`/api/sessions/${activeSessionId}/rollback`, {
        method: "POST",
        headers: getMutationHeaders(),
        body: JSON.stringify({ targetQuarter, targetId, actor: actorName }),
      });
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        stateVersionRef.current = Math.max(
          stateVersionRef.current,
          Number(data.session?.state?.version) || 0
        );
        setSessionData(data.session);
        setLedgerHistory(data.ledgerHistory || []);
        setActivityLog(data.activityLog || []);
        showToast(
          `Simulation rolled back to Quarter ${data.session?.state?.timeManager?.quarter || targetQuarter}`
        );
      } else {
        const err = await res.json();
        showToast(`Rollback failed: ${err.error || "Unknown error"}`);
      }
    } catch (e) {
      showToast(`Rollback error: ${e.message}`);
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleUpdateNewspaper = async (payload) => {
    if (guardReadOnly("edit_headlines")) return null;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(`/api/sessions/${activeSessionId}/newspaper`, {
        method: "PATCH",
        headers: getMutationHeaders(),
        body: JSON.stringify({ ...payload, actor: actorName }),
      });
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        stateVersionRef.current = Math.max(
          stateVersionRef.current,
          Number(data.session?.state?.version) || 0
        );
        setSessionData(data.session);
        setActivityLog(data.activityLog || []);
        showToast("Front-Page Gazette published.");
        return data.newspaper || null;
      }
      const err = await res.json().catch(() => ({}));
      showToast(err.error || "Failed to publish headlines.");
      return null;
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleSaveCustomMap = async (payload, existingMapId = null) => {
    if (guardReadOnly("manage_maps")) return null;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const url = existingMapId
        ? `/api/sessions/${activeSessionId}/maps/${encodeURIComponent(existingMapId)}`
        : `/api/sessions/${activeSessionId}/maps`;
      const res = await fetch(url, {
        method: existingMapId ? "PATCH" : "POST",
        headers: getMutationHeaders(),
        body: JSON.stringify({ ...payload, actor: actorName }),
      });
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        stateVersionRef.current = Math.max(
          stateVersionRef.current,
          Number(data.session?.state?.version) || 0
        );
        setSessionData(data.session);
        setActivityLog(data.activityLog || []);
        showToast(`Saved map "${data.map?.title || payload.title}".`);
        return data.map || null;
      }
      const err = await res.json().catch(() => ({}));
      showToast(err.error || "Failed to save custom map.");
      return null;
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleDeleteCustomMap = async (mapId) => {
    if (guardReadOnly("manage_maps")) return false;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(
        `/api/sessions/${activeSessionId}/maps/${encodeURIComponent(mapId)}`,
        {
          method: "DELETE",
          headers: getMutationHeaders(),
          body: JSON.stringify({ actor: actorName }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        lastMutationTimeRef.current = Date.now();
        stateVersionRef.current = Math.max(
          stateVersionRef.current,
          Number(data.session?.state?.version) || 0
        );
        setSessionData(data.session);
        setActivityLog(data.activityLog || []);
        showToast("Custom map removed.");
        return true;
      }
      const err = await res.json().catch(() => ({}));
      showToast(err.error || "Failed to delete custom map.");
      return false;
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleSplitState = async (payload) => {
    if (guardReadOnly("manage_maps")) return null;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(`/api/sessions/${activeSessionId}/custom-states/split`, {
        method: "POST",
        headers: getMutationHeaders(),
        body: JSON.stringify({ ...payload, actor: actorName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to split state.");
        throw new Error(data.error || "Failed to split state.");
      }
      lastMutationTimeRef.current = Date.now();
      stateVersionRef.current = Math.max(
        stateVersionRef.current,
        Number(data.session?.state?.version) || 0
      );
      setSessionData(data.session);
      setActivityLog(data.activityLog || []);
      showToast(
        `Split ${payload.parentStateName} into ${data.created?.[0]?.name} & ${data.created?.[1]?.name}.`
      );
      return data;
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleUpdateCustomState = async (stateKey, payload) => {
    if (guardReadOnly("manage_maps")) return null;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(
        `/api/sessions/${activeSessionId}/custom-states/${encodeURIComponent(stateKey)}`,
        {
          method: "PATCH",
          headers: getMutationHeaders(),
          body: JSON.stringify({ ...payload, actor: actorName }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to configure clusters.");
        throw new Error(data.error || "Failed to configure clusters.");
      }
      lastMutationTimeRef.current = Date.now();
      stateVersionRef.current = Math.max(
        stateVersionRef.current,
        Number(data.session?.state?.version) || 0
      );
      setSessionData(data.session);
      setActivityLog(data.activityLog || []);
      showToast(`Updated clusters for ${data.customState?.name || stateKey}.`);
      return data.customState || null;
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  const handleRestoreRootState = async (rootStateName) => {
    if (guardReadOnly("manage_maps")) return false;
    mutationInFlightRef.current += 1;
    lastMutationTimeRef.current = Date.now();
    try {
      const res = await fetch(
        `/api/sessions/${activeSessionId}/custom-states/${encodeURIComponent(rootStateName)}`,
        {
          method: "DELETE",
          headers: getMutationHeaders(),
          body: JSON.stringify({ actor: actorName }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to restore state.");
        return false;
      }
      lastMutationTimeRef.current = Date.now();
      stateVersionRef.current = Math.max(
        stateVersionRef.current,
        Number(data.session?.state?.version) || 0
      );
      setSessionData(data.session);
      setActivityLog(data.activityLog || []);
      showToast(`Restored original ${data.restoredRoot || rootStateName}.`);
      return true;
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
    }
  };

  if (!authChecking && showLoginPortal && !isDirector) {
    return (
      <DirectorLoginPortal
        onAuthenticated={({ token, username, user }) => {
          localStorage.setItem("imperium_director_2fa_token", token);
          setDirectorToken(token);
          setIsDirector(true);
          if (user) setAuthUser(user);
          setShowLoginPortal(false);
          if (username) setActorName(username);
          const roleLabel = ROLE_PRESETS[user?.role]?.label || "Authenticated";
          showToast(`Signed in via Telegram 2FA as ${username || "User"} (${roleLabel}).`);
        }}
        onSwitchToPublicView={() => {
          setShowLoginPortal(false);
        }}
      />
    );
  }

  if (loading || !sessionData) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-500/50 flex items-center justify-center animate-pulse">
            <Globe2 className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="text-sm font-display font-semibold">
            Loading United States Macroeconomic Simulator...
          </div>
        </div>
      </div>
    );
  }

  const state = sessionData.state;
  const tm = state.timeManager || {};
  const activeTabCanEdit =
    activeTab === "home"
      ? canEditHeadlines
      : activeTab === "map"
      ? canEditFiscal
      : activeTab === "parties"
      ? canEditParties || canEditElections
      : activeTab === "markets"
      ? canEditMarkets
      : activeTab === "ledger"
      ? canEditTime
      : false;
  const currentRoleLabel = ROLE_PRESETS[authUser?.role]?.label || authUser?.role || "Member";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top HUD Header */}
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-8 py-2.5">
        <div className="max-w-[1650px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Brand Title */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-slate-950 text-xs font-black shadow-lg shadow-cyan-500/20">
              US
            </div>
            <div>
              <h1 className="text-base font-bold font-display tracking-tight text-white">
                United States Macroeconomic Simulator
              </h1>
            </div>
          </div>

          {/* 5 Focused Navigation Tabs */}
          <nav className="flex flex-wrap items-center gap-1.5">
            {[
              {
                id: "home",
                label: "Front Page Gazette",
                icon: Newspaper,
              },
              {
                id: "map",
                label: "Unified Atlas & Cabinet",
                icon: Globe2,
              },
              {
                id: "parties",
                label: "Parties & Elections",
                icon: Vote,
              },
              {
                id: "markets",
                label: "Supply Chain & Tech",
                icon: GitBranch,
              },
              {
                id: "ledger",
                label: "Ledger & History",
                icon: Clock,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleJumpToTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    active
                      ? "bg-slate-800 text-cyan-300 border border-cyan-500/40 shadow-sm"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right: Simulation Date, Time Controls & Telegram 2FA Account */}
          <div className="flex flex-wrap items-center gap-2 text-xs relative">
            {toast && (
              <div className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-950/90 border border-cyan-500/40 text-cyan-200 flex items-center gap-1.5">
                <Radio className="w-3 h-3 text-cyan-400 animate-pulse" />
                {toast}
              </div>
            )}

            <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 flex items-center gap-2.5">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono-num font-bold text-white">
                {tm.crisisDate}
              </span>
              <span className="text-slate-600">•</span>
              <span className="font-mono-num font-bold text-cyan-400">
                Q{tm.quarterNumber}
              </span>
            </div>

            {canEditTime && (
              <>
                <button
                  onClick={() => {
                    if (
                      window.confirm(
                        "Reset the United States simulation to start date (2025-01-01, Q1) and baseline conditions?"
                      )
                    ) {
                      handleResetScenario();
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-slate-800 hover:border-rose-500/40 font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  title="Reset simulation to initial start date (2025-01-01, Q1) and baseline conditions"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Baseline
                </button>

                <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl px-2 py-1 gap-1.5">
                  <input
                    type="number"
                    min="0.0001"
                    step="any"
                    value={headerSpeedInput}
                    onChange={(e) => setHeaderSpeedInput(e.target.value)}
                    onBlur={() => {
                      const val = Number(headerSpeedInput);
                      if (Number.isFinite(val) && val > 0 && val !== Number(tm.intervalDaysPerHour || 90)) {
                        handleTimeAction({ intervalDaysPerHour: val });
                      } else {
                        setHeaderSpeedInput(String(tm.intervalDaysPerHour || 90));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.currentTarget.blur();
                      }
                    }}
                    title="Auto-Clock Speed (Days per Hour) — type any positive speed (e.g. 0.5, 90, 3600)"
                    className="w-16 bg-transparent text-right font-mono-num font-bold text-xs text-cyan-300 focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 font-semibold pr-0.5">d/hr</span>
                </div>

                <button
                  onClick={() =>
                    handleTimeAction({ command: tm.isLive ? "LOCK" : "LOAD" })
                  }
                  className={`px-2.5 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                    tm.isLive
                      ? "bg-amber-500 text-slate-950"
                      : "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                  }`}
                >
                  {tm.isLive ? (
                    <>
                      <Pause className="w-3.5 h-3.5" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" /> Auto
                    </>
                  )}
                </button>

                <button
                  onClick={() => handleTimeAction({ daysToAdd: 90 })}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1 shadow-sm shadow-cyan-500/20 cursor-pointer"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  +1Q
                </button>
              </>
            )}

            {isReadOnly ? (
              <button
                type="button"
                onClick={() => setShowLoginPortal(true)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-sky-500/15 text-slate-300 hover:text-sky-300 border border-slate-800 hover:border-sky-500/40 flex items-center gap-1.5 cursor-pointer transition"
                title="Public Read-Only View (No login required) — Approved users can sign in with Telegram 2FA"
              >
                <Eye className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-[11px] font-semibold">Public View · Sign In (2FA)</span>
                <Lock className="w-3 h-3 text-slate-500" />
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                {canManageUsers && (
                  <button
                    type="button"
                    onClick={() => setShowAdminAccessModal(true)}
                    className="px-2.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/35 flex items-center gap-1.5 cursor-pointer transition"
                    title="Manage Approved Telegram Users & Granular Permissions"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span className="text-[11px] font-semibold">Users &amp; 2FA</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDirectorLogout}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-rose-500/20 text-emerald-300 hover:text-rose-300 border border-emerald-500/30 hover:border-rose-500/40 flex items-center gap-1.5 cursor-pointer transition"
                  title={`Signed in as ${authUser?.username ? `@${authUser.username}` : authUser?.displayName || actorName} (${currentRoleLabel}) — Click to Sign Out`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-semibold max-w-[140px] truncate">
                    {authUser?.username ? `@${authUser.username}` : authUser?.displayName || actorName}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-950/60 text-emerald-200 uppercase hidden sm:inline">
                    {currentRoleLabel}
                  </span>
                  <LogOut className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className={`flex-1 max-w-[1650px] w-full mx-auto px-4 lg:px-8 py-6 ${
          !activeTabCanEdit ? "read-only-spectator" : ""
        }`}
      >
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="py-20 text-center text-xs text-slate-400 font-mono-num">
                Loading module...
              </div>
            }
          >
            {activeTab === "home" && (
              <NewspaperFrontPageView
                state={state}
                canEditHeadlines={canEditHeadlines}
                onUpdateNewspaper={handleUpdateNewspaper}
                onOpenFullAtlas={(mapId) => {
                  setAtlasInitialMapId(mapId || "electoral_cnn");
                  setActiveTab("map");
                }}
                onOpenCabinet={() => {
                  setAtlasInitialMapId("state_gdp");
                  setActiveTab("map");
                }}
                onOpenElections={() => {
                  setFocusedElectionState(null);
                  setPartiesSubTab("elections");
                  setActiveTab("parties");
                }}
                onOpenPartyStudio={() => {
                  setFocusedElectionState(null);
                  setPartiesSubTab("studio");
                  setActiveTab("parties");
                }}
              />
            )}

            {activeTab === "map" && (
              <InteractiveWorldMap
                state={state}
                onUpdateNation={handleUpdateNation}
                onResetScenario={canEditTime ? handleResetScenario : null}
                onRunElection={canEditElections ? handleRunElection : null}
                canManageMaps={canManageMaps}
                initialMapId={atlasInitialMapId}
                onSaveCustomMap={handleSaveCustomMap}
                onDeleteCustomMap={handleDeleteCustomMap}
                onSplitState={handleSplitState}
                onUpdateCustomState={handleUpdateCustomState}
                onRestoreRootState={handleRestoreRootState}
                onOpenPartyStudio={() => {
                  setFocusedElectionState(null);
                  setPartiesSubTab("studio");
                  setActiveTab("parties");
                }}
                onOpenElectionsForecast={() => {
                  setFocusedElectionState(null);
                  setPartiesSubTab("elections");
                  setActiveTab("parties");
                }}
                onInspectStatePolitics={(stateName) => {
                  setFocusedElectionState(stateName || null);
                  setPartiesSubTab("elections");
                  setActiveTab("parties");
                }}
                isReadOnly={!canEditFiscal}
              />
            )}

            {activeTab === "parties" && (
              <PoliticalPartiesAndElectionsView
                state={state}
                initialSubView={partiesSubTab}
                initialSelectedState={focusedElectionState}
                isReadOnly={!canEditParties && !canEditElections}
                canEditParties={canEditParties}
                canEditElections={canEditElections}
                onUpsertParty={handleUpsertParty}
                onDeleteParty={handleDeleteParty}
                onRunElection={handleRunElection}
                onReturnToMap={() => {
                  setAtlasInitialMapId("electoral_cnn");
                  handleJumpToTab("map");
                }}
                onSetRulingParty={(party) =>
                  handleUpdateNation("nation_usa", {
                    rulingParty: party.name,
                    governmentFatigue: 0,
                    crimePolicy: party.localCrimePolicy || "Beat Cops",
                    healthcarePolicy: party.healthcarePolicy || "Subsidized Healthcare",
                    enactedPolicies: party.defaultPolicies
                      ? structuredClone(party.defaultPolicies)
                      : undefined,
                    socialPolicies: party.socialPolicies
                      ? structuredClone(party.socialPolicies)
                      : undefined,
                    baseTaxLevel: party.baseTaxLevel ?? 0.24,
                    taxDistributionMode: party.taxDistributionMode ?? 0.62,
                    incomeTaxOverride: null,
                    corporateTaxOverride: null,
                    salesTaxOverride: null,
                    capitalGainsTaxOverride: null,
                    workerShareOverride: null,
                    budgetPercentOverride: null,
                  })
                }
              />
            )}

            {activeTab === "markets" && (
              <MarketsAndTechView
                state={state}
                onUpdateMarket={handleUpdateMarket}
                onUpdateCompanion={handleUpdateCompanion}
                initialSubTab={marketsSubTab}
                isReadOnly={!canEditMarkets}
              />
            )}

            {activeTab === "ledger" && (
              <LedgerAndTimeView
                session={sessionData}
                ledgerHistory={ledgerHistory}
                activityLog={activityLog}
                onTimeAction={handleTimeAction}
                onResetScenario={handleResetScenario}
                onCreateNewScenario={handleCreateNewScenario}
                onRollbackSession={handleRollbackSession}
                isReadOnly={!canEditTime}
              />
            )}
          </Suspense>
        </ErrorBoundary>
      </main>

      {showAdminAccessModal && canManageUsers && (
        <Suspense fallback={null}>
          <AdminAccessModal
            isOpen={showAdminAccessModal}
            onClose={() => setShowAdminAccessModal(false)}
            currentUser={authUser}
            headers={getMutationHeaders()}
            onUsersChanged={refreshAuthStatus}
          />
        </Suspense>
      )}
    </div>
  );
}
