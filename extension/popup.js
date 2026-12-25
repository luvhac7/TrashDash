import {
  DEFAULT_SETTINGS,
  FOLDERS,
  GMAIL_ORIGIN,
  MAX_CUSTOM_LABELS,
  appendHistory,
  buildCustomLabelQuery,
  buildGmailQuery,
  buildGmailSearchHash,
  clampDays,
  clearHistory,
  formatRelativeDate,
  getGmailBaseUrl,
  getHistory,
  getSettings,
  parseGmailAccountLabel,
  saveSettings,
  validateCustomLabel,
  validateSearchFilters
} from "./shared.js";

const PRESET_DAYS = new Set(["7", "14", "30", "60", "90", "180", "365"]);

const elements = {
  tabStatus: document.querySelector("#tab-status"),
  openGmailBtn: document.querySelector("#open-gmail-btn"),
  noTabBanner: document.querySelector("#no-tab-banner"),
  openGmailBannerBtn: document.querySelector("#open-gmail-banner-btn"),
  tabs: [...document.querySelectorAll(".tab")],
  panels: {
    clean: document.querySelector("#panel-clean"),
    history: document.querySelector("#panel-history")
  },
  folderList: document.querySelector("#folder-list"),
  customLabelInput: document.querySelector("#custom-label-input"),
  addCustomLabel: document.querySelector("#add-custom-label"),
  customLabelList: document.querySelector("#custom-label-list"),
  advancedFilters: document.querySelector("#advanced-filters"),
  excludeStarred: document.querySelector("#exclude-starred-toggle"),
  excludeImportant: document.querySelector("#exclude-important-toggle"),
  afterDate: document.querySelector("#after-date-input"),
  beforeDate: document.querySelector("#before-date-input"),
  senderFilter: document.querySelector("#sender-filter-input"),
  minSize: document.querySelector("#min-size-input"),
  maxSize: document.querySelector("#max-size-input"),
  hasAttachment: document.querySelector("#has-attachment-toggle"),
  readState: document.querySelector("#read-state-select"),
  automatedOnly: document.querySelector("#automated-only-toggle"),
  selectDefaultFolders: document.querySelector("#select-default-folders"),
  ageSelect: document.querySelector("#age-select"),
  customAgeWrap: document.querySelector("#custom-age-wrap"),
  customAgeInput: document.querySelector("#custom-age-input"),
  nonTrashActionRow: document.querySelector("#non-trash-action-row"),
  nonTrashAction: document.querySelector("#non-trash-action"),
  dryRunToggle: document.querySelector("#dry-run-toggle"),
  scanButton: document.querySelector("#scan-button"),
  progressWrap: document.querySelector("#progress-wrap"),
  progressBar: document.querySelector("#progress-bar"),
  progressText: document.querySelector("#progress-text"),
  results: document.querySelector("#results"),
  resultsAgePill: document.querySelector("#results-age-pill"),
  breakdownList: document.querySelector("#breakdown-list"),
  totalCount: document.querySelector("#total-count"),
  approxNote: document.querySelector("#approx-note"),
  actionButton: document.querySelector("#action-button"),
  confirmCard: document.querySelector("#confirm-card"),
  confirmSummary: document.querySelector("#confirm-summary"),
  confirmWarning: document.querySelector("#confirm-warning"),
  cancelConfirm: document.querySelector("#cancel-confirm"),
  confirmCleanup: document.querySelector("#confirm-cleanup"),
  status: document.querySelector("#status"),
  historyList: document.querySelector("#history-list"),
  exportHistory: document.querySelector("#export-history"),
  clearHistory: document.querySelector("#clear-history")
};

let settings = { ...DEFAULT_SETTINGS };
let activeGmailTab = null;
let lastScan = null;
let busy = false;

function setStatus(message, tone = "") {
  elements.status.textContent = message;
  elements.status.className = "status" + (tone ? ` ${tone}` : "");
}

function setProgress(visible, fraction = 0, text = "") {
  elements.progressWrap.hidden = !visible;
  elements.progressBar.style.width = `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`;
  elements.progressText.textContent = text;
}

