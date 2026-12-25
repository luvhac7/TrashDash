import {
  DEFAULT_SETTINGS,
  FOLDERS,
  GMAIL_ORIGIN,
  MAX_AGE_PRESETS,
  MAX_CUSTOM_LABELS,
  TARGET_ACTIONS,
  appendHistory,
  buildCustomLabelQuery,
  buildGmailQuery,
  buildGmailSearchHash,
  buildTargetActionQuery,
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
  maxPerRun: document.querySelector("#max-per-run-input"),
  agePresetName: document.querySelector("#age-preset-name-input"),
  saveAgePreset: document.querySelector("#save-age-preset"),
  destinationLabelRow: document.querySelector("#destination-label-row"),
  destinationLabel: document.querySelector("#destination-label-input"),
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
  excludeCalendarInvites: document.querySelector("#exclude-calendar-toggle"),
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
  runLimitNote: document.querySelector("#run-limit-note"),
  actionButton: document.querySelector("#action-button"),
  confirmCard: document.querySelector("#confirm-card"),
  confirmSummary: document.querySelector("#confirm-summary"),
  confirmWarning: document.querySelector("#confirm-warning"),
  permanentOptInRow: document.querySelector("#permanent-optin-row"),
  permanentOptIn: document.querySelector("#permanent-optin"),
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
  elements.confirmCleanup.disabled = isBusy ||
    (!elements.permanentOptInRow.hidden && !elements.permanentOptIn.checked);
  elements.cancelConfirm.disabled = isBusy;
  elements.selectDefaultFolders.disabled = isBusy;
  updateAgeFilterAvailability();
  elements.maxPerRun.disabled = isBusy;
  elements.agePresetName.disabled = isBusy;
  elements.saveAgePreset.disabled = isBusy;
  elements.nonTrashAction.disabled = isBusy;
  elements.destinationLabel.disabled = isBusy;
  elements.dryRunToggle.disabled = isBusy;
  elements.permanentOptIn.disabled = isBusy;
  for (const control of document.querySelectorAll(".target-action, .target-age")) {
    control.disabled = isBusy;
  }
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
    const row = document.createElement("div");
    row.className = "folder-item";

    const left = document.createElement("label");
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

    row.append(left, renderTargetControls(folder.id, folder.label, folder.permanentOnly));
    elements.folderList.append(row);
  }
  renderCustomLabels();
  elements.nonTrashActionRow.hidden = !hasNonTrashFolderSelected();
  updateDestinationLabelVisibility();
}

function getTargetAction(targetId, permanentOnly = false) {
  if (targetId.startsWith("custom:")) {
    const label = targetId.slice("custom:".length);
    return settings.customLabelActions[label] || settings.nonTrashAction;
  }
  return settings.folderActions[targetId] || (permanentOnly ? "delete" : settings.nonTrashAction);
}

function getActionDisplayName(action, destinationLabel = settings.destinationLabel) {
  if (action === "label") {
    return destinationLabel ? `Move to “${destinationLabel}”` : "Move to chosen label";
  }
  return TARGET_ACTIONS.find((item) => item.id === action)?.label || action;
}

function getActionSummaryVerb(action, destinationLabel = settings.destinationLabel) {
  return action === "label" && destinationLabel
    ? `move to “${destinationLabel}”`
    : getActionDisplayName(action, destinationLabel).toLowerCase();
}

