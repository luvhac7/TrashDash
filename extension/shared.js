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

export const DEFAULT_SETTINGS = {
  daysOld: 30,
  folders: ["spam", "trash"],
  nonTrashAction: "trash",
  dryRun: false
};

export function clampDays(value) {
  const num = Number.parseInt(value, 10);
  if (!Number.isFinite(num) || num < 1) {
    return 1;
  }
  return Math.min(num, 3650);
}

export function buildGmailQuery(folderId, daysOld) {
  const folder = FOLDER_MAP[folderId];
  if (!folder) {
    throw new Error(`Unknown folder: ${folderId}`);
  }
  return `${folder.query} older_than:${clampDays(daysOld)}d`;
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
  if (merged.nonTrashAction !== "trash" && merged.nonTrashAction !== "delete") {
    merged.nonTrashAction = "trash";
  }
  merged.dryRun = Boolean(merged.dryRun);
  return merged;
}

export async function saveSettings(partial) {
  const current = await getSettings();
  const next = { ...current, ...partial };
  next.daysOld = clampDays(next.daysOld);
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
