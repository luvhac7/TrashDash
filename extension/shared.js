export const GMAIL_ORIGIN = "https://mail.google.com";
export const MAX_HISTORY_ITEMS = 50;

export const FOLDERS = [
  {
    id: "spam",
    label: "Spam",
    query: "in:spam",
    permanentOnly: true,
    defaultEnabled: true,
    description: "Junk and spam messages"
  },
  {
    id: "trash",
    label: "Trash",
    query: "in:trash",
    permanentOnly: true,
    defaultEnabled: true,
    description: "Previously deleted messages"
  },
  {
    id: "promotions",
    label: "Promotions",
    query: "category:promotions -in:spam -in:trash",
    permanentOnly: false,
    defaultEnabled: false,
    description: "Newsletters and marketing emails"
  },
  {
    id: "social",
    label: "Social",
    query: "category:social -in:spam -in:trash",
    permanentOnly: false,
    defaultEnabled: false,
    description: "Social network notifications"
  },
  {
    id: "updates",
    label: "Updates",
    query: "category:updates -in:spam -in:trash",
    permanentOnly: false,
    defaultEnabled: false,
    description: "Automated alerts and receipts"
  },
  {
    id: "primary",
    label: "Primary",
    query: "category:primary -in:spam -in:trash",
    permanentOnly: false,
    defaultEnabled: false,
    description: "Personal conversations and messages"
  },
  {
    id: "forums",
    label: "Forums",
    query: "category:forums -in:spam -in:trash",
    permanentOnly: false,
    defaultEnabled: false,
    description: "Mailing lists and discussion groups"
  },
  {
    id: "purchases",
    label: "Purchases",
    query: "category:purchases -in:spam -in:trash",
    permanentOnly: false,
    defaultEnabled: false,
    description: "Orders, receipts, and shipping updates"
  },
  {
    id: "travel",
    label: "Travel",
    query: "category:travel -in:spam -in:trash",
    permanentOnly: false,
    defaultEnabled: false,
    description: "Flights, hotels, and trip confirmations"
  }
];

export const FOLDER_MAP = Object.fromEntries(FOLDERS.map((folder) => [folder.id, folder]));

export const DEFAULT_SEARCH_FILTERS = {
  excludeStarred: false,
  excludeImportant: false,
  afterDate: "",
  beforeDate: "",
  sender: "",
  minSizeMb: "",
  maxSizeMb: "",
  hasAttachment: false,
  readState: "any",
  automatedOnly: false,
  excludeCalendarInvites: false
};

export const DEFAULT_SETTINGS = {
  daysOld: 30,
  folders: ["spam", "trash"],
  customLabels: [],
  folderActions: {
    spam: "delete",
    trash: "delete",
    promotions: "trash",
    social: "trash",
    updates: "trash",
    primary: "trash",
    forums: "trash",
    purchases: "trash",
    travel: "trash"
  },
  customLabelActions: {},
  targetAgeDays: {},
  agePresets: [],
  maxPerRun: 500,
  safetyLimit: 1000,
  destinationLabel: "",
  reminderDays: {},
  lastCleanedAt: {},
  profiles: [],
  queryFavorites: [],
  customSearchQuery: "",
  gmailAccount: "auto",
  onboardingCompleted: false,
  sortResultsByCount: false,
  deduplicateTargets: true,
  readOnlyMode: false,
  highContrast: false,
  locale: "en",
  theme: "system",
  compactLayout: false,
  lastActiveTab: "clean",
  desktopNotifications: false,
  previewTourDismissed: false,
  historyEnabled: true,
  recordScanHistory: false,
  historyRetentionDays: 90,
  exportFields: ["timestamp", "mode", "status", "totalCount", "folders", "error"],
  filters: { ...DEFAULT_SEARCH_FILTERS },
  nonTrashAction: "trash",
  dryRun: false
};

export const MAX_CUSTOM_LABELS = 25;
export const MAX_AGE_PRESETS = 10;
export const MAX_SAVED_PROFILES = 10;
export const MAX_QUERY_FAVORITES = 20;
const MAX_SIZE_MB = 10240;
const MAX_ACTION_ITEMS = 10000;
export const TARGET_ACTIONS = [
  { id: "delete", label: "Delete permanently" },
  { id: "trash", label: "Move to Trash" },
  { id: "archive", label: "Archive" },
  { id: "mark-read", label: "Mark as read" },
  { id: "label", label: "Move to chosen label" }
];
const TARGET_ACTION_IDS = new Set(TARGET_ACTIONS.map((action) => action.id));

export function clampDays(value) {
  const num = Number.parseInt(value, 10);
  if (!Number.isFinite(num) || num < 1) {
    return 1;
  }
  return Math.min(num, 3650);
}

export function validateCustomLabel(value) {
  const label = typeof value === "string" ? value.trim() : "";
  if (!label || label.length > 225 || /[\u0000-\u001f\u007f"\\]/.test(label)) {
    throw new Error("Enter a Gmail label name without quotes or control characters (up to 225 characters).");
  }
  return label;
}

export function validateCustomSearchQuery(value) {
  if (typeof value !== "string") {
    throw new Error("Enter a Gmail search query.");
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500 || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error("Enter a Gmail search query of 1–500 characters without control characters.");
  }
  return trimmed.replace(/\s+/g, " ");
}

function normalizeCustomSearchQuery(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "";
  }
  try {
    return validateCustomSearchQuery(value);
  } catch {
    return "";
  }
}