function renderTargetControls(targetId, label, permanentOnly = false) {
  const controls = document.createElement("div");
  controls.className = "target-controls";

  const action = document.createElement("select");
  action.className = "target-action";
  action.setAttribute("aria-label", `${label} cleanup action`);
  const availableActions = targetId === "trash"
    ? TARGET_ACTIONS.filter((item) => item.id === "delete")
    : targetId === "spam"
      ? TARGET_ACTIONS.filter((item) => item.id === "delete" || item.id === "trash")
      : TARGET_ACTIONS;
  for (const option of availableActions) {
    const optionElement = document.createElement("option");
    optionElement.value = option.id;
    optionElement.textContent = option.label;
    action.append(optionElement);
  }
  action.value = getTargetAction(targetId, permanentOnly);
  action.addEventListener("change", () => void saveTargetAction(targetId, action.value));

  const age = document.createElement("input");
  age.className = "target-age";
  age.type = "number";
  age.min = "1";
  age.max = "3650";
  age.step = "1";
  age.inputMode = "numeric";
  age.value = settings.targetAgeDays[targetId] ? String(settings.targetAgeDays[targetId]) : "";
  age.placeholder = String(settings.daysOld);
  age.title = `Older than in days; blank uses the global ${settings.daysOld}-day setting`;
  age.setAttribute("aria-label", `${label} age threshold in days; blank uses the global threshold`);
  age.addEventListener("change", () => void saveTargetAge(targetId, age.value));

  controls.append(action, age);
  return controls;
}

async function saveTargetAction(targetId, action) {
  if (targetId.startsWith("custom:")) {
    const label = targetId.slice("custom:".length);
    settings = await saveSettings({
      customLabelActions: { ...settings.customLabelActions, [label]: action }
    });
  } else {
    settings = await saveSettings({
      folderActions: { ...settings.folderActions, [targetId]: action }
    });
  }
  invalidateScan();
  renderFolders();
  if (action === "label" && !settings.destinationLabel) {
    setStatus("Enter an existing Gmail label under “Move matching mail to” before scanning.", "error");
  } else {
    setStatus("");
  }
}

