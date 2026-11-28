export const PERMISSION_CATALOG = [
  {
    id: "manage_users",
    label: "Access & Permissions Admin",
    shortLabel: "Users & 2FA",
    description: "Add, edit, suspend, or remove approved Telegram users and configure Telegram Bot 2FA settings.",
  },
  {
    id: "edit_headlines",
    label: "Newspaper Front-Page Editor",
    shortLabel: "Headlines",
    description: "Configure the homepage newspaper banner headline, subheads, and featured officeholder titles.",
  },
  {
    id: "manage_maps",
    label: "Cartography & Map Creator",
    shortLabel: "Map Studio",
    description: "Create, customize, and publish interactive US map presets in the Unified Map Creator.",
  },
  {
    id: "manage_fiscal_monetary",
    label: "Cabinet Fiscal & Monetary",
    shortLabel: "Cabinet & Fed",
    description: "Adjust Federal Reserve interest rate, starting public debt, industrial focus, and cabinet defaults.",
  },
  {
    id: "manage_parties",
    label: "Party Studio",
    shortLabel: "Party Studio",
    description: "Create, edit, and dissolve political parties, 0–100% tax curves, 6 Core Acts, 7 Social Charter stances, and federalism doctrines.",
  },
  {
    id: "manage_elections",
    label: "Elections & Congress",
    shortLabel: "Elections",
    description: "Schedule national/midterm elections, trigger snap polls, seat Congress, and inaugurate election winners.",
  },
  {
    id: "manage_markets_tech",
    label: "Supply Chain & Tech",
    shortLabel: "Markets & Tech",
    description: "Modify sector tariffs, demand multipliers, production inputs, and unlock technology eras.",
  },
  {
    id: "manage_time_ledger",
    label: "Clock, Quarters & Ledger",
    shortLabel: "Clock & Ledger",
    description: "Control Auto-Clock, simulation speed (d/hr), quarter advancement (+1Q), rollbacks, and baseline resets.",
  },
];

export const ALL_PERMISSION_KEYS = PERMISSION_CATALOG.map((p) => p.id);

export const ROLE_PRESETS = {
  owner: {
    id: "owner",
    label: "Owner / Super Admin",
    badgeColor: "emerald",
    permissions: [...ALL_PERMISSION_KEYS],
    description: "Unrestricted control over all simulation levers, headlines, maps, and user permissions.",
  },
  admin: {
    id: "admin",
    label: "Administrator",
    badgeColor: "cyan",
    permissions: [...ALL_PERMISSION_KEYS],
    description: "Full administrative access across all modules and user access controls.",
  },
  cabinet_minister: {
    id: "cabinet_minister",
    label: "Cabinet Minister",
    badgeColor: "blue",
    permissions: ["manage_fiscal_monetary", "manage_parties", "manage_markets_tech"],
    description: "Manages macroeconomic policy, Fed rates, party platforms, and industrial trade.",
  },
  election_commissioner: {
    id: "election_commissioner",
    label: "Election Commissioner",
    badgeColor: "violet",
    permissions: ["manage_elections", "manage_parties"],
    description: "Manages election schedules, snap/midterm polls, inaugurations, and party registrations.",
  },
  press_cartographer: {
    id: "press_cartographer",
    label: "Press & Map Editor",
    badgeColor: "amber",
    permissions: ["edit_headlines", "manage_maps"],
    description: "Edits newspaper front-page headlines and authors custom electoral/economic maps.",
  },
  operator: {
    id: "operator",
    label: "Simulation Operator",
    badgeColor: "sky",
    permissions: ["manage_time_ledger"],
    description: "Controls Auto-Clock pacing, quarterly settlements (+1Q), and ledger rollbacks.",
  },
  custom: {
    id: "custom",
    label: "Custom Permissions",
    badgeColor: "slate",
    permissions: [],
    description: "Fine-grained custom checkbox selection across individual simulation modules.",
  },
};

export const ROLE_PRESET_ORDER = [
  "owner",
  "admin",
  "cabinet_minister",
  "election_commissioner",
  "press_cartographer",
  "operator",
  "custom",
];

export function normalizeTelegramUsername(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

export function maskTelegramId(id) {
  const s = String(id || "").trim();
  if (!s) return null;
  if (s.length <= 4) return s;
  return `***${s.slice(-4)}`;
}

export function userHasPermission(user, permKey) {
  if (!user || user.enabled === false) return false;
  if (user.role === "owner") return true;
  if (!Array.isArray(user.permissions)) return false;
  return user.permissions.includes("*") || user.permissions.includes(permKey);
}