function normalizeCustomLabels(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  const labels = [];
  for (const candidate of value) {
    if (typeof candidate !== "string") {
      continue;
    }
    const label = candidate.trim();
    if (!label || label.length > 225 || /[\u0000-\u001f\u007f"\\]/.test(label)) {
      continue;
    }
    if (!labels.some((existing) => existing.toLocaleLowerCase() === label.toLocaleLowerCase())) {
      labels.push(label);
    }
    if (labels.length === MAX_CUSTOM_LABELS) {
      break;
    }
  }
  return labels;
}

export function normalizeSearchFilters(filters = {}) {
  const value = filters && typeof filters === "object" ? filters : {};
  return {
    excludeStarred: Boolean(value.excludeStarred),
    excludeImportant: Boolean(value.excludeImportant),
    afterDate: typeof value.afterDate === "string" ? value.afterDate : "",
    beforeDate: typeof value.beforeDate === "string" ? value.beforeDate : "",
    sender: typeof value.sender === "string" ? value.sender : "",
    minSizeMb: typeof value.minSizeMb === "string" || typeof value.minSizeMb === "number"
      ? String(value.minSizeMb)
      : "",
    maxSizeMb: typeof value.maxSizeMb === "string" || typeof value.maxSizeMb === "number"
      ? String(value.maxSizeMb)
      : "",
    hasAttachment: Boolean(value.hasAttachment),
    readState: value.readState === "read" || value.readState === "unread" ? value.readState : "any",
    automatedOnly: Boolean(value.automatedOnly),
    excludeCalendarInvites: Boolean(value.excludeCalendarInvites)
  };
}

function validateDate(value, label) {
  if (!value) {
    return "";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${label} must be a valid date.`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`${label} must be a valid date.`);
  }
  return value;
}

function validateSender(value) {
  const sender = value.trim();
  if (!sender) {
    return "";
  }
  const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
  const email = /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
  if (sender.length > 254 || (!email.test(sender) && !domain.test(sender))) {
    throw new Error("Enter a valid sender email address or domain.");
  }
  return sender;
}

function validateSize(value, label) {
  if (!value) {
    return "";
  }
  const size = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(size) || size < 1 || size > MAX_SIZE_MB) {
    throw new Error(`${label} must be a whole number between 1 and ${MAX_SIZE_MB} MB.`);
  }
  return size;
}

export function validateSearchFilters(filters = {}) {
  const value = normalizeSearchFilters(filters);
  const afterDate = validateDate(value.afterDate, "After date");
  const beforeDate = validateDate(value.beforeDate, "Before date");
  if (afterDate && beforeDate && afterDate >= beforeDate) {
    throw new Error("After date must be earlier than before date.");
  }
  const sender = validateSender(value.sender);
  const minSizeMb = validateSize(value.minSizeMb, "Minimum size");
  const maxSizeMb = validateSize(value.maxSizeMb, "Maximum size");
  if (minSizeMb && maxSizeMb && minSizeMb >= maxSizeMb) {
    throw new Error("Minimum size must be smaller than maximum size.");
  }
  return { ...value, afterDate, beforeDate, sender, minSizeMb, maxSizeMb };
}

function buildSearchFilterTerms(filters) {
  const value = validateSearchFilters(filters);
  const terms = [];
  if (value.excludeStarred) {
    terms.push("-is:starred");
  }
  if (value.excludeImportant) {
    terms.push("-is:important");
  }
  if (value.afterDate) {
    terms.push(`after:${value.afterDate.replace(/-/g, "/")}`);
  }
  if (value.beforeDate) {
    terms.push(`before:${value.beforeDate.replace(/-/g, "/")}`);
  }
  if (value.sender) {
    terms.push(`from:${value.sender}`);
  }
  if (value.minSizeMb) {
    terms.push(`larger:${value.minSizeMb}M`);
  }
  if (value.maxSizeMb) {
    terms.push(`smaller:${value.maxSizeMb}M`);
  }
  if (value.hasAttachment) {
    terms.push("has:attachment");
  }
  if (value.readState === "read") {
    terms.push("is:read");
  } else if (value.readState === "unread") {
    terms.push("is:unread");
  }
  if (value.automatedOnly) {
    terms.push("{from:noreply from:no-reply from:donotreply from:do-not-reply from:notification from:notifications from:automated}");
  }
  if (value.excludeCalendarInvites) {
    terms.push("-has:calendar");
  }
  return terms;
}

function buildQuery(folderQuery, daysOld, filters) {
  const value = validateSearchFilters(filters);
  const terms = [folderQuery];
  if (!value.afterDate && !value.beforeDate) {
    terms.push(`older_than:${clampDays(daysOld)}d`);
  }
  terms.push(...buildSearchFilterTerms(value));
  return terms.join(" ");
}

export function buildGmailQuery(folderId, daysOld, filters = DEFAULT_SEARCH_FILTERS) {
  const folder = FOLDER_MAP[folderId];
  if (!folder) {
    throw new Error(`Unknown folder: ${folderId}`);
  }
  return buildQuery(folder.query, daysOld, filters);
}

export function buildCustomLabelQuery(label, daysOld, filters = DEFAULT_SEARCH_FILTERS) {
  const safeLabel = validateCustomLabel(label);
  return buildQuery(`label:"${safeLabel}" -in:spam -in:trash`, daysOld, filters);
}

export function buildTargetActionQuery(query, action, destinationLabel = "") {
  if (!TARGET_ACTION_IDS.has(action)) {
    throw new Error(`Unknown cleanup action: ${action}`);
  }
  if (action === "archive" && !/\bin:inbox\b/.test(query)) {
    return `${query} in:inbox`;
  }
  if (action === "mark-read" && !/\bis:unread\b/.test(query)) {
    return `${query} is:unread`;
  }
  if (action === "label") {
    const label = validateCustomLabel(destinationLabel);
    return `${query} -label:"${label}"`;
  }
  return query;
}

function normalizeFolderActions(value, defaultAction) {
  const stored = value && typeof value === "object" ? value : {};
  const actions = {};
  for (const folder of FOLDERS) {
    const fallback = folder.permanentOnly ? "delete" : defaultAction;
    const candidate = stored[folder.id];
    const canUseAction = folder.id === "spam"
      ? candidate === "delete" || candidate === "trash"
      : folder.id === "trash"
        ? candidate === "delete"
        : TARGET_ACTION_IDS.has(candidate);
    actions[folder.id] = canUseAction ? candidate : fallback;
  }
  return actions;
}

function normalizeCustomLabelActions(value, labels, defaultAction) {
  const stored = value && typeof value === "object" ? value : {};
  return Object.fromEntries(labels.map((label) => [
    label,
    TARGET_ACTION_IDS.has(stored[label]) ? stored[label] : defaultAction
  ]));
}

function normalizeTargetAgeDays(value, labels) {
  const stored = value && typeof value === "object" ? value : {};
  const keys = new Set([...FOLDERS.map((folder) => folder.id), ...labels.map((label) => `custom:${label}`)]);
  const result = {};
  for (const key of keys) {
    const days = Number.parseInt(stored[key], 10);
    if (Number.isFinite(days) && days >= 1) {
      result[key] = Math.min(days, 3650);
    }
  }
  return result;
}

function normalizeAgePresets(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  const presets = [];
  for (const candidate of value) {
    if (!candidate || typeof candidate.name !== "string") {
      continue;
    }
    const name = candidate.name.trim();
    if (!name || name.length > 24 || /[\u0000-\u001f\u007f]/.test(name)) {
      continue;
    }
    if (presets.some((preset) => preset.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      continue;
    }
    const days = Number.parseInt(candidate.days, 10);
    if (!Number.isFinite(days) || days < 1) {
      continue;
    }
    presets.push({ name, days: Math.min(days, 3650) });
    if (presets.length === MAX_AGE_PRESETS) {
      break;
    }
  }
  return presets;
}

function normalizeActionLimit(value) {
  const limit = Number.parseInt(value, 10);
  if (!Number.isFinite(limit) || limit < 1) {
    return DEFAULT_SETTINGS.maxPerRun;
  }
  return Math.min(limit, MAX_ACTION_ITEMS);
}

function normalizeDestinationLabel(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "";
  }
  const label = value.trim();
  return label.length <= 225 && !/[\u0000-\u001f\u007f"\\]/.test(label) ? label : "";
}

function normalizeReminderMap(value, labels) {
  const stored = value && typeof value === "object" ? value : {};
  const keys = new Set([...FOLDERS.map((folder) => folder.id), ...labels.map((label) => `custom:${label}`)]);
  const result = {};
  for (const key of keys) {
    const days = Number.parseInt(stored[key], 10);
    if ([7, 30, 90].includes(days)) {
      result[key] = days;
    }
  }
  return result;
}

function normalizeLastCleanedAt(value, labels) {
  const stored = value && typeof value === "object" ? value : {};
  const keys = new Set([...FOLDERS.map((folder) => folder.id), ...labels.map((label) => `custom:${label}`)]);
  const result = {};
  for (const key of keys) {
    const timestamp = stored[key];
    if (typeof timestamp === "string" && !Number.isNaN(Date.parse(timestamp))) {
      result[key] = new Date(timestamp).toISOString();
    }
  }
  return result;
}

function normalizeQueryFavorites(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  const favorites = [];
  for (const candidate of value) {
    if (!candidate || typeof candidate.name !== "string" || typeof candidate.query !== "string") {
      continue;
    }
    const name = candidate.name.trim();
    if (!name || name.length > 32 || /[\u0000-\u001f\u007f]/.test(name) ||
        favorites.some((item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      continue;
    }
    let query;
    try {
      query = validateCustomSearchQuery(candidate.query);
    } catch {
      continue;
    }
    favorites.push({ name, query });
    if (favorites.length === MAX_QUERY_FAVORITES) {
      break;
    }
  }
  return favorites;
}

function normalizeProfileSettings(value) {
  const stored = value && typeof value === "object" ? value : {};
  const profileSettings = { ...DEFAULT_SETTINGS, ...stored };
  profileSettings.daysOld = clampDays(profileSettings.daysOld);
  profileSettings.folders = Array.isArray(profileSettings.folders)
    ? profileSettings.folders.filter((id) => Boolean(FOLDER_MAP[id]))
    : [...DEFAULT_SETTINGS.folders];
  profileSettings.customLabels = normalizeCustomLabels(profileSettings.customLabels);
  profileSettings.filters = normalizeSearchFilters(profileSettings.filters);
  if (profileSettings.nonTrashAction !== "trash" && profileSettings.nonTrashAction !== "delete") {
    profileSettings.nonTrashAction = "trash";
  }
  profileSettings.folderActions = normalizeFolderActions(stored.folderActions, profileSettings.nonTrashAction);
  profileSettings.customLabelActions = normalizeCustomLabelActions(
    stored.customLabelActions,
    profileSettings.customLabels,
    profileSettings.nonTrashAction
  );
  profileSettings.targetAgeDays = normalizeTargetAgeDays(stored.targetAgeDays, profileSettings.customLabels);
  profileSettings.agePresets = normalizeAgePresets(profileSettings.agePresets);
  profileSettings.maxPerRun = normalizeActionLimit(profileSettings.maxPerRun);
  profileSettings.destinationLabel = normalizeDestinationLabel(profileSettings.destinationLabel);
  profileSettings.reminderDays = normalizeReminderMap(stored.reminderDays, profileSettings.customLabels);
  profileSettings.customSearchQuery = normalizeCustomSearchQuery(profileSettings.customSearchQuery);
  profileSettings.dryRun = Boolean(profileSettings.dryRun);
  return profileSettings;
}

function normalizeProfiles(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  const profiles = [];
  for (const candidate of value) {
    if (!candidate || typeof candidate.name !== "string") {
      continue;
    }
    const name = candidate.name.trim();
    if (!name || name.length > 32 || /[\u0000-\u001f\u007f]/.test(name) ||
        profiles.some((profile) => profile.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      continue;
    }
    profiles.push({ name, settings: normalizeProfileSettings(candidate.settings) });
    if (profiles.length === MAX_SAVED_PROFILES) {
      break;
    }
  }
  return profiles;
}

function normalizeGmailAccount(value) {
  if (value === "auto") {
    return value;
  }
  return typeof value === "string" && /^\d{1,2}$/.test(value) ? value : "auto";
}

export function buildGmailSearchHash(query) {
  return `#search/${encodeURIComponent(query)}`;
}

export function parseGmailAccountLabel(tabUrl) {
  if (!tabUrl || !tabUrl.startsWith(GMAIL_ORIGIN)) {
    return "";
  }
  const accountIndex = getGmailAccountIndex(tabUrl);
  if (accountIndex === null) {
    return "Gmail tab connected";
  }
  return `Gmail tab connected (account #${Number(accountIndex) + 1})`;
}

export function getGmailAccountIndex(tabUrl) {
  if (!tabUrl || !tabUrl.startsWith(GMAIL_ORIGIN)) {
    return null;
  }
  const match = tabUrl.match(/\/mail\/u\/(\d+)/);
  return match ? match[1] : null;
}

export function getGmailBaseUrl(tabUrl) {
  if (!tabUrl || !tabUrl.startsWith(GMAIL_ORIGIN)) {
    return `${GMAIL_ORIGIN}/mail/u/0/`;
  }
  const match = tabUrl.match(/^(https:\/\/mail\.google\.com\/mail\/u\/\d+\/)/);
  return match ? match[1] : `${GMAIL_ORIGIN}/mail/u/0/`;
}

/**
 * Parse Gmail's pagination range label (e.g. "1–50 of 243", "1-12 of 12",
 * or "1–50 of many") without reading any message content.
 */
export function parseGmailCountText(rawText) {
  if (!rawText || typeof rawText !== "string") {
    return null;
  }
  const text = rawText.replace(/\s+/g, " ").trim();

  // "1–50 of about 243", "1-50 of 1,243", "1–50 of over 50", or "1–50 of 50+"
  const ofNumber = text.match(/\bof\s+(?:(about|over)\s+)?([\d,]+)(\+)?/i);
  if (ofNumber) {
    const count = Number.parseInt(ofNumber[2].replace(/,/g, ""), 10);
    const hasPlus = Boolean(ofNumber[3]);
    const qualifier = (ofNumber[1] || "").toLowerCase();
    const approximate = qualifier === "about" || qualifier === "over" || hasPlus;
    if (Number.isFinite(count) && count >= 0) {
      return {
        count,
        approximate,
        display: hasPlus || qualifier === "over" ? `${count.toLocaleString()}+` : count.toLocaleString()
      };
    }
  }

  // "1–50 of many"
  const ofMany = text.match(/\d[\d,]*\s*[–-]\s*([\d,]+)\s+of\s+many\b/i);
  if (ofMany) {
    const count = Number.parseInt(ofMany[1].replace(/,/g, ""), 10);
    if (Number.isFinite(count) && count > 0) {
      return {
        count,
        approximate: true,
        display: `${count.toLocaleString()}+`
      };
    }
  }

  // Bare "50+" or "100+" labels
  const barePlus = text.match(/\b(\d[\d,]*)\+/);
  if (barePlus) {
    const count = Number.parseInt(barePlus[1].replace(/,/g, ""), 10);
    if (Number.isFinite(count) && count > 0) {
      return {
        count,
        approximate: true,
        display: `${count.toLocaleString()}+`
      };
    }
  }

  return null;
}

export async function getSettings() {
  const stored = await chrome.storage.local.get("settings");
  const storedSettings = migrateSettings(stored.settings || {});
  const merged = { ...DEFAULT_SETTINGS, ...storedSettings };
  merged.daysOld = clampDays(merged.daysOld);
  merged.folders = Array.isArray(merged.folders)
    ? merged.folders.filter((id) => Boolean(FOLDER_MAP[id]))
    : [...DEFAULT_SETTINGS.folders];
  merged.customLabels = normalizeCustomLabels(merged.customLabels);
  merged.filters = normalizeSearchFilters(merged.filters);
  if (merged.nonTrashAction !== "trash" && merged.nonTrashAction !== "delete") {
    merged.nonTrashAction = "trash";
  }
  merged.folderActions = normalizeFolderActions(storedSettings.folderActions, merged.nonTrashAction);
  merged.customLabelActions = normalizeCustomLabelActions(
    storedSettings.customLabelActions,
    merged.customLabels,
    merged.nonTrashAction
  );
  merged.targetAgeDays = normalizeTargetAgeDays(storedSettings.targetAgeDays, merged.customLabels);
  merged.agePresets = normalizeAgePresets(merged.agePresets);
  merged.maxPerRun = normalizeActionLimit(merged.maxPerRun);
  merged.safetyLimit = clampSafetyLimit(merged.safetyLimit);
  merged.destinationLabel = normalizeDestinationLabel(merged.destinationLabel);
  merged.reminderDays = normalizeReminderMap(storedSettings.reminderDays, merged.customLabels);
  merged.lastCleanedAt = normalizeLastCleanedAt(storedSettings.lastCleanedAt, merged.customLabels);
  merged.profiles = normalizeProfiles(merged.profiles);
  merged.queryFavorites = normalizeQueryFavorites(merged.queryFavorites);
  merged.customSearchQuery = normalizeCustomSearchQuery(merged.customSearchQuery);
  merged.gmailAccount = normalizeGmailAccount(merged.gmailAccount);
  merged.onboardingCompleted = Boolean(merged.onboardingCompleted);
  merged.sortResultsByCount = Boolean(merged.sortResultsByCount);
  merged.deduplicateTargets = merged.deduplicateTargets !== false;
  merged.readOnlyMode = Boolean(merged.readOnlyMode);
  merged.highContrast = Boolean(merged.highContrast);
  merged.locale = normalizeLocale(merged.locale);
  merged.theme = ["system", "light", "dark"].includes(merged.theme) ? merged.theme : "system";
  merged.compactLayout = Boolean(merged.compactLayout);
  merged.lastActiveTab = merged.lastActiveTab === "history" ? "history" : "clean";
  merged.desktopNotifications = Boolean(merged.desktopNotifications);
  merged.previewTourDismissed = Boolean(merged.previewTourDismissed);
  merged.historyEnabled = merged.historyEnabled !== false;
  merged.recordScanHistory = Boolean(merged.recordScanHistory);
  merged.historyRetentionDays = clampDays(merged.historyRetentionDays);
  merged.exportFields = normalizeExportFields(merged.exportFields);
  merged.dryRun = Boolean(merged.dryRun);
  return merged;
}

export async function saveSettings(partial) {
  const current = await getSettings();
  const next = { ...current, ...partial };
  if (partial.filters) {
    next.filters = { ...current.filters, ...partial.filters };
  }
  if (partial.folderActions) {
    next.folderActions = { ...partial.folderActions };
  }
  if (partial.customLabelActions) {
    next.customLabelActions = { ...partial.customLabelActions };
  }
  if (partial.targetAgeDays) {
    next.targetAgeDays = { ...partial.targetAgeDays };
  }
  next.daysOld = clampDays(next.daysOld);
  next.folders = Array.isArray(next.folders)
    ? next.folders.filter((id) => Boolean(FOLDER_MAP[id]))
    : [...DEFAULT_SETTINGS.folders];
  next.customLabels = normalizeCustomLabels(next.customLabels);
  next.filters = normalizeSearchFilters(next.filters);
  if (next.nonTrashAction !== "trash" && next.nonTrashAction !== "delete") {
    next.nonTrashAction = "trash";
  }
  next.folderActions = normalizeFolderActions(next.folderActions, next.nonTrashAction);
  next.customLabelActions = normalizeCustomLabelActions(
    next.customLabelActions,
    next.customLabels,
    next.nonTrashAction
  );
  next.targetAgeDays = normalizeTargetAgeDays(next.targetAgeDays, next.customLabels);
  next.agePresets = normalizeAgePresets(next.agePresets);
  next.maxPerRun = normalizeActionLimit(next.maxPerRun);
  next.safetyLimit = clampSafetyLimit(next.safetyLimit);
  next.destinationLabel = normalizeDestinationLabel(next.destinationLabel);
  next.reminderDays = normalizeReminderMap(next.reminderDays, next.customLabels);
  next.lastCleanedAt = normalizeLastCleanedAt(next.lastCleanedAt, next.customLabels);
  next.profiles = normalizeProfiles(next.profiles);
  next.queryFavorites = normalizeQueryFavorites(next.queryFavorites);
  next.customSearchQuery = normalizeCustomSearchQuery(next.customSearchQuery);
  next.gmailAccount = normalizeGmailAccount(next.gmailAccount);
  next.onboardingCompleted = Boolean(next.onboardingCompleted);
  next.sortResultsByCount = Boolean(next.sortResultsByCount);
  next.deduplicateTargets = next.deduplicateTargets !== false;
  next.readOnlyMode = Boolean(next.readOnlyMode);
  next.highContrast = Boolean(next.highContrast);
  next.locale = normalizeLocale(next.locale);
  next.theme = ["system", "light", "dark"].includes(next.theme) ? next.theme : "system";
  next.compactLayout = Boolean(next.compactLayout);
  next.lastActiveTab = next.lastActiveTab === "history" ? "history" : "clean";
  next.desktopNotifications = Boolean(next.desktopNotifications);
  next.previewTourDismissed = Boolean(next.previewTourDismissed);
  next.historyEnabled = next.historyEnabled !== false;
  next.recordScanHistory = Boolean(next.recordScanHistory);
  next.historyRetentionDays = clampDays(next.historyRetentionDays);
  next.exportFields = normalizeExportFields(next.exportFields);
  next.dryRun = Boolean(next.dryRun);
  await chrome.storage.local.set({ settings: next });
  return next;
}

export async function getHistory() {
  const stored = await chrome.storage.local.get("history");
  return Array.isArray(stored.history) ? stored.history : [];
}

export async function appendHistory(entry) {
  const currentSettings = await getSettings();
  if (currentSettings.historyEnabled === false) {
    return getHistory();
  }
  const current = await getHistory();
  const next = pruneHistoryByRetention([entry, ...current], currentSettings.historyRetentionDays).slice(0, MAX_HISTORY_ITEMS);
  await chrome.storage.local.set({ history: next });
  return next;
}

export async function clearHistory() {
  await chrome.storage.local.set({ history: [] });
}

export function formatRelativeDate(iso) {
  if (!iso) {
    return "Never";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function explainResultPrecision(approximate) {
  return approximate
    ? "Counts marked with + are estimates: Gmail reports “of many” or “about”, so the total may be larger."
    : "Exact count reported directly by Gmail for the current search query.";
}

export function buildCountComparison(target, result) {
  const remainingCount = Math.max(0, Number(result?.remainingCount) || 0);
  const processedCount = Math.max(0, Number(result?.processedCount) || 0);
  const afterDisplay = result?.remainingDisplay || remainingCount.toLocaleString();
  return {
    id: target.id,
    label: target.label,
    beforeCount: target.count,
    beforeDisplay: target.display || String(target.count),
    afterCount: remainingCount,
    afterDisplay: result?.remainingApproximate && !afterDisplay.endsWith("+") ? `${afterDisplay}+` : afterDisplay,
    processedCount
  };
}

export function summarizeScanBreakdown(items) {
  const counts = new Map();
  for (const item of items || []) {
    const current = counts.get(item.action) || { count: 0, approximate: false };
    current.count += Number(item.count) || 0;
    current.approximate = current.approximate || Boolean(item.approximate);
    counts.set(item.action, current);
  }
  return [...counts.entries()].map(([action, info]) => ({
    action,
    count: info.count,
    approximate: info.approximate
  }));
}

export function sortScanItems(items, byCount = false) {
  const list = Array.isArray(items) ? [...items] : [];
  if (!byCount) {
    return list;
  }
  return list.sort((left, right) => (Number(right.count) || 0) - (Number(left.count) || 0));
}

export async function getScanProgress() {
  const stored = await chrome.storage.local.get("scanProgress");
  return stored.scanProgress && typeof stored.scanProgress === "object" ? stored.scanProgress : null;
}

export async function saveScanProgress(progress) {
  await chrome.storage.local.set({ scanProgress: progress });
}

export async function clearScanProgress() {
  await chrome.storage.local.remove("scanProgress");
}

export function formatPartialFailureReport(failures) {
  if (!Array.isArray(failures) || failures.length === 0) {
    return "";
  }
  return failures
    .map((item) => `${item.label}: ${item.error || "Unknown error"} (${item.processedCount || 0} processed)`)
    .join("; ");
}

export const GMAIL_MESSAGE_TIMEOUT_MS = 25000;

export function classifyTabError(error) {
  const msg = String(error?.message || error || "");
  if (/timeout|timed out/i.test(msg)) {
    return "Gmail tab did not respond in time. Keep the Gmail tab open and try again.";
  }
  if (/receiving end does not exist|could not establish connection/i.test(msg)) {
    return "Lost connection to the Gmail tab. Refresh Gmail and run the scan again.";
  }
  return msg || "Unexpected Gmail tab error.";
}

export function deduplicateTargetQueries(targets) {
  if (!Array.isArray(targets)) {
    return [];
  }
  const seenExclusions = [];
  return targets.map((target) => {
    const query = seenExclusions.length
      ? `${target.query} ${seenExclusions.join(" ")}`
      : target.query;
    if (typeof target.id === "string" && target.id.startsWith("custom:")) {
      const label = target.id.slice("custom:".length);
      if (label) {
        seenExclusions.push(`-label:"${label}"`);
      }
    } else if (FOLDER_MAP[target.id] && !FOLDER_MAP[target.id].permanentOnly) {
      seenExclusions.push(`-category:${target.id}`);
    }
    return { ...target, query };
  });
}

export function parseNestedLabel(label) {
  const safe = validateCustomLabel(label);
  const parts = safe.split("/").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) {
    throw new Error("Enter a valid Gmail label name.");
  }
  return {
    full: parts.join("/"),
    parent: parts.length > 1 ? parts.slice(0, -1).join("/") : "",
    leaf: parts[parts.length - 1],
    depth: parts.length - 1
  };
}

export function filterLabelsByQuery(labels, query) {
  const list = Array.isArray(labels) ? labels : [];
  const term = typeof query === "string" ? query.trim().toLocaleLowerCase() : "";
  if (!term) {
    return list;
  }
  return list.filter((label) => String(label).toLocaleLowerCase().includes(term));
}

export function isTransientUiFailure(message) {
  return /timed out|still showing a previous action|did not confirm|did not open|temporarily unavailable/i.test(
    String(message || "")
  );
}

export const LARGE_CLEANUP_THRESHOLD = 100;

export function requiresTypedConfirmation(totalCount, threshold = LARGE_CLEANUP_THRESHOLD) {
  return (Number(totalCount) || 0) >= threshold;
}

export const MAX_SCAN_AGE_MS = 5 * 60 * 1000;

export function isScanFresh(scannedAtIso, nowMs = Date.now(), maxAgeMs = MAX_SCAN_AGE_MS) {
  const scannedMs = Date.parse(scannedAtIso || "");
  if (Number.isNaN(scannedMs)) {
    return false;
  }
  return nowMs - scannedMs <= maxAgeMs;
}

export function applyPostScanGuard(query, scannedAtIso) {
  if (!query || !scannedAtIso) {
    return query;
  }
  const date = new Date(scannedAtIso);
  if (Number.isNaN(date.getTime()) || /\bbefore:\d{4}\/\d{2}\/\d{2}\b/.test(query)) {
    return query;
  }
  const nextDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1));
  const y = nextDay.getUTCFullYear();
  const m = String(nextDay.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nextDay.getUTCDate()).padStart(2, "0");
  return `${query} before:${y}/${m}/${d}`;
}

export function clampSafetyLimit(value) {
  const num = Number.parseInt(value, 10);
  if (!Number.isFinite(num) || num < 10) {
    return 1000;
  }
  return Math.min(num, 10000);
}

export function buildRestoreFromTrashQuery(daysOld = 30) {
  return `in:trash older_than:${clampDays(daysOld)}d`;
}

export function formatDryRunSummary(items) {
  const active = (Array.isArray(items) ? items : []).filter((item) => (Number(item.count) || 0) > 0);
  if (active.length === 0) {
    return "Dry-run: 0 matching conversations would be changed.";
  }
  const byAction = {};
  for (const item of active) {
    byAction[item.action] = (byAction[item.action] || 0) + (Number(item.count) || 0);
  }
  const parts = Object.entries(byAction).map(([action, count]) => `${count.toLocaleString()} ${action}`);
  return `Dry-run simulation (no changes made): ${parts.join(", ")} across ${active.length} target(s).`;
}

export function buildCompletionReport({ actionTotals = {}, completedTargets = [], partialFailures = [], limitReached = false }) {
  const totalProcessed = Object.values(actionTotals).reduce((sum, count) => sum + (Number(count) || 0), 0);
  return {
    totalProcessed,
    completedCount: completedTargets.length,
    failureCount: partialFailures.length,
    limitReached: Boolean(limitReached),
    headline: `Processed ${totalProcessed.toLocaleString()} conversation(s) across ${completedTargets.length} folder(s)` +
      (partialFailures.length ? ` with ${partialFailures.length} failure(s)` : "") +
      (limitReached ? " (run limit reached)" : "") + "."
  };
}

export const SUPPORTED_LOCALES = ["en", "es", "ar"];

export const UI_STRINGS = {
  en: { scan: "Scan open Gmail tab", cleanTab: "Clean", historyTab: "History" },
  es: { scan: "Escanear pestaña de Gmail", cleanTab: "Limpiar", historyTab: "Historial" },
  ar: { scan: "فحص تبويب Gmail المفتوح", cleanTab: "تنظيف", historyTab: "السجل" }
};

export function normalizeLocale(locale) {
  return SUPPORTED_LOCALES.includes(locale) ? locale : "en";
}

export function translateUi(key, locale = "en") {
  const safe = normalizeLocale(locale);
  return UI_STRINGS[safe]?.[key] || UI_STRINGS.en[key] || key;
}

export const RTL_LOCALES = new Set(["ar", "he", "fa", "ur"]);

export function getLocaleDirection(locale = "en") {
  return RTL_LOCALES.has(String(locale || "").split("-")[0]) ? "rtl" : "ltr";
}

export function formatBadgeCount(count) {
  const num = Math.max(0, Math.floor(Number(count) || 0));
  if (num === 0) {
    return "";
  }
  return num > 999 ? "999+" : String(num);
}

export function serializeSettingsExport(settingsObj) {
  return JSON.stringify({
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    settings: settingsObj || DEFAULT_SETTINGS
  }, null, 2);
}

export function parseImportedSettings(rawJson) {
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Settings file is not valid JSON.");
  }
  const payload = parsed && typeof parsed === "object" && parsed.settings && typeof parsed.settings === "object"
    ? parsed.settings
    : parsed;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Settings file must contain a JSON object.");
  }
  return payload;
}