async function saveTargetAge(targetId, value) {
  const targetAgeDays = { ...settings.targetAgeDays };
  if (!value) {
    delete targetAgeDays[targetId];
  } else {
    const days = Number(value);
    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      setStatus("Target age must be a whole number between 1 and 3650 days.", "error");
      return;
    }
    targetAgeDays[targetId] = days;
  }
  settings = await saveSettings({ targetAgeDays });
  invalidateScan();
  setStatus("");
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
    const actionId = getTargetAction(`custom:${labelName}`);
    description.textContent = `Custom Gmail label · ${getActionDisplayName(actionId)}`;
    textWrap.append(name, description);
    left.append(textWrap);

    const remove = document.createElement("button");
    remove.className = "link-btn custom-label-remove";
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove custom label ${labelName}`);
    remove.addEventListener("click", () => void removeCustomLabel(labelName));

    row.append(left, renderTargetControls(`custom:${labelName}`, labelName), remove);
    elements.customLabelList.append(row);
  }
}

function updateDestinationLabelVisibility() {
  const selectedActions = [
    ...settings.folders.map((id) => getTargetAction(id, FOLDERS.find((folder) => folder.id === id)?.permanentOnly)),
    ...settings.customLabels.map((label) => getTargetAction(`custom:${label}`))
  ];
  elements.destinationLabelRow.hidden = !selectedActions.includes("label");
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
    automatedOnly: elements.automatedOnly.checked,
    excludeCalendarInvites: elements.excludeCalendarInvites.checked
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
  renderAgePresets();
  const daysStr = String(settings.daysOld);
  const savedPresetIndex = settings.agePresets.findIndex((preset) => preset.days === settings.daysOld);
  if (savedPresetIndex >= 0) {
    elements.ageSelect.value = `saved:${savedPresetIndex}`;
    elements.customAgeWrap.hidden = true;
  } else if (PRESET_DAYS.has(daysStr)) {
    elements.ageSelect.value = daysStr;
    elements.customAgeWrap.hidden = true;
  } else {
    elements.ageSelect.value = "custom";
    elements.customAgeWrap.hidden = false;
    elements.customAgeInput.value = daysStr;
  }
  elements.maxPerRun.value = String(settings.maxPerRun);
  elements.destinationLabel.value = settings.destinationLabel;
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
  elements.excludeCalendarInvites.checked = settings.filters.excludeCalendarInvites;
  updateAgeFilterAvailability();
  updateActionButtonLabel();
}

function renderAgePresets() {
  for (const option of elements.ageSelect.querySelectorAll("[data-saved-preset]")) {
    option.remove();
  }
  const customOption = elements.ageSelect.querySelector('option[value="custom"]');
  for (const [index, preset] of settings.agePresets.entries()) {
    const option = document.createElement("option");
    option.value = `saved:${index}`;
    option.textContent = `${preset.name} (${preset.days} days)`;
    option.dataset.savedPreset = "true";
    elements.ageSelect.insertBefore(option, customOption);
  }
}

function updateAgeFilterAvailability() {
  const dateRangeActive = Boolean(settings.filters.afterDate || settings.filters.beforeDate);
  elements.ageSelect.disabled = busy || dateRangeActive;
  elements.customAgeInput.disabled = busy || dateRangeActive;
  for (const ageInput of document.querySelectorAll(".target-age")) {
    ageInput.disabled = busy || dateRangeActive;
  }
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
      ? `Review cleanup (${lastScan.totalDisplay} conversations)`
      : `Review actions (${lastScan.totalDisplay} conversations)`;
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
    label.textContent = `${item.label} · ${item.actionLabel} · ${item.ageSummary}`;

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
  elements.runLimitNote.textContent =
    `One run is limited to ${settings.maxPerRun.toLocaleString()} conversations across all selected targets.`;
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
      .map((folder) => {
        const action = getTargetAction(folder.id, folder.permanentOnly);
        const ageDays = settings.targetAgeDays[folder.id] || settings.daysOld;
        const targetFilters = action === "mark-read" ? { ...searchFilters, readState: "any" } : searchFilters;
        const query = buildGmailQuery(folder.id, ageDays, targetFilters);
        return {
          id: folder.id,
          label: folder.label,
          query: buildTargetActionQuery(query, action, settings.destinationLabel),
          action,
          actionLabel: getActionDisplayName(action),
          ageDays,
          ageSummary: getAgeSummary(searchFilters, ageDays),
          permanent: action === "delete"
        };
      });
    const enabledCustomLabels = settings.customLabels.map((label) => {
      const id = `custom:${label}`;
      const action = getTargetAction(id);
      const ageDays = settings.targetAgeDays[id] || settings.daysOld;
      const targetFilters = action === "mark-read" ? { ...searchFilters, readState: "any" } : searchFilters;
      const query = buildCustomLabelQuery(label, ageDays, targetFilters);
      return {
        id,
        label,
        query: buildTargetActionQuery(query, action, settings.destinationLabel),
        action,
        actionLabel: getActionDisplayName(action),
        ageDays,
        ageSummary: getAgeSummary(searchFilters, ageDays),
        permanent: action === "delete"
      };
    });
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
        action: folder.action,
        actionLabel: folder.actionLabel,
        ageDays: folder.ageDays,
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
  const countsByAction = new Map();
  for (const item of activeItems) {
    countsByAction.set(item.action, (countsByAction.get(item.action) || 0) + item.count);
  }
  const parts = [...countsByAction].map(([action, count]) => {
    return `~${count.toLocaleString()} ${getActionSummaryVerb(action)}`;
  });
  const needsPermanentOptIn = activeItems.some((item) => item.action === "delete");
  elements.permanentOptIn.checked = false;
  elements.permanentOptInRow.hidden = !needsPermanentOptIn;

  elements.confirmSummary.textContent =
    `This will process up to ${settings.maxPerRun.toLocaleString()} conversations total: ${parts.join("; ")} in ${activeItems.map((i) => i.label).join(", ")} using your open Gmail tab.`;

  if (needsPermanentOptIn) {
    elements.confirmWarning.textContent = "Permanent deletions bypass Trash and cannot be undone.";
    elements.confirmWarning.classList.remove("safe");
  } else {
    elements.confirmWarning.textContent = activeItems.some((item) => item.action === "trash")
      ? "Messages moved to Trash can still be recovered for 30 days. Archive, read, and move-to-label actions do not delete messages."
      : "Archive, mark-as-read, and move-to-label actions do not delete messages.";
    elements.confirmWarning.classList.add("safe");
  }

  elements.confirmCard.hidden = false;
  elements.actionButton.hidden = true;
  setBusy(busy);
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
      actionCounts: targets.reduce((counts, target) => {
        counts[target.action] = (counts[target.action] || 0) + target.count;
        return counts;
      }, {}),
      destinationLabel: settings.destinationLabel,
      deletedCount: targets.filter((t) => t.action === "delete").reduce((s, t) => s + t.count, 0),
      trashedCount: targets.filter((t) => t.action === "trash").reduce((s, t) => s + t.count, 0),
      totalCount: currentScan.totalCount
    });
    setStatus(
      `Dry-run complete: actions would apply to ${currentScan.totalDisplay} conversations (nothing changed).`,
      "success"
    );
    return;
  }

  if (targets.some((target) => target.action === "delete") && !elements.permanentOptIn.checked) {
    setStatus("Check “Allow permanent deletion for this run” before confirming.", "error");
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

  const actionTotals = {};
  let remainingBudget = settings.maxPerRun;
  const completedTargets = [];
  let limitReached = false;

  try {
    for (let i = 0; i < targets.length; i += 1) {
      if (remainingBudget <= 0) {
        limitReached = true;
        break;
      }
      const target = targets[i];
      setProgress(
        true,
        0.1 + (i / targets.length) * 0.85,
        `Cleaning ${target.label} (${target.display})…`
      );

      const response = await sendToGmailTab(activeGmailTab.id, {
        type: "ACT_ON_QUERY",
        query: target.query,
        action: target.action,
        destinationLabel: settings.destinationLabel,
        maxItems: remainingBudget
      });

      const processedCount = Math.max(0, Number(response.result?.processedCount) || 0);
      actionTotals[target.action] = (actionTotals[target.action] || 0) + processedCount;
      remainingBudget = Math.max(0, remainingBudget - processedCount);
      if (remainingBudget === 0 &&
          (i + 1 < targets.length || Number(response.result?.remainingCount) > 0)) {
        limitReached = true;
      }
      if (processedCount > 0 || response.ok) {
        completedTargets.push(target.label);
      }
      if (!response.ok) {
        throw new Error(response.error || `Could not clean ${target.label}.`);
      }

    }

    const deletedTotal = actionTotals.delete || 0;
    const trashedTotal = actionTotals.trash || 0;
    const totalProcessed = Object.values(actionTotals).reduce((sum, count) => sum + count, 0);
    await appendHistory({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      mode: "direct",
      status: "success",
      daysOld: currentScan.daysOld,
      ageSummary: currentScan.ageSummary,
      folders: completedTargets,
      actionCounts: actionTotals,
      destinationLabel: settings.destinationLabel,
      deletedCount: deletedTotal,
      trashedCount: trashedTotal,
      totalCount: totalProcessed
    });

    setProgress(false);
    const summary = [];
    if (deletedTotal > 0) {
      summary.push(`${deletedTotal.toLocaleString()} deleted`);
    }
    if (trashedTotal > 0) {
      summary.push(`${trashedTotal.toLocaleString()} moved to Trash`);
    }
    for (const [action, count] of Object.entries(actionTotals)) {
      if (action === "delete" || action === "trash" || count <= 0) {
        continue;
      }
      summary.push(`${count.toLocaleString()} ${getActionSummaryVerb(action)}`);
    }
    setStatus(
      `Actions complete: ${summary.join(", ") || "no conversations processed"}.${limitReached ? ` The ${settings.maxPerRun.toLocaleString()}-conversation run limit was reached; scan again to continue.` : ""}`,
      "success"
    );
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
      folders: completedTargets,
      actionCounts: actionTotals,
      destinationLabel: settings.destinationLabel,
      deletedCount: actionTotals.delete || 0,
      trashedCount: actionTotals.trash || 0,
      totalCount: Object.values(actionTotals).reduce((sum, count) => sum + count, 0),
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
      detail.textContent = `Simulated: ${formatActionCounts(entry.actionCounts, entry.destinationLabel) || `${(entry.totalCount || 0).toLocaleString()} conversations`}.`;
    } else {
      detail.textContent = formatActionCounts(entry.actionCounts, entry.destinationLabel) ||
        [entry.deletedCount > 0 ? `${entry.deletedCount.toLocaleString()} deleted` : "",
          entry.trashedCount > 0 ? `${entry.trashedCount.toLocaleString()} trashed` : ""]
          .filter(Boolean).join(", ") || "0 conversations";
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

function formatActionCounts(actionCounts, destinationLabel) {
  if (!actionCounts || typeof actionCounts !== "object") {
    return "";
  }
  return Object.entries(actionCounts)
    .filter(([, count]) => Number(count) > 0)
    .map(([action, count]) => {
      return `${Number(count).toLocaleString()} ${getActionSummaryVerb(action, destinationLabel)}`;
    })
    .join(", ");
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
    const savedIndex = elements.ageSelect.value.startsWith("saved:")
      ? Number.parseInt(elements.ageSelect.value.slice("saved:".length), 10)
      : -1;
    const savedPreset = Number.isInteger(savedIndex) ? settings.agePresets[savedIndex] : null;
    settings = await saveSettings({
      daysOld: savedPreset ? savedPreset.days : clampDays(elements.ageSelect.value)
    });
    invalidateScan();
  });

  elements.customAgeInput.addEventListener("change", async () => {
    const days = clampDays(elements.customAgeInput.value);
    elements.customAgeInput.value = String(days);
    settings = await saveSettings({ daysOld: days });
    invalidateScan();
  });

  elements.nonTrashAction.addEventListener("change", async () => {
    const folderActions = { ...settings.folderActions };
    for (const folder of FOLDERS) {
      if (!folder.permanentOnly) {
        folderActions[folder.id] = elements.nonTrashAction.value;
      }
    }
    const customLabelActions = Object.fromEntries(
      settings.customLabels.map((label) => [label, elements.nonTrashAction.value])
    );
    settings = await saveSettings({
      nonTrashAction: elements.nonTrashAction.value,
      folderActions,
      customLabelActions
    });
    invalidateScan();
    renderFolders();
  });

  elements.maxPerRun.addEventListener("change", async () => {
    const limit = Number(elements.maxPerRun.value);
    if (!Number.isInteger(limit) || limit < 1 || limit > 10000) {
      setStatus("Run limit must be a whole number between 1 and 10000.", "error");
      elements.maxPerRun.value = String(settings.maxPerRun);
      return;
    }
    settings = await saveSettings({ maxPerRun: limit });
    invalidateScan();
    setStatus("");
  });

  elements.saveAgePreset.addEventListener("click", async () => {
    const name = elements.agePresetName.value.trim();
    if (!name || name.length > 24 || /[\u0000-\u001f\u007f]/.test(name)) {
      setStatus("Preset name must be 1–24 characters without control characters.", "error");
      return;
    }
    if (settings.agePresets.some((preset) => preset.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setStatus("A preset with that name already exists.", "error");
      return;
    }
    if (settings.agePresets.length >= MAX_AGE_PRESETS) {
      setStatus(`You can save up to ${MAX_AGE_PRESETS} age presets.`, "error");
      return;
    }
    settings = await saveSettings({
      agePresets: [...settings.agePresets, { name, days: settings.daysOld }]
    });
    elements.agePresetName.value = "";
    syncFormFromSettings();
    setStatus(`Saved age preset “${name}”.`, "success");
  });

  elements.destinationLabel.addEventListener("change", async () => {
    const value = elements.destinationLabel.value.trim();
    try {
      settings = await saveSettings({ destinationLabel: value ? validateCustomLabel(value) : "" });
      elements.destinationLabel.value = settings.destinationLabel;
      invalidateScan();
      setStatus("");
    } catch (error) {
      setStatus(error.message, "error");
      elements.destinationLabel.value = settings.destinationLabel;
    }
  });

  elements.permanentOptIn.addEventListener("change", () => setBusy(busy));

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
