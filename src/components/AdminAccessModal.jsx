import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  X,
  UserPlus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Bot,
  Save,
  Users,
  Lock,
  Unlock,
  Edit2,
} from "lucide-react";
import {
  PERMISSION_CATALOG,
  ALL_PERMISSION_KEYS,
  ROLE_PRESETS,
  ROLE_PRESET_ORDER,
} from "../data/authRolesConfig";

export default function AdminAccessModal({
  isOpen,
  onClose,
  currentUser,
  headers,
  onUsersChanged,
}) {
  const [activeTab, setActiveTab] = useState("users"); // "users" | "bot"
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Add / Edit User Form
  const [editingUserId, setEditingUserId] = useState(null);
  const [formUsername, setFormUsername] = useState("");
  const [formTelegramId, setFormTelegramId] = useState("");
  const [formDisplayName, setFormDisplayName] = useState("");
  const [formRole, setFormRole] = useState("cabinet_minister");
  const [formPerms, setFormPerms] = useState([...ROLE_PRESETS.cabinet_minister.permissions]);

  // Bot settings
  const [botUsername, setBotUsername] = useState("");
  const [botFirstName, setBotFirstName] = useState("");
  const [newBotToken, setNewBotToken] = useState("");

  const loadData = useCallback(async () => {
    if (!isOpen) return;
    setLoading(true);
    setError("");
    try {
      const [usersRes, statusRes] = await Promise.all([
        fetch("/api/auth/users", { headers, cache: "no-store" }),
        fetch("/api/auth/status", { headers, cache: "no-store" }),
      ]);
      const usersData = await usersRes.json();
      const statusData = await statusRes.json();
      if (!usersRes.ok) {
        setError(usersData.error || "Unable to load approved users.");
      } else {
        setUsers(Array.isArray(usersData.users) ? usersData.users : []);
      }
      setBotUsername(statusData.botUsername || "");
      setBotFirstName(statusData.botFirstName || "");
    } catch (err) {
      setError("Network error loading access controls: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [isOpen, headers]);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, loadData]);

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingUserId(null);
    setFormUsername("");
    setFormTelegramId("");
    setFormDisplayName("");
    setFormRole("cabinet_minister");
    setFormPerms([...ROLE_PRESETS.cabinet_minister.permissions]);
  };

  const handleSelectRole = (roleId) => {
    setFormRole(roleId);
    if (roleId !== "custom" && ROLE_PRESETS[roleId]) {
      setFormPerms([...ROLE_PRESETS[roleId].permissions]);
    }
  };

  const handleTogglePerm = (permId) => {
    setFormPerms((prev) => {
      const exists = prev.includes(permId);
      const next = exists ? prev.filter((k) => k !== permId) : [...prev, permId];
      // Switch dropdown cleanly to "custom" when deviating from preset
      if (formRole !== "owner") {
        const presetPerms = ROLE_PRESETS[formRole]?.permissions || [];
        const matches =
          presetPerms.length === next.length && presetPerms.every((p) => next.includes(p));
        if (!matches) setFormRole("custom");
      }
      return next;
    });
  };

  const handleStartEdit = (u) => {
    setEditingUserId(u.id);
    setFormUsername(u.username ? `@${u.username}` : "");
    setFormTelegramId(u.telegramId && !String(u.telegramId).startsWith("***") ? String(u.telegramId) : "");
    setFormDisplayName(u.displayName || "");
    setFormRole(ROLE_PRESETS[u.role] ? u.role : "custom");
    setFormPerms(Array.isArray(u.permissions) ? [...u.permissions] : []);
    setError("");
    setNotice("");
  };

  const handleSubmitUser = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const url = editingUserId
        ? `/api/auth/users/${encodeURIComponent(editingUserId)}`
        : "/api/auth/users";
      const method = editingUserId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify({
          username: formUsername.trim(),
          telegramId: formTelegramId.trim() || undefined,
          displayName: formDisplayName.trim(),
          role: formRole,
          permissions: formRole === "owner" ? ALL_PERMISSION_KEYS : formPerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save approved Telegram user.");
      } else {
        setNotice(
          editingUserId
            ? `Updated permissions for ${data.user?.displayName || formUsername}`
            : `Approved Telegram user: ${data.user?.displayName || formUsername}`
        );
        resetForm();
        await loadData();
        onUsersChanged?.();
      }
    } catch (err) {
      setError("Network error: " + err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async (u) => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/users/${encodeURIComponent(u.id)}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ enabled: !u.enabled }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update user status.");
      } else {
        setNotice(`${u.displayName} ${data.user?.enabled ? "reactivated" : "suspended"}.`);
        await loadData();
        onUsersChanged?.();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUser = async (u) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Remove ${u.displayName} (${u.username ? `@${u.username}` : u.maskedTelegramId}) from Approved Telegram Users?`)
    ) {
      return;
    }
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/users/${encodeURIComponent(u.id)}`, {
        method: "DELETE",
        headers,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to remove user.");
      } else {
        setNotice(`Removed ${u.displayName} and revoked any active sessions.`);
        if (editingUserId === u.id) resetForm();
        await loadData();
        onUsersChanged?.();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBotConfig = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/bot-config", {
        method: "POST",
        headers,
        body: JSON.stringify({ botToken: newBotToken.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update Telegram Bot configuration.");
      } else {
        setBotUsername(data.botUsername || "");
        setBotFirstName(data.botFirstName || "");
        setNewBotToken("");
        setNotice(
          `Synced Telegram bot profile: @${data.botUsername || "connected"} (${data.botFirstName || ""}).`
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const currentHost = typeof window !== "undefined" ? window.location.host : "imperium-solutions-simulator.pages.dev";

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-300">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white font-display">
                Approved Telegram Users &amp; Role Permissions
              </h2>
              <p className="text-[11px] text-slate-400">
                Allowlist-only Telegram 2FA access control · Signed in as{" "}
                <span className="text-emerald-300 font-semibold">
                  {currentUser?.username ? `@${currentUser.username}` : currentUser?.displayName}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 pb-2 bg-slate-950/40 border-b border-slate-800 flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("users")}
            className={`px-3.5 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === "users"
                ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Approved Users ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bot")}
            className={`px-3.5 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === "bot"
                ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            Telegram Bot &amp; Login Widget Domain
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {activeTab === "users" ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 5 Cols: User Allowlist */}
              <div className="lg:col-span-5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-300">
                  <span>Allowlisted Telegram Accounts</span>
                  {editingUserId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-[11px] text-sky-400 hover:text-sky-300 font-semibold normal-case cursor-pointer"
                    >
                      + Add New Instead
                    </button>
                  )}
                </div>

                {loading ? (
                  <div className="text-xs text-slate-400 py-8 text-center">Loading users...</div>
                ) : (
                  <div className="space-y-2.5">
                    {users.map((u) => {
                      const preset = ROLE_PRESETS[u.role] || ROLE_PRESETS.custom;
                      const isSelf = currentUser?.id === u.id;
                      const isEditing = editingUserId === u.id;
                      return (
                        <div
                          key={u.id}
                          className={`p-3.5 rounded-2xl border space-y-2 transition ${
                            isEditing
                              ? "bg-slate-800/80 border-sky-500/60"
                              : u.enabled
                              ? "bg-slate-950/75 border-slate-800"
                              : "bg-slate-950/40 border-rose-500/30 opacity-70"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-sm font-bold text-white truncate">
                                <span className="truncate">{u.displayName}</span>
                                {isSelf && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[9px] uppercase font-bold">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 flex flex-wrap gap-x-2">
                                {u.username && <span className="text-sky-300">@{u.username}</span>}
                                <span>
                                  {u.hasLinkedChat
                                    ? `ID ${u.maskedTelegramId} (2FA Ready)`
                                    : "Awaiting first /start"}
                                </span>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-slate-800 text-slate-200 border border-slate-700 shrink-0">
                              {preset.label}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {(u.permissions || []).map((pKey) => {
                              const meta = PERMISSION_CATALOG.find((c) => c.id === pKey);
                              return (
                                <span
                                  key={pKey}
                                  className="px-1.5 py-0.5 rounded text-[9px] bg-slate-900 border border-slate-800 text-slate-300"
                                >
                                  {meta?.shortLabel || pKey}
                                </span>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/70 text-[11px]">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(u)}
                              className="text-sky-300 hover:text-sky-200 font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <Edit2 className="w-3 h-3" /> Edit Permissions
                            </button>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busy || isSelf}
                                onClick={() => handleToggleEnabled(u)}
                                className="text-slate-300 hover:text-amber-300 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                                title={u.enabled ? "Suspend user access" : "Reactivate user access"}
                              >
                                {u.enabled ? (
                                  <>
                                    <Lock className="w-3 h-3" /> Suspend
                                  </>
                                ) : (
                                  <>
                                    <Unlock className="w-3 h-3" /> Activate
                                  </>
                                )}
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDeleteUser(u)}
                                  className="text-rose-400 hover:text-rose-300 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" /> Remove
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right 7 Cols: Add or Edit User & Granular Permission Checkboxes */}
              <form
                onSubmit={handleSubmitUser}
                className="lg:col-span-7 bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4" />
                    {editingUserId ? "Edit Approved Telegram User" : "Approve New Telegram User"}
                  </div>
                  {editingUserId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Telegram @username
                    </label>
                    <input
                      type="text"
                      value={formUsername}
                      onChange={(e) => setFormUsername(e.target.value)}
                      placeholder="@telegram_handle"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Telegram User ID (Optional if @username given)
                    </label>
                    <input
                      type="text"
                      value={formTelegramId}
                      onChange={(e) => setFormTelegramId(e.target.value.replace(/[^\d-]/g, ""))}
                      placeholder="Numeric ID e.g. 987654321"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 font-mono text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Display Name / Office Title
                    </label>
                    <input
                      type="text"
                      value={formDisplayName}
                      onChange={(e) => setFormDisplayName(e.target.value)}
                      placeholder="e.g. Treasury Secretary"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Role Preset
                    </label>
                    <select
                      value={formRole}
                      onChange={(e) => handleSelectRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white cursor-pointer"
                    >
                      {ROLE_PRESET_ORDER.filter(
                        (r) => r !== "owner" || currentUser?.role === "owner"
                      ).map((roleKey) => (
                        <option key={roleKey} value={roleKey}>
                          {ROLE_PRESETS[roleKey].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Assigned Editing Permissions ({formPerms.length}/{PERMISSION_CATALOG.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PERMISSION_CATALOG.map((perm) => {
                      const checked = formRole === "owner" || formPerms.includes(perm.id);
                      return (
                        <label
                          key={perm.id}
                          className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 cursor-pointer transition ${
                            checked
                              ? "bg-sky-500/10 border-sky-500/40 text-white"
                              : "bg-slate-900/60 border-slate-800 text-slate-400"
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={formRole === "owner"}
                            checked={checked}
                            onChange={() => handleTogglePerm(perm.id)}
                            className="mt-0.5 accent-sky-500"
                          />
                          <div className="space-y-0.5">
                            <div className="font-semibold text-[11px]">{perm.label}</div>
                            <div className="text-[10px] text-slate-400 leading-snug">
                              {perm.description}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy || (!formUsername.trim() && !formTelegramId.trim())}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Save className="w-4 h-4" />
                  {editingUserId ? "Save User Permissions" : "Add Approved Telegram User"}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-slate-950/75 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
                <div className="font-bold text-white flex items-center gap-2">
                  <Bot className="w-4 h-4 text-sky-400" />
                  Connected 2FA Bot:{" "}
                  <span className="font-mono text-sky-300">
                    {botUsername ? `@${botUsername}` : "Unknown (@BotFather)"}
                  </span>{" "}
                  {botFirstName && <span className="text-slate-400">({botFirstName})</span>}
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  To enable the one-tap **Official Telegram Login Widget** in browsers, message{" "}
                  <strong>@BotFather</strong> on Telegram &rarr; send <code>/setdomain</code> &rarr;
                  select <strong>@{botUsername || "your_bot"}</strong> &rarr; enter{" "}
                  <code className="text-cyan-300">{currentHost}</code>. Approved users can always sign in via their <code>@username</code> + 6-digit Telegram Bot OTP even without <code>/setdomain</code>.
                </p>
              </div>

              <form
                onSubmit={handleSaveBotConfig}
                className="bg-slate-950/75 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs"
              >
                <div className="font-semibold text-slate-200">
                  Rotate / Refresh Telegram Bot Token
                </div>
                <input
                  type="password"
                  value={newBotToken}
                  onChange={(e) => setNewBotToken(e.target.value)}
                  placeholder="Leave empty to re-sync @username with existing token, or paste new token..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 font-mono text-white"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Save / Refresh Telegram Bot Config
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