export function getProfilesForAccount(profiles, accountIndex = "auto") {
  const list = Array.isArray(profiles) ? profiles : [];
  if (accountIndex === "auto" || accountIndex === null || accountIndex === undefined) {
    return list;
  }
  const target = String(accountIndex);
  return list.filter((profile) => {
    const bound = profile?.settings?.gmailAccount;
    return !bound || bound === "auto" || String(bound) === target;
  });
}

export function pruneHistoryByRetention(entries, retentionDays = 90, nowMs = Date.now()) {
  const cutoffMs = nowMs - clampDays(retentionDays) * 24 * 60 * 60 * 1000;
  return (Array.isArray(entries) ? entries : []).filter((entry) => {
    const ts = Date.parse(entry?.timestamp || "");
    return Number.isNaN(ts) || ts >= cutoffMs;
  });
}

export function filterHistoryEntries(entries, { query = "", status = "all" } = {}) {
  const term = String(query || "").trim().toLocaleLowerCase();
  return (Array.isArray(entries) ? entries : []).filter((entry) => {
    if (status && status !== "all") {
      if (status === "dry-run" && entry?.mode !== "dry-run") return false;
      if (status === "error" && entry?.status !== "error") return false;
      if (status === "success" && (entry?.status !== "success" || entry?.mode === "dry-run")) return false;
    }
    if (!term) return true;
    const haystack = [
      ...(Array.isArray(entry?.folders) ? entry.folders : []),
      entry?.error || "",
      entry?.mode || "",
      entry?.destinationLabel || ""
    ].join(" ").toLocaleLowerCase();
    return haystack.includes(term);
  });
}

