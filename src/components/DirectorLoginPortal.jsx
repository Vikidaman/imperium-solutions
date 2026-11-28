import React, { useState, useEffect, useRef } from "react";
import {
  ShieldCheck,
  Send,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  Sparkles,
  AtSign,
  ExternalLink,
  ArrowLeft,
  UserCheck,
  Bot,
} from "lucide-react";

export default function DirectorLoginPortal({
  onAuthenticated,
  onSwitchToPublicView,
}) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [telegramConfigured, setTelegramConfigured] = useState(false);
  const [botUsername, setBotUsername] = useState("");
  const [botFirstName, setBotFirstName] = useState("");
  const [hasOwnerWithChatId, setHasOwnerWithChatId] = useState(false);
  const [ownerMaskedChatId, setOwnerMaskedChatId] = useState("");
  const [ownerUsername, setOwnerUsername] = useState("");

  // "identify" | "otp" | "bootstrap" | "bootstrap_otp"
  const [step, setStep] = useState("identify");
  const [identifier, setIdentifier] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [maskedChat, setMaskedChat] = useState("");
  const [recipientDisplay, setRecipientDisplay] = useState("");

  // Initial Owner Bootstrap state (only used when telegramConfigured === false)
  const [bootBotToken, setBootBotToken] = useState("");
  const [bootChatId, setBootChatId] = useState("");
  const [bootUsername, setBootUsername] = useState("");
  const [bootDisplayName, setBootDisplayName] = useState("");

  // Prompt user to tap /start in Telegram bot if they were pre-approved by @username only
  const [botStartDeepLink, setBotStartDeepLink] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  const widgetContainerRef = useRef(null);

  const loadAuthStatus = async () => {
    setStatusLoading(true);
    try {
      const r = await fetch("/api/auth/status", { cache: "no-store" });
      const data = await r.json();
      const configured = Boolean(data.telegramConfigured);
      setTelegramConfigured(configured);
      setBotUsername(data.botUsername || "");
      setBotFirstName(data.botFirstName || "");
      setHasOwnerWithChatId(Boolean(data.hasOwnerWithChatId));
      setOwnerMaskedChatId(data.ownerMaskedChatId || "");
      setOwnerUsername(data.ownerUsername || "");
      if (data.ownerUsername && !identifier) {
        setIdentifier(`@${data.ownerUsername}`);
      }
      setStep(configured ? "identify" : "bootstrap");
    } catch {
      // keep default UI
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    loadAuthStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mount Official Telegram Login Widget when on a public domain (non-localhost) & botUsername exists
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      step !== "identify" ||
      !telegramConfigured ||
      !botUsername ||
      !widgetContainerRef.current
    ) {
      return;
    }

    const host = window.location.hostname || "";
    const isLocalhost = host === "localhost" || host === "127.0.0.1" || host.endsWith(".local");
    if (isLocalhost) return;

    const container = widgetContainerRef.current;
    container.innerHTML = "";

    window.onImperiumTelegramWidgetAuth = async (tgUser) => {
      setError("");
      setInfoMessage("");
      setBotStartDeepLink("");
      setLoading(true);
      try {
        const res = await fetch("/api/auth/telegram-widget", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(tgUser),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data.needsBotStart) {
            setBotStartDeepLink(
              data.deepLink || (botUsername ? `https://t.me/${botUsername}?start=imperium_2fa` : "")
            );
          }
          setError(data.error || "Telegram widget verification failed.");
        } else {
          setChallengeId(data.challengeId);
          setMaskedChat(data.maskedChatId || "");
          setRecipientDisplay(data.displayName || (data.username ? `@${data.username}` : "Telegram User"));
          setInfoMessage(data.message || "6-digit 2FA verification code sent to your Telegram!");
          setOtpCode("");
          setStep("otp");
        }
      } catch (err) {
        setError("Network error verifying Telegram widget: " + err.message);
      } finally {
        setLoading(false);
      }
    };

    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", botUsername);
    script.setAttribute("data-size", "large");
    script.setAttribute("data-radius", "12");
    script.setAttribute("data-request-access", "write");
    script.setAttribute("data-onauth", "onImperiumTelegramWidgetAuth(user)");
    container.appendChild(script);

    return () => {
      container.innerHTML = "";
      delete window.onImperiumTelegramWidgetAuth;
    };
  }, [step, telegramConfigured, botUsername]);

  const handleRequestCode = async (e, explicitIdentifier = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const targetId = (explicitIdentifier !== null ? explicitIdentifier : identifier).trim();
    if (!targetId) {
      setError("Enter your approved Telegram @username or numeric Telegram ID.");
      return;
    }
    setError("");
    setInfoMessage("");
    setBotStartDeepLink("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/telegram-request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: targetId }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsBootstrap) {
          setStep("bootstrap");
        }
        if (data.needsBotStart) {
          setBotStartDeepLink(
            data.deepLink || (botUsername ? `https://t.me/${botUsername}?start=imperium_2fa` : "")
          );
        }
        setError(data.error || "Unable to dispatch Telegram 2FA code.");
      } else {
        setChallengeId(data.challengeId);
        setMaskedChat(data.maskedChatId || "");
        setRecipientDisplay(data.displayName || (data.username ? `@${data.username}` : targetId));
        setInfoMessage(data.message || "6-digit 2FA verification code sent via Telegram!");
        setOtpCode("");
        setStep("otp");
      }
    } catch (err) {
      setError("Network error requesting 2FA code: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint =
        step === "bootstrap_otp" ? "/api/auth/bootstrap-verify" : "/api/auth/verify-2fa";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId,
          otpCode: otpCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid or expired 6-digit Telegram 2FA code.");
      } else if (data.sessionToken) {
        onAuthenticated({
          token: data.sessionToken,
          username: data.username,
          user: data.user,
        });
      }
    } catch (err) {
      setError("Verification failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapDetect = async () => {
    if (!bootBotToken.trim()) {
      setError("Please paste your Telegram Bot Token from @BotFather first.");
      return;
    }
    setError("");
    setInfoMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/bootstrap-detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ botToken: bootBotToken.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.botUsername) setBotUsername(data.botUsername);
        setError(
          data.error ||
            "Could not detect your Telegram chat. Send /start to your bot and try again."
        );
      } else {
        setBootChatId(String(data.chatId));
        setBootUsername(data.username || "");
        setBootDisplayName(data.displayName || "");
        if (data.botUsername) setBotUsername(data.botUsername);
        setInfoMessage(
          `Detected Telegram account: ${data.displayName || "User"}${
            data.username ? ` (@${data.username})` : ""
          } (ID: ${data.chatId})`
        );
      }
    } catch (err) {
      setError("Failed to contact Telegram API: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapRequestOtp = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/bootstrap-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken: bootBotToken.trim(),
          chatId: bootChatId.trim(),
          username: bootUsername.trim(),
          displayName: bootDisplayName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send Telegram setup verification code.");
      } else {
        setChallengeId(data.challengeId);
        setMaskedChat(data.maskedChatId || "");
        setRecipientDisplay(bootDisplayName || (bootUsername ? `@${bootUsername}` : "Founding Owner"));
        setInfoMessage(data.message || "6-digit setup verification code sent to Telegram!");
        setOtpCode("");
        setStep("bootstrap_otp");
      }
    } catch (err) {
      setError("Network error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const showWidgetHint =
    Boolean(botUsername) &&
    host !== "localhost" &&
    host !== "127.0.0.1" &&
    !host.endsWith(".local");

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#0c2d48_0%,#020617_70%)] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md bg-slate-900/95 border border-slate-800 rounded-3xl p-7 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-500 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-sky-500/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-mono-num uppercase tracking-widest text-sky-400 block">
                Telegram Identity &amp; 2FA Portal
              </span>
              <h1 className="text-lg font-bold font-display text-white">
                Imperium Admin Sign-In
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchToPublicView}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition"
            title="Public visitors do not need to log in to view the simulator"
          >
            <Eye className="w-3.5 h-3.5 text-cyan-400" /> Public View
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div
            className={`px-3 py-2 rounded-xl border font-semibold flex items-center gap-2 ${
              step === "identify" || step === "bootstrap"
                ? "bg-sky-500/15 border-sky-500/40 text-sky-300"
                : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            {step === "bootstrap" || step === "bootstrap_otp"
              ? "1. Owner Bot Setup"
              : "1. Approved Telegram"}
          </div>
          <div
            className={`px-3 py-2 rounded-xl border font-semibold flex items-center gap-2 ${
              step === "otp" || step === "bootstrap_otp"
                ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                : "bg-slate-950/60 border-slate-800 text-slate-500"
            }`}
          >
            <Send className="w-3.5 h-3.5" /> 2. Telegram 2FA Code
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-2 flex-1">
              <span>{error}</span>
              {botStartDeepLink && (
                <a
                  href={botStartDeepLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] transition"
                >
                  <Bot className="w-3.5 h-3.5" />
                  Open @{botUsername || "Bot"} in Telegram &amp; Tap Start
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        )}

        {infoMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{infoMessage}</span>
          </div>
        )}

        {statusLoading ? (
          <div className="py-10 text-center text-xs text-slate-400 font-mono">
            Checking Telegram 2FA portal configuration...
          </div>
        ) : (
          <>
            {/* STEP 1: APPROVED TELEGRAM SIGN-IN */}
            {step === "identify" && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300 space-y-1">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <Bot className="w-4 h-4 text-sky-400" />
                    Allowlist-Only Access ({botUsername ? `@${botUsername}` : botFirstName || "2FA Bot"})
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Only pre-approved Telegram accounts can sign in and edit according to their assigned permissions. Public spectators do not need to log in.
                  </p>
                </div>

                {/* Official Telegram Login Widget (Production domain with /setdomain) */}
                {showWidgetHint && (
                  <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-3.5 text-center space-y-2">
                    <div className="text-[11px] font-semibold text-sky-300 uppercase tracking-wider">
                      Option A · One-Tap Telegram Login + 2FA
                    </div>
                    <div
                      ref={widgetContainerRef}
                      className="min-h-[42px] flex items-center justify-center"
                    />
                    <div className="text-[10px] text-slate-500">
                      Requires <code>/setdomain</code> paired in @BotFather for this host
                    </div>
                  </div>
                )}

                {/* Universal Approved @username / Telegram ID -> Bot OTP */}
                <form onSubmit={(e) => handleRequestCode(e)} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {showWidgetHint
                        ? "Option B · Approved Telegram @username or User ID"
                        : "Approved Telegram @username or User ID"}
                    </label>
                    <div className="relative">
                      <AtSign className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="e.g. @vikidaman or 987654321"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:border-sky-400 outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !identifier.trim()}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/20 cursor-pointer transition"
                  >
                    <Send className="w-4 h-4" />
                    {loading ? "Dispatching Telegram 2FA..." : "Send 6-Digit 2FA Code via Telegram"}
                  </button>
                </form>

                {hasOwnerWithChatId && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={(e) => handleRequestCode(e, "__OWNER__")}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Quick-Send 2FA Code to Paired Owner (
                    {ownerUsername ? `@${ownerUsername} · ` : ""}
                    {ownerMaskedChatId})
                  </button>
                )}
              </div>
            )}

            {/* STEP 1B: INITIAL OWNER BOOTSTRAP (ONLY BEFORE CONFIGURED) */}
            {step === "bootstrap" && (
              <form onSubmit={handleBootstrapRequestOtp} className="space-y-3.5">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-1.5">
                  <div className="font-bold text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Initial Founding Owner Telegram Setup
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-400">
                    <li>
                      Paste your Telegram Bot Token from <strong>@BotFather</strong>.
                    </li>
                    <li>
                      Open your bot in Telegram and send <code>/start</code>.
                    </li>
                    <li>
                      Click <strong className="text-sky-300">Auto-Detect My Telegram</strong>, then verify your 6-digit Telegram OTP to become the Founding Owner &amp; lock setup.
                    </li>
                  </ol>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Telegram Bot Token (from @BotFather)
                  </label>
                  <input
                    type="text"
                    required
                    value={bootBotToken}
                    onChange={(e) => setBootBotToken(e.target.value)}
                    placeholder="1234567890:AAH..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-300">
                      Founding Owner Telegram ID
                    </label>
                    <button
                      type="button"
                      onClick={handleBootstrapDetect}
                      disabled={loading}
                      className="text-[11px] text-sky-400 hover:text-sky-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> Auto-Detect My Telegram
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={bootChatId}
                    onChange={(e) => setBootChatId(e.target.value)}
                    placeholder="e.g. 987654321"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Telegram @username
                    </label>
                    <input
                      type="text"
                      value={bootUsername}
                      onChange={(e) => setBootUsername(e.target.value)}
                      placeholder="@username"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={bootDisplayName}
                      onChange={(e) => setBootDisplayName(e.target.value)}
                      placeholder="Founding Owner"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || !bootBotToken.trim() || !bootChatId.trim()}
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Setup Verification Code via Telegram
                </button>
              </form>
            )}

            {/* STEP 2: ENTER 6-DIGIT TELEGRAM OTP */}
            {(step === "otp" || step === "bootstrap_otp") && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-1">
                  <div>
                    Sent 6-digit Telegram 2FA code to{" "}
                    <strong className="text-sky-300">{recipientDisplay}</strong>{" "}
                    {maskedChat && (
                      <span className="font-mono text-slate-400">({maskedChat})</span>
                    )}
                    .
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Your granted role &amp; permissions will unlock automatically once verified.
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    6-Digit Telegram 2FA Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    autoFocus
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-center text-2xl font-mono-num tracking-[0.4em] text-amber-300 focus:border-amber-400 outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpCode("");
                      setError("");
                      setStep(step === "bootstrap_otp" ? "bootstrap" : "identify");
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading || otpCode.length !== 6}
                    className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-50 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <KeyRound className="w-4 h-4" />
                    {loading ? "Verifying..." : "Verify 2FA & Sign In"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>Read-only access requires no sign-in</span>
          <button
            type="button"
            onClick={onSwitchToPublicView}
            className="text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
          >
            Continue to Public View &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
