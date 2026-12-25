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
  automatedOnly: false
};

export const DEFAULT_SETTINGS = {
  daysOld: 30,
  folders: ["spam", "trash"],
  customLabels: [],
  filters: { ...DEFAULT_SEARCH_FILTERS },
  nonTrashAction: "trash",
  dryRun: false
};

export const MAX_CUSTOM_LABELS = 25;
const MAX_SIZE_MB = 10240;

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
    automatedOnly: Boolean(value.automatedOnly)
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

export function buildGmailSearchHash(query) {
  return `#search/${encodeURIComponent(query)}`;
}

export function parseGmailAccountLabel(tabUrl) {
  if (!tabUrl || !tabUrl.startsWith(GMAIL_ORIGIN)) {
    return "";
  }
  const match = tabUrl.match(/\/mail\/u\/(\d+)/);
  if (match) {
    return `Gmail tab connected (account #${Number(match[1]) + 1})`;
  }
  return "Gmail tab connected";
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

  // "1–50 of about 243" or "1-50 of 1,243"
  const ofNumber = text.match(/\bof\s+(?:about\s+)?([\d,]+)\b/i);
  if (ofNumber) {
    const count = Number.parseInt(ofNumber[1].replace(/,/g, ""), 10);
    if (Number.isFinite(count) && count >= 0) {
      return {
        count,
        approximate: /\babout\b/i.test(text),
        display: count.toLocaleString()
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

  return null;
}

export async function getSettings() {
  const stored = await chrome.storage.local.get("settings");
  const merged = { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };
  merged.daysOld = clampDays(merged.daysOld);
  merged.folders = Array.isArray(merged.folders)
    ? merged.folders.filter((id) => Boolean(FOLDER_MAP[id]))
    : [...DEFAULT_SETTINGS.folders];
  merged.customLabels = normalizeCustomLabels(merged.customLabels);
  merged.filters = normalizeSearchFilters(merged.filters);
  if (merged.nonTrashAction !== "trash" && merged.nonTrashAction !== "delete") {
    merged.nonTrashAction = "trash";
  }
  merged.dryRun = Boolean(merged.dryRun);
  return merged;
}

export async function saveSettings(partial) {
  const current = await getSettings();
  const next = { ...current, ...partial };
  if (partial.filters) {
    next.filters = { ...current.filters, ...partial.filters };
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
  next.dryRun = Boolean(next.dryRun);
  await chrome.storage.local.set({ settings: next });
  return next;
}

export async function getHistory() {
  const stored = await chrome.storage.local.get("history");
  return Array.isArray(stored.history) ? stored.history : [];
}

export async function appendHistory(entry) {
  const current = await getHistory();
  const next = [entry, ...current].slice(0, MAX_HISTORY_ITEMS);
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