export function escapeCsvCell(value) {
  const str = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatHistoryCsv(entries, fields = ["timestamp", "mode", "status", "totalCount", "folders", "error"]) {
  const cols = Array.isArray(fields) && fields.length ? fields : ["timestamp", "mode", "status", "totalCount"];
  const header = cols.map(escapeCsvCell).join(",");
  const rows = (Array.isArray(entries) ? entries : []).map((entry) =>
    cols.map((field) => escapeCsvCell(entry?.[field])).join(",")
  );
  return [header, ...rows].join("\n");
}

export const HISTORY_EXPORT_FIELDS = ["timestamp", "mode", "status", "totalCount", "folders", "destinationLabel", "error"];

export function normalizeExportFields(fields) {
  if (!Array.isArray(fields)) {
    return ["timestamp", "mode", "status", "totalCount", "folders", "error"];
  }
  const allowed = fields.filter((field) => HISTORY_EXPORT_FIELDS.includes(field));
  return allowed.length ? [...new Set(allowed)] : ["timestamp", "mode", "status", "totalCount"];
}

export function getHistoryEntryLabel(entry) {
  if (entry?.status === "error") return "Stopped";
  if (entry?.mode === "dry-run") return "Dry-run (no changes)";
  if (entry?.mode === "scan") return "Scan only";
  return "Cleaned";
}

export const SETTINGS_SCHEMA_VERSION = 2;

export function migrateSettings(raw) {
  const obj = raw && typeof raw === "object" ? { ...raw } : {};
  const version = Number.parseInt(obj.schemaVersion, 10) || 1;
  if (version < 2) {
    if (typeof obj.deduplicateTargets === "undefined") {
      obj.deduplicateTargets = true;
    }
    if (typeof obj.historyEnabled === "undefined") {
      obj.historyEnabled = true;
    }
    obj.schemaVersion = 2;
  }
  return obj;
}

export function buildPrivacyDiagnostics({ settingsCount = 0, historyCount = 0, hasPendingScan = false } = {}) {
  return {
    oauthConfigured: false,
    externalNetworkCalls: 0,
    readsMessageBodies: false,
    storageScope: "chrome.storage.local",
    settingsKeys: settingsCount,
    historyEntries: historyCount,
    hasPendingScan: Boolean(hasPendingScan)
  };
}

export function buildSanitizedSupportReport(settingsObj = {}, historyEntries = [], appVersion = "") {
  const safeSettings = settingsObj || {};
  return {
    version: appVersion || "unknown",
    schemaVersion: safeSettings.schemaVersion || SETTINGS_SCHEMA_VERSION,
    folderCount: Array.isArray(safeSettings.folders) ? safeSettings.folders.length : 0,
    customLabelCount: Array.isArray(safeSettings.customLabels) ? safeSettings.customLabels.length : 0,
    dryRun: Boolean(safeSettings.dryRun),
    readOnlyMode: Boolean(safeSettings.readOnlyMode),
    historyCount: Array.isArray(historyEntries) ? historyEntries.length : 0,
    locale: normalizeLocale(safeSettings.locale),
    theme: ["system", "light", "dark"].includes(safeSettings.theme) ? safeSettings.theme : "system"
  };
}

export function isAccountSessionMismatch(scannedAccountLabel, activeTabUrl) {
  const scannedMatch = String(scannedAccountLabel || "").match(/account #(\d+)/i);
  const activeIndex = getGmailAccountIndex(activeTabUrl || "");
  if (!scannedMatch || activeIndex === null) {
    return false;
  }
  return Number(scannedMatch[1]) - 1 !== Number(activeIndex);
}

export function isSupportedChromiumBrowser(userAgent = "") {
  const ua = String(userAgent || "");
  return /\b(Chrome|Edg|Brave|Chromium)\//i.test(ua);
}

export function checkBrowserCompatibility(env = {}) {
  const hasTabs = Boolean(env.hasTabs);
  const hasScripting = Boolean(env.hasScripting);
  const hasStorage = Boolean(env.hasStorage);
  const missing = [];
  if (!hasTabs) missing.push("tabs");
  if (!hasScripting) missing.push("scripting");
  if (!hasStorage) missing.push("storage");
  return {
    compatible: missing.length === 0,
    missing
  };
}

export function compareVersions(current, latest) {
  const parse = (v) => String(v || "0.0.0").replace(/^v/i, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  const a = parse(current);
  const b = parse(latest);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av !== bv) {
      return av < bv ? -1 : 1;
    }
  }
  return 0;
}

export function evaluateManualUpdateCheck(currentVersion, latestVersion) {
  const cmp = compareVersions(currentVersion, latestVersion);
  if (cmp < 0) return { updateAvailable: true, message: `Update available: ${latestVersion} (installed: ${currentVersion}).` };
  if (cmp === 0) return { updateAvailable: false, message: `Up to date (${currentVersion}).` };
  return { updateAvailable: false, message: `Installed version (${currentVersion}) is newer than ${latestVersion}.` };
}

export function escapeGmailQueryLiteral(value) {
  return String(value ?? "").replace(/[\\"]/g, "\\$&").replace(/[\u0000-\u001f\u007f]/g, " ").trim();
}

export function estimateBatchPasses(itemCount, pageSize = 50) {
  const total = Math.max(0, Math.floor(Number(itemCount) || 0));
  const size = Math.max(1, Math.floor(Number(pageSize) || 50));
  return total === 0 ? 0 : Math.ceil(total / size);
}

export function countActiveFilters(filters = {}) {
  const value = normalizeSearchFilters(filters);
  let count = 0;
  if (value.excludeStarred) count += 1;
  if (value.excludeImportant) count += 1;
  if (value.afterDate) count += 1;
  if (value.beforeDate) count += 1;
  if (value.sender.trim()) count += 1;
  if (value.minSizeMb) count += 1;
  if (value.maxSizeMb) count += 1;
  if (value.hasAttachment) count += 1;
  if (value.readState !== "any") count += 1;
  if (value.automatedOnly) count += 1;
  if (value.excludeCalendarInvites) count += 1;
  return count;
}

export function formatSizeRangeSummary(minSizeMb, maxSizeMb) {
  const min = String(minSizeMb ?? "").trim();
  const max = String(maxSizeMb ?? "").trim();
  if (min && max) return `${min}–${max} MB`;
  if (min) return `> ${min} MB`;
  if (max) return `< ${max} MB`;
  return "";
}

export function countSelectedTargets(settingsObj = {}) {
  const folders = Array.isArray(settingsObj?.folders) ? settingsObj.folders.length : 0;
  const labels = Array.isArray(settingsObj?.customLabels) ? settingsObj.customLabels.length : 0;
  return folders + labels;
}

export function isPermanentAction(action) {
  return action === "delete";
}

export function formatReminderSummary(intervalDays, lastCleanedIso, nowMs = Date.now()) {
  const interval = Number.parseInt(intervalDays, 10);
  if (!Number.isFinite(interval) || interval < 1) {
    return "";
  }
  const lastMs = Date.parse(lastCleanedIso || "");
  if (Number.isNaN(lastMs)) {
    return `Every ${interval}d · due now`;
  }
  const daysLeft = Math.ceil((lastMs + interval * 86400000 - nowMs) / 86400000);
  return daysLeft <= 0 ? `Every ${interval}d · due now` : `Every ${interval}d · ${daysLeft}d left`;
}

export function validateMaxItems(value, min = 1, max = 10000) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new Error(`Value must be a whole number between ${min} and ${max}.`);
  }
  return num;
}

export function isGmailSearchHash(hash) {
  return typeof hash === "string" && /^#search\/.+/.test(hash.trim());
}

export function normalizeToastText(raw) {
  return String(raw ?? "").replace(/\s+/g, " ").trim();
}

export function buildActionAuditSummary(actionTotals = {}) {
  const parts = Object.entries(actionTotals || {})
    .filter(([, count]) => Number(count) > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([action, count]) => `${action}:${Number(count)}`);
  return parts.length ? parts.join(" | ") : "none";
}

export function getHistoryStats(entries) {
  const list = Array.isArray(entries) ? entries : [];
  let dryRuns = 0;
  let errors = 0;
  let scanOnly = 0;
  let totalConversations = 0;
  for (const entry of list) {
    if (entry?.mode === "dry-run") dryRuns += 1;
    else if (entry?.mode === "scan") scanOnly += 1;
    else if (entry?.status === "error") errors += 1;
    else totalConversations += Number(entry?.totalCount) || 0;
  }
  return { totalRuns: list.length, dryRuns, scanOnly, errors, totalConversations };
}

export function deduplicateHistoryEntries(entries) {
  const seen = new Set();
  const result = [];
  for (const entry of Array.isArray(entries) ? entries : []) {
    const key = entry?.id ? String(entry.id) : null;
    if (key && seen.has(key)) {
      continue;
    }
    if (key) seen.add(key);
    result.push(entry);
  }
  return result;
}

export function formatDurationMs(ms) {
  const value = Math.max(0, Math.round(Number(ms) || 0));
  if (value < 1000) return `${value} ms`;
  const seconds = (value / 1000).toFixed(1);
  return `${seconds}s`;
}

export function supportsClipboardApi(navObj = typeof navigator !== "undefined" ? navigator : null) {
  return Boolean(navObj?.clipboard && typeof navObj.clipboard.writeText === "function");
}

export function parseVersionTag(tag) {
  const match = String(tag ?? "").trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
  if (!match) {
    return null;
  }
  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
    patch: Number.parseInt(match[3], 10),
    prerelease: match[4] || ""
  };
}

export function computeElapsedMs(startedAtIso, finishedAtIso) {
  const startMs = Date.parse(startedAtIso || "");
  const endMs = Date.parse(finishedAtIso || "");
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return null;
  }
  return endMs - startMs;
}