function setBusy(isBusy) {
  busy = isBusy;
  elements.scanButton.disabled = isBusy || !activeGmailTab;
  elements.actionButton.disabled = isBusy;
  elements.confirmCleanup.disabled = isBusy;
  elements.cancelConfirm.disabled = isBusy;
  elements.selectDefaultFolders.disabled = isBusy;
  updateAgeFilterAvailability();
  elements.nonTrashAction.disabled = isBusy;
  elements.dryRunToggle.disabled = isBusy;
  elements.customLabelInput.disabled = isBusy;
  elements.addCustomLabel.disabled = isBusy;
  for (const control of elements.advancedFilters.querySelectorAll("input, select")) {
    control.disabled = isBusy;
  }
  for (const control of elements.folderList.querySelectorAll("input, button")) {
    control.disabled = isBusy;
  }
  for (const control of elements.customLabelList.querySelectorAll("input, button")) {
    control.disabled = isBusy;
  }
}

async function findGmailTab() {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeTab?.url?.startsWith(`${GMAIL_ORIGIN}/`)) {
    return activeTab;
  }
  const gmailTabs = await chrome.tabs.query({ url: `${GMAIL_ORIGIN}/*` });
  return gmailTabs[0] || null;
}

async function refreshGmailTabState() {
  activeGmailTab = await findGmailTab();
  if (activeGmailTab) {
    elements.tabStatus.textContent = parseGmailAccountLabel(activeGmailTab.url);
    elements.openGmailBtn.hidden = true;
    elements.noTabBanner.hidden = true;
    elements.scanButton.disabled = busy;
  } else {
    elements.tabStatus.textContent = "No Gmail tab open";
    elements.openGmailBtn.hidden = false;
    elements.noTabBanner.hidden = false;
    elements.scanButton.disabled = true;
  }
}

async function ensureContentScript(tabId) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: "PING" });
    if (res?.ok) {
      return;
    }
  } catch {
    // Content script not injected yet.
  }

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  });
}

async function sendToGmailTab(tabId, message) {
  await ensureContentScript(tabId);
  const response = await chrome.tabs.sendMessage(tabId, message);
  if (!response) {
    throw new Error("No response from Gmail tab. Try refreshing Gmail and scanning again.");
  }
  return response;
}

async function openSearchInGmail(query) {
  const hash = buildGmailSearchHash(query);
  if (activeGmailTab) {
    const url = `${getGmailBaseUrl(activeGmailTab.url)}${hash}`;
    await chrome.tabs.update(activeGmailTab.id, { url, active: true });
  } else {
    await chrome.tabs.create({ url: `${GMAIL_ORIGIN}/mail/u/0/${hash}`, active: true });
  }
}

function switchTab(target) {
  for (const tab of elements.tabs) {
    const active = tab.dataset.tab === target;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  }
  for (const [name, panel] of Object.entries(elements.panels)) {
    panel.hidden = name !== target;
  }
  if (target === "history") {
    void renderHistory();
  }
}

function hasNonTrashFolderSelected() {
  if (settings.customLabels.length > 0) {
    return true;
  }
  return settings.folders.some((id) => {
    const folder = FOLDERS.find((item) => item.id === id);
    return folder && !folder.permanentOnly;
  });
}

function renderFolders() {
  elements.folderList.textContent = "";
  for (const folder of FOLDERS) {
    const label = document.createElement("label");
    label.className = "folder-item";

    const left = document.createElement("div");
    left.className = "folder-left";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = settings.folders.includes(folder.id);
    checkbox.addEventListener("change", () => {
      void onFolderToggle(folder.id, checkbox.checked);
    });

    const textWrap = document.createElement("div");
    const name = document.createElement("span");
    name.className = "folder-name";
    name.textContent = folder.label;

    const desc = document.createElement("span");
    desc.className = "folder-desc";
    desc.textContent = folder.description;

    textWrap.append(name, desc);
    left.append(checkbox, textWrap);

    const tag = document.createElement("span");
    tag.className = "folder-tag";
    tag.textContent = folder.permanentOnly
      ? "Delete"
      : settings.nonTrashAction === "trash"
        ? "Trash"
        : "Delete";

    label.append(left, tag);
    elements.folderList.append(label);
  }
  renderCustomLabels();
  elements.nonTrashActionRow.hidden = !hasNonTrashFolderSelected();
}

function renderCustomLabels() {
  elements.customLabelList.textContent = "";
  if (settings.customLabels.length === 0) {
    const empty = document.createElement("p");
    empty.className = "custom-label-empty";
    empty.textContent = "No custom labels added.";
    elements.customLabelList.append(empty);
    return;
  }

  for (const labelName of settings.customLabels) {
    const row = document.createElement("div");
    row.className = "folder-item";

    const left = document.createElement("div");
    left.className = "folder-left";
    const textWrap = document.createElement("div");
    const name = document.createElement("span");
    name.className = "folder-name";
    name.textContent = labelName;
    const description = document.createElement("span");
    description.className = "folder-desc";
    description.textContent = settings.nonTrashAction === "delete"
      ? "Custom Gmail label · delete permanently"
      : "Custom Gmail label · move to Trash";
    textWrap.append(name, description);
    left.append(textWrap);

    const tag = document.createElement("span");
    tag.className = "folder-tag";
    tag.textContent = settings.nonTrashAction === "delete" ? "Delete" : "Trash";

    const remove = document.createElement("button");
    remove.className = "link-btn custom-label-remove";
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove custom label ${labelName}`);
    remove.addEventListener("click", () => void removeCustomLabel(labelName));

    row.append(left, tag, remove);
    elements.customLabelList.append(row);
  }
}

async function addCustomLabel() {
  try {
    const label = validateCustomLabel(elements.customLabelInput.value);
    if (settings.customLabels.some((existing) => existing.toLocaleLowerCase() === label.toLocaleLowerCase())) {
      throw new Error("That Gmail label is already a scan target.");
    }
    if (settings.customLabels.length >= MAX_CUSTOM_LABELS) {
      throw new Error(`TrashDash supports up to ${MAX_CUSTOM_LABELS} custom labels at a time.`);
    }
    settings = await saveSettings({ customLabels: [...settings.customLabels, label] });
    elements.customLabelInput.value = "";
    invalidateScan();
    renderFolders();
    setStatus(`Added "${label}" as a scan target.`, "success");
  } catch (error) {
    setStatus(error.message, "error");
  }
}

async function removeCustomLabel(label) {
  settings = await saveSettings({
    customLabels: settings.customLabels.filter((item) => item !== label)
  });
  invalidateScan();
  renderFolders();
}

function readSearchFiltersFromForm() {
  return validateSearchFilters({
    excludeStarred: elements.excludeStarred.checked,
    excludeImportant: elements.excludeImportant.checked,
    afterDate: elements.afterDate.value,
    beforeDate: elements.beforeDate.value,
    sender: elements.senderFilter.value,
    minSizeMb: elements.minSize.value,
    maxSizeMb: elements.maxSize.value,
    hasAttachment: elements.hasAttachment.checked,
    readState: elements.readState.value,
    automatedOnly: elements.automatedOnly.checked
  });
}

async function onSearchFiltersChange() {
  try {
    const filters = readSearchFiltersFromForm();
    settings = await saveSettings({ filters });
    updateAgeFilterAvailability();
    invalidateScan();
    setStatus("");
  } catch (error) {
    setStatus(error.message, "error");
  }
}

function syncFormFromSettings() {
  renderFolders();
  const daysStr = String(settings.daysOld);
  if (PRESET_DAYS.has(daysStr)) {
    elements.ageSelect.value = daysStr;
    elements.customAgeWrap.hidden = true;
  } else {
    elements.ageSelect.value = "custom";
    elements.customAgeWrap.hidden = false;
    elements.customAgeInput.value = daysStr;
  }
  elements.nonTrashAction.value = settings.nonTrashAction;
  elements.dryRunToggle.checked = settings.dryRun;
  elements.excludeStarred.checked = settings.filters.excludeStarred;
  elements.excludeImportant.checked = settings.filters.excludeImportant;
  elements.afterDate.value = settings.filters.afterDate;
  elements.beforeDate.value = settings.filters.beforeDate;
  elements.senderFilter.value = settings.filters.sender;
  elements.minSize.value = settings.filters.minSizeMb;
  elements.maxSize.value = settings.filters.maxSizeMb;
  elements.hasAttachment.checked = settings.filters.hasAttachment;
  elements.readState.value = settings.filters.readState;
  elements.automatedOnly.checked = settings.filters.automatedOnly;
  updateAgeFilterAvailability();
  updateActionButtonLabel();
}

function updateAgeFilterAvailability() {
  const dateRangeActive = Boolean(settings.filters.afterDate || settings.filters.beforeDate);
  elements.ageSelect.disabled = busy || dateRangeActive;
  elements.customAgeInput.disabled = busy || dateRangeActive;
}

function invalidateScan() {
  lastScan = null;
  elements.results.hidden = true;
  elements.confirmCard.hidden = true;
}

async function onFolderToggle(folderId, checked) {
  const set = new Set(settings.folders);
  if (checked) {
    set.add(folderId);
  } else {
    set.delete(folderId);
  }
  settings = await saveSettings({ folders: [...set] });
  invalidateScan();
  renderFolders();
}

function updateActionButtonLabel() {
  if (!lastScan || lastScan.totalCount === 0) {
    elements.actionButton.hidden = true;
    return;
  }
  elements.actionButton.hidden = false;
  if (settings.dryRun) {
    elements.actionButton.className = "btn-primary";
    elements.actionButton.textContent = `Simulate cleanup (${lastScan.totalDisplay})`;
  } else {
    const hasPermanent = lastScan.items.some((item) => item.count > 0 && item.permanent);
    elements.actionButton.className = "btn-danger";
    elements.actionButton.textContent = hasPermanent
      ? `Clean up (${lastScan.totalDisplay} conversations)`
      : `Move to Trash (${lastScan.totalDisplay} conversations)`;
  }
}

function getAgeSummary(filters, daysOld) {
  if (filters.afterDate || filters.beforeDate) {
    const dates = [];
    if (filters.afterDate) {
      dates.push(`After ${filters.afterDate}`);
    }
    if (filters.beforeDate) {
      dates.push(`Before ${filters.beforeDate}`);
    }
    return dates.join(" · ");
  }
  return `> ${daysOld} days`;
}

function renderScanResults(scan) {
  elements.resultsAgePill.textContent = scan.ageSummary;
  elements.breakdownList.textContent = "";

  const maxCount = Math.max(1, ...scan.items.map((item) => item.count));
  for (const item of scan.items) {
    const row = document.createElement("div");
    row.className = "breakdown-row";

    const meta = document.createElement("div");
    meta.className = "breakdown-meta";

    const label = document.createElement("span");
    label.textContent = item.label;

    const right = document.createElement("div");
    right.className = "breakdown-right";

    const count = document.createElement("strong");
    count.textContent = item.display;

    const openBtn = document.createElement("button");
    openBtn.className = "open-link-btn";
    openBtn.type = "button";
    openBtn.textContent = "Open";
    openBtn.title = `Open ${item.label} search in Gmail`;
    openBtn.addEventListener("click", () => {
      void openSearchInGmail(item.query);
    });

    right.append(count, openBtn);
    meta.append(label, right);

    const track = document.createElement("div");
    track.className = "breakdown-bar-track";
    const fill = document.createElement("div");
    fill.className = "breakdown-bar-fill";
    fill.style.width = `${item.count > 0 ? Math.max(4, Math.round((item.count / maxCount) * 100)) : 0}%`;
    track.append(fill);

    row.append(meta, track);
    elements.breakdownList.append(row);
  }

  elements.totalCount.textContent = scan.totalDisplay;
  elements.approxNote.hidden = !scan.approximate;
  elements.results.hidden = false;
  elements.confirmCard.hidden = true;
  updateActionButtonLabel();
}

async function handleScan() {
  if (busy) {
    return;
  }
  let searchFilters;
  try {
    searchFilters = readSearchFiltersFromForm();
    settings = await saveSettings({ filters: searchFilters });
  } catch (error) {
    setStatus(error.message, "error");
    return;
  }
  await refreshGmailTabState();
  if (!activeGmailTab) {
    setStatus("Open Gmail in Chrome first, then click Scan.", "error");
    return;
  }
  if (settings.folders.length === 0 && settings.customLabels.length === 0) {
    setStatus("Select at least one folder to scan.", "error");
    return;
  }

  setBusy(true);
  invalidateScan();
  setStatus("");
  setProgress(true, 0.08, "Preparing Gmail tab…");

  try {
    const enabledFolders = settings.folders
      .map((id) => FOLDERS.find((folder) => folder.id === id))
      .filter(Boolean)
      .map((folder) => ({
        id: folder.id,
        label: folder.label,
        query: buildGmailQuery(folder.id, settings.daysOld, searchFilters),
        permanent: folder.permanentOnly || settings.nonTrashAction === "delete"
      }));
    const enabledCustomLabels = settings.customLabels.map((label) => ({
      id: `custom:${label}`,
      label,
      query: buildCustomLabelQuery(label, settings.daysOld, searchFilters),
      permanent: settings.nonTrashAction === "delete"
    }));
    const scanTargets = [...enabledFolders, ...enabledCustomLabels];

    const items = [];
    let totalCount = 0;
    let approximate = false;

    for (let i = 0; i < scanTargets.length; i += 1) {
      const folder = scanTargets[i];
      const { query } = folder;
      setProgress(true, 0.1 + (i / scanTargets.length) * 0.85, `Scanning ${folder.label}…`);

      const response = await sendToGmailTab(activeGmailTab.id, {
        type: "SCAN_QUERY",
        query
      });
      if (!response.ok) {
        throw new Error(response.error || `Failed to scan ${folder.label}.`);
      }

      const result = response.result;
      totalCount += result.count;
      if (result.approximate) {
        approximate = true;
      }

      items.push({
        id: folder.id,
        label: folder.label,
        query,
        permanent: folder.permanent,
        count: result.count,
        approximate: Boolean(result.approximate),
        display: result.display
      });
    }

    lastScan = {
      daysOld: settings.daysOld,
      ageSummary: getAgeSummary(searchFilters, settings.daysOld),
      items,
      totalCount,
      approximate,
      totalDisplay: approximate ? `${totalCount.toLocaleString()}+` : totalCount.toLocaleString(),
      scannedAt: new Date().toISOString()
    };

    setProgress(false);
    renderScanResults(lastScan);

    if (totalCount === 0) {
      setStatus("No conversations match the selected Gmail search filters.", "success");
    } else if (settings.dryRun) {
      setStatus("Dry-run enabled. Review preview or run simulation.", "");
    } else {
      setStatus("Review counts above before confirming cleanup.", "");
    }
  } catch (error) {
    setProgress(false);
    setStatus(`Scan failed: ${error.message}`, "error");
  } finally {
    setBusy(false);
  }
}

function showConfirmDialog() {
  if (!lastScan || lastScan.totalCount === 0) {
    return;
  }
  if (settings.dryRun) {
    void executeCleanup();
    return;
  }

  const activeItems = lastScan.items.filter((item) => item.count > 0);
  const permCount = activeItems.filter((i) => i.permanent).reduce((s, i) => s + i.count, 0);
  const trashCount = activeItems.filter((i) => !i.permanent).reduce((s, i) => s + i.count, 0);
  const parts = [];
  if (permCount > 0) {
    parts.push(`permanently delete ~${permCount.toLocaleString()} conversations`);
  }
  if (trashCount > 0) {
    parts.push(`move ~${trashCount.toLocaleString()} conversations to Trash`);
  }

  elements.confirmSummary.textContent =
    `This will ${parts.join(" and ")} in ${activeItems.map((i) => i.label).join(", ")} using your open Gmail tab.`;

  if (permCount > 0) {
    elements.confirmWarning.textContent = "Permanent deletions bypass Trash and cannot be undone.";
    elements.confirmWarning.classList.remove("safe");
  } else {
    elements.confirmWarning.textContent = "Messages will be moved to Trash and can still be recovered for 30 days.";
    elements.confirmWarning.classList.add("safe");
  }

  elements.confirmCard.hidden = false;
  elements.actionButton.hidden = true;
  elements.confirmCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function executeCleanup() {
  if (busy || !lastScan || lastScan.totalCount === 0) {
    return;
  }

  const currentScan = lastScan;
  const targets = currentScan.items.filter((item) => item.count > 0);

  if (settings.dryRun) {
    await appendHistory({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      mode: "dry-run",
      status: "success",
      daysOld: currentScan.daysOld,
      ageSummary: currentScan.ageSummary,
      folders: targets.map((t) => t.label),
      deletedCount: targets.filter((t) => t.permanent).reduce((s, t) => s + t.count, 0),
      trashedCount: targets.filter((t) => !t.permanent).reduce((s, t) => s + t.count, 0),
      totalCount: currentScan.totalCount
    });
    setStatus(
      `Dry-run complete: ${currentScan.totalDisplay} conversations would be cleaned (nothing deleted).`,
      "success"
    );
    return;
  }

  await refreshGmailTabState();
  if (!activeGmailTab) {
    setStatus("Gmail tab was closed. Reopen Gmail and scan again.", "error");
    return;
  }

  setBusy(true);
  elements.confirmCard.hidden = true;
  setStatus("");
  setProgress(true, 0.05, "Starting cleanup in Gmail tab…");

  let deletedTotal = 0;
  let trashedTotal = 0;

  try {
    for (let i = 0; i < targets.length; i += 1) {
      const target = targets[i];
      setProgress(
        true,
        0.1 + (i / targets.length) * 0.85,
        `Cleaning ${target.label} (${target.display})…`
      );

      const response = await sendToGmailTab(activeGmailTab.id, {
        type: "DELETE_QUERY",
        query: target.query,
        permanent: target.permanent
      });

      if (!response.ok) {
        throw new Error(response.error || `Could not clean ${target.label}.`);
      }

      const cleaned = Math.max(0, (response.result?.initialCount || 0) - (response.result?.remainingCount || 0));
      if (target.permanent) {
        deletedTotal += cleaned;
      } else {
        trashedTotal += cleaned;
      }
    }

    await appendHistory({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      mode: "direct",
      status: "success",
      daysOld: currentScan.daysOld,
      ageSummary: currentScan.ageSummary,
      folders: targets.map((t) => t.label),
      deletedCount: deletedTotal,
      trashedCount: trashedTotal,
      totalCount: deletedTotal + trashedTotal
    });

    setProgress(false);
    const summary = [];
    if (deletedTotal > 0) {
      summary.push(`${deletedTotal.toLocaleString()} deleted`);
    }
    if (trashedTotal > 0) {
      summary.push(`${trashedTotal.toLocaleString()} moved to Trash`);
    }
    setStatus(`Cleanup complete: ${summary.join(", ") || "done"}.`, "success");
    lastScan = null;
    elements.results.hidden = true;
  } catch (error) {
    setProgress(false);
    await appendHistory({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      mode: "direct",
      status: "error",
      daysOld: currentScan.daysOld,
      ageSummary: currentScan.ageSummary,
      folders: targets.map((t) => t.label),
      deletedCount: deletedTotal,
      trashedCount: trashedTotal,
      totalCount: deletedTotal + trashedTotal,
      error: error.message
    });
    setStatus(`Cleanup stopped: ${error.message}`, "error");
    updateActionButtonLabel();
  } finally {
    setBusy(false);
  }
}

async function renderHistory() {
  const history = await getHistory();
  elements.historyList.textContent = "";

  if (history.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No cleanup runs recorded yet.";
    elements.historyList.append(empty);
    return;
  }

  for (const entry of history) {
    const card = document.createElement("div");
    card.className = "history-item";

    const top = document.createElement("div");
    top.className = "history-top";

    const badge = document.createElement("span");
    const isDry = entry.mode === "dry-run";
    badge.className = `history-badge ${
      entry.status === "error" ? "error" : isDry ? "dry" : "success"
    }`;
    badge.textContent = entry.status === "error" ? "Stopped" : isDry ? "Dry-run" : "Cleaned";

    const time = document.createElement("span");
    time.className = "history-time";
    time.textContent = formatRelativeDate(entry.timestamp);

    top.append(badge, time);

    const detail = document.createElement("p");
    detail.className = "history-detail";
    if (entry.status === "error") {
      detail.textContent = entry.error || "Unknown error.";
    } else if (isDry) {
      detail.textContent = `Simulated ${(entry.totalCount || 0).toLocaleString()} conversations.`;
    } else {
      const parts = [];
      if (entry.deletedCount > 0) {
        parts.push(`${entry.deletedCount.toLocaleString()} deleted`);
      }
      if (entry.trashedCount > 0) {
        parts.push(`${entry.trashedCount.toLocaleString()} trashed`);
      }
      detail.textContent = parts.join(", ") || "0 conversations";
    }

    const meta = document.createElement("p");
    meta.className = "history-meta";
    const folders = Array.isArray(entry.folders) && entry.folders.length
      ? entry.folders.join(", ")
      : "No matching folders";
    meta.textContent = `${folders} · ${entry.ageSummary || `> ${entry.daysOld || 30} days`}`;

    card.append(top, detail, meta);
    elements.historyList.append(card);
  }
}

async function init() {
  settings = await getSettings();
  syncFormFromSettings();
  await refreshGmailTabState();
  void renderHistory();

  elements.openGmailBtn.addEventListener("click", () => {
    void chrome.tabs.create({ url: `${GMAIL_ORIGIN}/mail/u/0/`, active: true });
  });
  elements.openGmailBannerBtn.addEventListener("click", () => {
    void chrome.tabs.create({ url: `${GMAIL_ORIGIN}/mail/u/0/`, active: true });
  });

  elements.tabs.forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
  });

  elements.selectDefaultFolders.addEventListener("click", async () => {
    settings = await saveSettings({
      folders: [...DEFAULT_SETTINGS.folders],
      customLabels: []
    });
    invalidateScan();
    renderFolders();
  });

  elements.addCustomLabel.addEventListener("click", () => void addCustomLabel());
  elements.customLabelInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void addCustomLabel();
    }
  });

  for (const control of elements.advancedFilters.querySelectorAll("input, select")) {
    control.addEventListener("change", () => void onSearchFiltersChange());
  }

  elements.ageSelect.addEventListener("change", async () => {
    if (elements.ageSelect.value === "custom") {
      elements.customAgeWrap.hidden = false;
      elements.customAgeInput.value = String(settings.daysOld);
      elements.customAgeInput.focus();
      return;
    }
    elements.customAgeWrap.hidden = true;
    settings = await saveSettings({ daysOld: clampDays(elements.ageSelect.value) });
    invalidateScan();
  });

  elements.customAgeInput.addEventListener("change", async () => {
    const days = clampDays(elements.customAgeInput.value);
    elements.customAgeInput.value = String(days);
    settings = await saveSettings({ daysOld: days });
    invalidateScan();
  });

  elements.nonTrashAction.addEventListener("change", async () => {
    settings = await saveSettings({ nonTrashAction: elements.nonTrashAction.value });
    invalidateScan();
    renderFolders();
  });

  elements.dryRunToggle.addEventListener("change", async () => {
    settings = await saveSettings({ dryRun: elements.dryRunToggle.checked });
    elements.confirmCard.hidden = true;
    updateActionButtonLabel();
  });

  elements.scanButton.addEventListener("click", () => void handleScan());
  elements.actionButton.addEventListener("click", showConfirmDialog);
  elements.cancelConfirm.addEventListener("click", () => {
    elements.confirmCard.hidden = true;
    updateActionButtonLabel();
  });
  elements.confirmCleanup.addEventListener("click", () => void executeCleanup());

  elements.exportHistory.addEventListener("click", async () => {
    const history = await getHistory();
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "trashdash-history.json";
    link.click();
    URL.revokeObjectURL(url);
  });

  elements.clearHistory.addEventListener("click", async () => {
    await clearHistory();
    await renderHistory();
  });
}

void init();
