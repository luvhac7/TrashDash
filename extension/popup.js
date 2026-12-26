import {
  DEFAULT_SETTINGS,
  FOLDERS,
  GMAIL_ORIGIN,
  MAX_AGE_PRESETS,
  MAX_CUSTOM_LABELS,
  MAX_QUERY_FAVORITES,
  MAX_SAVED_PROFILES,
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
  getGmailAccountIndex,
  getHistory,
  getSettings,
  parseGmailAccountLabel,
  saveSettings,
  validateCustomLabel,
  validateCustomSearchQuery,
  validateSearchFilters,
  explainResultPrecision,
  computeElapsedMs,
  formatDurationMs,
  buildCountComparison,
  summarizeScanBreakdown,
  sortScanItems,
  getScanProgress,
  saveScanProgress,
  clearScanProgress,
  formatPartialFailureReport,
  GMAIL_MESSAGE_TIMEOUT_MS,
  classifyTabError,
  deduplicateTargetQueries,
  parseNestedLabel,
  filterLabelsByQuery,
  LARGE_CLEANUP_THRESHOLD,
  requiresTypedConfirmation,
  isScanFresh,
  applyPostScanGuard,
  clampSafetyLimit,
  buildRestoreFromTrashQuery,
  formatDryRunSummary,
  buildCompletionReport,
  translateUi,
  getLocaleDirection,
  formatBadgeCount,
  serializeSettingsExport,
  parseImportedSettings,
  filterHistoryEntries,
  formatHistoryCsv,
  getHistoryEntryLabel,
  isAccountSessionMismatch,
  HISTORY_EXPORT_FIELDS,
  buildPrivacyDiagnostics,
  buildSanitizedSupportReport,
  evaluateManualUpdateCheck,
  checkBrowserCompatibility,
  isSupportedChromiumBrowser,
  getProfilesForAccount,
  countActiveFilters,
  DEFAULT_SEARCH_FILTERS,
  getHistoryStats
} from "./shared.js";

const PRESET_DAYS = new Set(["7", "14", "30", "60", "90", "180", "365"]);
const ONBOARDING_STEPS = [
  "Choose a Gmail account and the folders or categories to review. Each target can use its own action and age threshold.",
  "Set a run limit and optional filters, then scan. TrashDash reads Gmail counts and toolbar controls, not message bodies.",
  "Review the action summary before confirming. Permanent deletion needs a separate per-run opt-in. Shortcuts: Alt+S scans, Alt+G opens Gmail, Alt+H shows history, and Escape closes confirmation."
];

const elements = {
  tabStatus: document.querySelector("#tab-status"),
  openGmailBtn: document.querySelector("#open-gmail-btn"),
  noTabBanner: document.querySelector("#no-tab-banner"),
  openGmailBannerBtn: document.querySelector("#open-gmail-banner-btn"),
  openSettingsBtn: document.querySelector("#open-settings-btn"),
  openSidePanelBtn: document.querySelector("#open-sidepanel-btn"),
  onboardingHelp: document.querySelector("#onboarding-help"),
  onboardingCard: document.querySelector("#onboarding-card"),
  onboardingHeading: document.querySelector("#onboarding-heading"),
  onboardingCopy: document.querySelector("#onboarding-copy"),
  onboardingBack: document.querySelector("#onboarding-back"),
  onboardingNext: document.querySelector("#onboarding-next"),
  onboardingSkip: document.querySelector("#onboarding-skip"),
  tabs: [...document.querySelectorAll(".tab")],
  panels: {
    clean: document.querySelector("#panel-clean"),
    history: document.querySelector("#panel-history")
  },
  folderList: document.querySelector("#folder-list"),
  customLabelInput: document.querySelector("#custom-label-input"),
  addCustomLabel: document.querySelector("#add-custom-label"),
  labelSearchInput: document.querySelector("#label-search-input"),
  customLabelList: document.querySelector("#custom-label-list"),
  selectAllCategories: document.querySelector("#select-all-categories"),
  clearAllTargets: document.querySelector("#clear-all-targets"),
  maxPerRun: document.querySelector("#max-per-run-input"),
  safetyLimit: document.querySelector("#safety-limit-input"),
  agePresetName: document.querySelector("#age-preset-name-input"),
  saveAgePreset: document.querySelector("#save-age-preset"),
  destinationLabelRow: document.querySelector("#destination-label-row"),
  destinationLabel: document.querySelector("#destination-label-input"),
  profileSelect: document.querySelector("#profile-select"),
  profileName: document.querySelector("#profile-name-input"),
  saveProfile: document.querySelector("#save-profile"),
  exportSettingsBtn: document.querySelector("#export-settings-btn"),
  importSettingsBtn: document.querySelector("#import-settings-btn"),
  importSettingsInput: document.querySelector("#import-settings-input"),
  removeProfile: document.querySelector("#remove-profile"),
  gmailAccount: document.querySelector("#gmail-account-select"),
  customQuery: document.querySelector("#custom-query-input"),
  queryFavoriteName: document.querySelector("#query-favorite-name"),
  saveQueryFavorite: document.querySelector("#save-query-favorite"),
  queryFavoriteSelect: document.querySelector("#query-favorite-select"),
  openQueryFavorite: document.querySelector("#open-query-favorite"),
  removeQueryFavorite: document.querySelector("#remove-query-favorite"),
  advancedFilters: document.querySelector("#advanced-filters"),
  activeFilterBadge: document.querySelector("#active-filter-badge"),
  resetFiltersBtn: document.querySelector("#reset-filters-btn"),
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
  deduplicateTargetsToggle: document.querySelector("#deduplicate-targets-toggle"),
  readOnlyToggle: document.querySelector("#read-only-toggle"),
  dryRunToggle: document.querySelector("#dry-run-toggle"),
  scanButton: document.querySelector("#scan-button"),
  scanResumeRow: document.querySelector("#scan-resume-row"),
  resumeScanButton: document.querySelector("#resume-scan-button"),
  discardScanButton: document.querySelector("#discard-scan-button"),
  progressWrap: document.querySelector("#progress-wrap"),
  progressBar: document.querySelector("#progress-bar"),
  progressText: document.querySelector("#progress-text"),
  cancelScanButton: document.querySelector("#cancel-scan-button"),
  results: document.querySelector("#results"),
  resultsAgePill: document.querySelector("#results-age-pill"),
  sortResults: document.querySelector("#sort-results-select"),
  previewTourBanner: document.querySelector("#preview-tour-banner"),
  dismissPreviewTour: document.querySelector("#dismiss-preview-tour"),
  resultActionSummary: document.querySelector("#result-action-summary"),
  breakdownList: document.querySelector("#breakdown-list"),
  approxExplanation: document.querySelector("#approx-explanation"),
  comparisonCard: document.querySelector("#comparison-card"),
  comparisonList: document.querySelector("#comparison-list"),
  totalCount: document.querySelector("#total-count"),
  approxNote: document.querySelector("#approx-note"),
  runLimitNote: document.querySelector("#run-limit-note"),
  actionButton: document.querySelector("#action-button"),
  confirmCard: document.querySelector("#confirm-card"),
  confirmSummary: document.querySelector("#confirm-summary"),
  confirmWarning: document.querySelector("#confirm-warning"),
  typedConfirmRow: document.querySelector("#typed-confirm-row"),
  typedConfirmInput: document.querySelector("#typed-confirm-input"),
  permanentOptInRow: document.querySelector("#permanent-optin-row"),
  permanentOptIn: document.querySelector("#permanent-optin"),
  permanentSecondCheckRow: document.querySelector("#permanent-second-check-row"),
  permanentSecondCheck: document.querySelector("#permanent-second-check"),
  cancelConfirm: document.querySelector("#cancel-confirm"),
  confirmCleanup: document.querySelector("#confirm-cleanup"),
  undoTrashBtn: document.querySelector("#undo-trash-btn"),
  restoreTrashBtn: document.querySelector("#restore-trash-btn"),
  completionReport: document.querySelector("#completion-report"),
  completionReportText: document.querySelector("#completion-report-text"),
  srAnnouncer: document.querySelector("#sr-announcer"),
  highContrastToggle: document.querySelector("#high-contrast-toggle"),
  compactLayoutToggle: document.querySelector("#compact-layout-toggle"),
  desktopNotifyToggle: document.querySelector("#desktop-notify-toggle"),
  themeSelect: document.querySelector("#theme-select"),
  localeSelect: document.querySelector("#locale-select"),
  statusWrap: document.querySelector("#status-wrap"),
  dismissStatusBtn: document.querySelector("#dismiss-status-btn"),
  runDiagnosticsBtn: document.querySelector("#run-diagnostics-btn"),
  downloadSupportReportBtn: document.querySelector("#download-support-report-btn"),
  checkLayoutBtn: document.querySelector("#check-layout-btn"),
  openPermissionsBtn: document.querySelector("#open-permissions-btn"),
  manualVersionInput: document.querySelector("#manual-version-input"),
  checkVersionBtn: document.querySelector("#check-version-btn"),
  diagnosticsOutput: document.querySelector("#diagnostics-output"),
  status: document.querySelector("#status"),
  historyEnabledToggle: document.querySelector("#history-enabled-toggle"),
  recordScanHistoryToggle: document.querySelector("#record-scan-history-toggle"),
  historyRetentionInput: document.querySelector("#history-retention-input"),
  historyStats: document.querySelector("#history-stats"),
  historySearchInput: document.querySelector("#history-search-input"),
  historyStatusFilter: document.querySelector("#history-status-filter"),
  exportFieldsList: document.querySelector("#export-fields-list"),
  historyList: document.querySelector("#history-list"),
  exportHistory: document.querySelector("#export-history"),
  exportHistoryCsv: document.querySelector("#export-history-csv"),
  clearHistoryConfirm: document.querySelector("#clear-history-confirm"),
  cancelClearHistory: document.querySelector("#cancel-clear-history"),
  confirmClearHistory: document.querySelector("#confirm-clear-history"),
  clearHistory: document.querySelector("#clear-history")
};

let settings = { ...DEFAULT_SETTINGS };
let activeGmailTab = null;
let lastScan = null;
let busy = false;
let onboardingStep = 0;
let savedScanProgress = null;
let scanCancelled = false;

function applyLocale() {
  document.documentElement.lang = settings.locale || "en";
  document.documentElement.dir = getLocaleDirection(settings.locale);
  elements.scanButton.textContent = translateUi("scan", settings.locale);
  for (const tab of elements.tabs) {
    tab.textContent = translateUi(tab.dataset.tab === "history" ? "historyTab" : "cleanTab", settings.locale);
  }
}

function announce(message) {
  if (!elements.srAnnouncer) return;
  elements.srAnnouncer.textContent = "";
  if (message) {
    elements.srAnnouncer.textContent = message;
  }
}

function setStatus(message, tone = "") {
  const prefix = tone === "error" ? "Error: " : tone === "success" ? "Done: " : "";
  elements.status.textContent = message ? `${prefix}${message}` : "";
  elements.status.className = "status" + (tone ? ` ${tone}` : "");
  elements.statusWrap.hidden = !message;
  if (message) announce(message);
}

function renderOnboarding() {
  elements.onboardingHeading.textContent = `Quick start · ${onboardingStep + 1} of ${ONBOARDING_STEPS.length}`;
  elements.onboardingCopy.textContent = ONBOARDING_STEPS[onboardingStep];
  elements.onboardingBack.disabled = onboardingStep === 0;
  elements.onboardingNext.textContent = onboardingStep === ONBOARDING_STEPS.length - 1 ? "Done" : "Next";
}

function showOnboarding() {
  onboardingStep = 0;
  renderOnboarding();
  elements.onboardingCard.hidden = false;
  elements.onboardingNext.focus();
}

async function finishOnboarding() {
  settings = await saveSettings({ onboardingCompleted: true });
  elements.onboardingCard.hidden = true;
}

function setProgress(visible, fraction = 0, text = "") {
  elements.progressWrap.hidden = !visible;
  elements.progressBar.style.width = `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`;
  elements.progressText.textContent = text;
}

function setBusy(isBusy) {
  busy = isBusy;
  elements.scanButton.disabled = isBusy || !activeGmailTab;
  elements.resumeScanButton.disabled = isBusy || !savedScanProgress;
  elements.discardScanButton.disabled = isBusy || !savedScanProgress;
  elements.cancelScanButton.disabled = !isBusy;
  elements.actionButton.disabled = isBusy;
  const typedBlocked = !elements.typedConfirmRow.hidden &&
    elements.typedConfirmInput.value.trim() !== "CONFIRM";
  const secondBlocked = !elements.permanentSecondCheckRow.hidden && !elements.permanentSecondCheck.checked;
  elements.confirmCleanup.disabled = isBusy || typedBlocked || secondBlocked ||
    (!elements.permanentOptInRow.hidden && !elements.permanentOptIn.checked);
  elements.cancelConfirm.disabled = isBusy;
  elements.selectDefaultFolders.disabled = isBusy;
  elements.clearAllTargets.disabled = isBusy;
  elements.onboardingHelp.disabled = isBusy;
  elements.onboardingBack.disabled = isBusy || onboardingStep === 0;
  elements.onboardingNext.disabled = isBusy;
  elements.onboardingSkip.disabled = isBusy;
  updateAgeFilterAvailability();
  elements.maxPerRun.disabled = isBusy;
  elements.safetyLimit.disabled = isBusy;
  elements.agePresetName.disabled = isBusy;
  elements.saveAgePreset.disabled = isBusy;
  elements.nonTrashAction.disabled = isBusy;
  elements.destinationLabel.disabled = isBusy;
  elements.profileSelect.disabled = isBusy;
  elements.profileName.disabled = isBusy;
  elements.saveProfile.disabled = isBusy;
  elements.removeProfile.disabled = isBusy || !elements.profileSelect.value;
  elements.gmailAccount.disabled = isBusy;
  elements.customQuery.disabled = isBusy;
  elements.queryFavoriteName.disabled = isBusy;
  elements.saveQueryFavorite.disabled = isBusy;
  elements.queryFavoriteSelect.disabled = isBusy;
  elements.openQueryFavorite.disabled = isBusy || !elements.queryFavoriteSelect.value;
  elements.removeQueryFavorite.disabled = isBusy || !elements.queryFavoriteSelect.value;
  elements.sortResults.disabled = isBusy;
  elements.deduplicateTargetsToggle.disabled = isBusy;
  elements.readOnlyToggle.disabled = isBusy;
  elements.dryRunToggle.disabled = isBusy;
  elements.permanentOptIn.disabled = isBusy;
  for (const control of document.querySelectorAll(".target-action, .target-age, .target-reminder")) {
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

async function refreshGmailTabState() {
  const gmailTabs = await chrome.tabs.query({ url: `${GMAIL_ORIGIN}/*` });
  const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const accounts = [...new Set(
    gmailTabs.map((tab) => getGmailAccountIndex(tab.url)).filter((index) => index !== null)
  )].sort((a, b) => Number(a) - Number(b));

  elements.gmailAccount.textContent = "";
  const autoOption = document.createElement("option");
  autoOption.value = "auto";
  autoOption.textContent = "Auto (active tab)";
  elements.gmailAccount.append(autoOption);
  for (const account of accounts) {
    const option = document.createElement("option");
    option.value = account;
    option.textContent = `Account #${Number(account) + 1}`;
    elements.gmailAccount.append(option);
  }
  if (settings.gmailAccount !== "auto" && !accounts.includes(settings.gmailAccount)) {
    const missing = document.createElement("option");
    missing.value = settings.gmailAccount;
    missing.textContent = `Account #${Number(settings.gmailAccount) + 1} (not open)`;
    elements.gmailAccount.append(missing);
  }
  elements.gmailAccount.value = settings.gmailAccount;

  if (settings.gmailAccount === "auto") {
    activeGmailTab = currentTab?.url?.startsWith(`${GMAIL_ORIGIN}/`)
      ? currentTab
      : gmailTabs[0] || null;
  } else {
    activeGmailTab = gmailTabs.find(
      (tab) => getGmailAccountIndex(tab.url) === settings.gmailAccount
    ) || null;
  }

  if (activeGmailTab) {
    elements.tabStatus.textContent = parseGmailAccountLabel(activeGmailTab.url);
    elements.openGmailBtn.hidden = true;
    elements.noTabBanner.hidden = true;
    elements.scanButton.disabled = busy;
  } else {
    elements.tabStatus.textContent = gmailTabs.length > 0
      ? `Selected Gmail account #${Number(settings.gmailAccount) + 1} is not open`
      : "No Gmail tab open";
    elements.openGmailBtn.hidden = gmailTabs.length === 0;
    elements.noTabBanner.hidden = gmailTabs.length > 0;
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

async function sendToGmailTab(tabId, message, timeoutMs = GMAIL_MESSAGE_TIMEOUT_MS) {
  await ensureContentScript(tabId);
  let timer;
  try {
    const response = await Promise.race([
      chrome.tabs.sendMessage(tabId, message),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Gmail tab request timed out.")), timeoutMs);
      })
    ]);
    if (!response) {
      throw new Error("No response from Gmail tab. Try refreshing Gmail and scanning again.");
    }
    return response;
  } catch (error) {
    throw new Error(classifyTabError(error));
  } finally {
    clearTimeout(timer);
  }
}

async function openSearchInGmail(query, inNewTab = false) {
  const hash = buildGmailSearchHash(query);
  if (activeGmailTab) {
    const url = `${getGmailBaseUrl(activeGmailTab.url)}${hash}`;
    if (inNewTab) {
      await chrome.tabs.create({ url, active: true });
    } else {
      await chrome.tabs.update(activeGmailTab.id, { url, active: true });
    }
  } else {
    const account = settings.gmailAccount === "auto" ? "0" : settings.gmailAccount;
    await chrome.tabs.create({ url: `${GMAIL_ORIGIN}/mail/u/${account}/${hash}`, active: true });
  }
}

async function openSelectedGmail() {
  if (activeGmailTab) {
    await chrome.tabs.update(activeGmailTab.id, { active: true });
    return;
  }
  const account = settings.gmailAccount === "auto" ? "0" : settings.gmailAccount;
  await chrome.tabs.create({ url: `${GMAIL_ORIGIN}/mail/u/${account}/`, active: true });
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
  void saveSettings({ lastActiveTab: target });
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
    desc.textContent = `${folder.description}${isReminderDue(folder.id) ? " · reminder due" : ""}`;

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

  const reminder = document.createElement("select");
  reminder.className = "target-reminder";
  reminder.setAttribute("aria-label", `${label} cleanup reminder interval`);
  reminder.title = "Show a local reminder when this target is due";
  for (const [value, text] of [["0", "Off"], ["7", "7d"], ["30", "30d"], ["90", "90d"]]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    reminder.append(option);
  }
  reminder.value = String(settings.reminderDays[targetId] || 0);
  reminder.addEventListener("change", () => void saveTargetReminder(targetId, reminder.value));

  controls.append(action, age, reminder);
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

async function saveTargetReminder(targetId, value) {
  const reminderDays = { ...settings.reminderDays };
  if (value === "0") {
    delete reminderDays[targetId];
  } else {
    const days = Number(value);
    if (![7, 30, 90].includes(days)) {
      setStatus("Choose a weekly, monthly, quarterly, or disabled reminder.", "error");
      return;
    }
    reminderDays[targetId] = days;
  }
  settings = await saveSettings({ reminderDays });
  renderFolders();
  setStatus("");
}

function isReminderDue(targetId) {
  const interval = settings.reminderDays[targetId];
  const lastCleaned = settings.lastCleanedAt[targetId];
  return Boolean(interval && lastCleaned &&
    Date.now() - Date.parse(lastCleaned) >= interval * 24 * 60 * 60 * 1000);
}

function showDueReminders() {
  const due = [
    ...FOLDERS.filter((folder) => isReminderDue(folder.id)).map((folder) => folder.label),
    ...settings.customLabels
      .filter((label) => isReminderDue(`custom:${label}`))
      .map((label) => label)
  ];
  if (due.length > 0) {
    setStatus(`Cleanup reminder due for: ${due.join(", ")}.`, "");
  }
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

  const visibleLabels = filterLabelsByQuery(settings.customLabels, elements.labelSearchInput.value);
  for (const labelName of visibleLabels) {
    const row = document.createElement("div");
    row.className = "folder-item";

    const left = document.createElement("div");
    left.className = "folder-left";
    const textWrap = document.createElement("div");
    const name = document.createElement("span");
    name.className = "folder-name";
    const parsedLabel = parseNestedLabel(labelName);
    name.textContent = parsedLabel.depth > 0 ? `${parsedLabel.parent} › ${parsedLabel.leaf}` : parsedLabel.leaf;
    name.title = parsedLabel.full;
    const description = document.createElement("span");
    description.className = "folder-desc";
    const actionId = getTargetAction(`custom:${labelName}`);
    description.textContent = `Custom Gmail label · ${getActionDisplayName(actionId)}${isReminderDue(`custom:${labelName}`) ? " · reminder due" : ""}`;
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

function renderExportFieldChoices() {
  elements.exportFieldsList.textContent = "";
  for (const field of HISTORY_EXPORT_FIELDS) {
    const label = document.createElement("label");
    label.className = "export-field-chip";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = settings.exportFields.includes(field);
    checkbox.addEventListener("change", async () => {
      const next = checkbox.checked
        ? [...new Set([...settings.exportFields, field])]
        : settings.exportFields.filter((item) => item !== field);
      settings = await saveSettings({ exportFields: next });
      renderExportFieldChoices();
    });
    label.append(checkbox, ` ${field}`);
    elements.exportFieldsList.append(label);
  }
}

function renderProfiles() {
  const selected = elements.profileSelect.value;
  elements.profileSelect.textContent = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choose a profile";
  elements.profileSelect.append(placeholder);
  const activeIndex = getGmailAccountIndex(activeGmailTab?.url || "") ?? settings.gmailAccount;
  const matching = new Set(getProfilesForAccount(settings.profiles, activeIndex));
  for (const [index, profile] of settings.profiles.entries()) {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = matching.has(profile) ? profile.name : `${profile.name} (other account)`;
    elements.profileSelect.append(option);
  }
  if ([...elements.profileSelect.options].some((option) => option.value === selected)) {
    elements.profileSelect.value = selected;
  }
  elements.removeProfile.disabled = busy || !elements.profileSelect.value;
}

function renderQueryFavorites() {
  const selected = elements.queryFavoriteSelect.value;
  elements.queryFavoriteSelect.textContent = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choose a saved search";
  elements.queryFavoriteSelect.append(placeholder);
  for (const [index, favorite] of settings.queryFavorites.entries()) {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = favorite.name;
    elements.queryFavoriteSelect.append(option);
  }
  if ([...elements.queryFavoriteSelect.options].some((option) => option.value === selected)) {
    elements.queryFavoriteSelect.value = selected;
  }
  elements.openQueryFavorite.disabled = busy || !elements.queryFavoriteSelect.value;
  elements.removeQueryFavorite.disabled = busy || !elements.queryFavoriteSelect.value;
}

function createProfileSettings() {
  return {
    daysOld: settings.daysOld,
    folders: [...settings.folders],
    customLabels: [...settings.customLabels],
    folderActions: { ...settings.folderActions },
    customLabelActions: { ...settings.customLabelActions },
    targetAgeDays: { ...settings.targetAgeDays },
    agePresets: settings.agePresets.map((preset) => ({ ...preset })),
    maxPerRun: settings.maxPerRun,
    destinationLabel: settings.destinationLabel,
    reminderDays: { ...settings.reminderDays },
    filters: { ...settings.filters },
    nonTrashAction: settings.nonTrashAction,
    dryRun: settings.dryRun
  };
}

async function saveCurrentProfile() {
  const name = elements.profileName.value.trim();
  if (!name || name.length > 32 || /[\u0000-\u001f\u007f]/.test(name)) {
    setStatus("Profile name must be 1–32 characters without control characters.", "error");
    return;
  }
  if (settings.profiles.some((profile) => profile.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    setStatus("A profile with that name already exists.", "error");
    return;
  }
  if (settings.profiles.length >= MAX_SAVED_PROFILES) {
    setStatus(`You can save up to ${MAX_SAVED_PROFILES} cleanup profiles.`, "error");
    return;
  }
  settings = await saveSettings({
    profiles: [...settings.profiles, { name, settings: createProfileSettings() }]
  });
  elements.profileName.value = "";
  renderProfiles();
  elements.profileSelect.value = String(settings.profiles.length - 1);
  setBusy(busy);
  setStatus(`Saved cleanup profile “${name}”.`, "success");
}

async function applySelectedProfile() {
  const index = Number.parseInt(elements.profileSelect.value, 10);
  const profile = Number.isInteger(index) ? settings.profiles[index] : null;
  if (!profile) {
    setBusy(busy);
    return;
  }
  settings = await saveSettings({
    ...profile.settings,
    profiles: settings.profiles
  });
  syncFormFromSettings();
  invalidateScan();
  setStatus(`Loaded cleanup profile “${profile.name}”.`, "success");
}

async function saveQueryFavorite() {
  const name = elements.queryFavoriteName.value.trim();
  let query;
  try {
    query = validateCustomSearchQuery(elements.customQuery.value);
  } catch (error) {
    setStatus(error.message, "error");
    return;
  }
  if (!name || name.length > 32 || /[\u0000-\u001f\u007f]/.test(name)) {
    setStatus("Favorite name must be 1–32 characters without control characters.", "error");
    return;
  }
  if (settings.queryFavorites.some((favorite) => favorite.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    setStatus("A search favorite with that name already exists.", "error");
    return;
  }
  if (settings.queryFavorites.length >= MAX_QUERY_FAVORITES) {
    setStatus(`You can save up to ${MAX_QUERY_FAVORITES} search favorites.`, "error");
    return;
  }
  settings = await saveSettings({
    customSearchQuery: query,
    queryFavorites: [...settings.queryFavorites, { name, query }]
  });
  elements.queryFavoriteName.value = "";
  renderQueryFavorites();
  elements.queryFavoriteSelect.value = String(settings.queryFavorites.length - 1);
  setBusy(busy);
  setStatus(`Saved Gmail search favorite “${name}”.`, "success");
}

function getSelectedQueryFavorite() {
  const index = Number.parseInt(elements.queryFavoriteSelect.value, 10);
  return Number.isInteger(index) ? settings.queryFavorites[index] || null : null;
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
  renderProfiles();
  renderQueryFavorites();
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
  elements.safetyLimit.value = String(settings.safetyLimit);
  elements.destinationLabel.value = settings.destinationLabel;
  elements.customQuery.value = settings.customSearchQuery;
  elements.nonTrashAction.value = settings.nonTrashAction;
  elements.deduplicateTargetsToggle.checked = settings.deduplicateTargets;
  elements.readOnlyToggle.checked = settings.readOnlyMode;
  elements.highContrastToggle.checked = settings.highContrast;
  document.body.classList.toggle("high-contrast", settings.highContrast);
  elements.compactLayoutToggle.checked = settings.compactLayout;
  elements.desktopNotifyToggle.checked = settings.desktopNotifications;
  elements.historyEnabledToggle.checked = settings.historyEnabled;
  elements.recordScanHistoryToggle.checked = settings.recordScanHistory;
  elements.historyRetentionInput.value = String(settings.historyRetentionDays);
  renderExportFieldChoices();
  document.body.classList.toggle("compact", settings.compactLayout);
  elements.themeSelect.value = settings.theme;
  document.documentElement.dataset.theme = settings.theme;
  elements.localeSelect.value = settings.locale;
  applyLocale();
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
  elements.sortResults.value = settings.sortResultsByCount ? "count" : "folder";
  const activeFilters = countActiveFilters(settings.filters);
  elements.activeFilterBadge.hidden = activeFilters === 0;
  elements.activeFilterBadge.textContent = `${activeFilters} active`;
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

function getScanConfigurationKey(accountUrl) {
  return JSON.stringify({
    gmailAccount: settings.gmailAccount,
    accountIndex: getGmailAccountIndex(accountUrl),
    folders: settings.folders,
    customLabels: settings.customLabels,
    daysOld: settings.daysOld,
    targetAgeDays: settings.targetAgeDays,
    folderActions: settings.folderActions,
    customLabelActions: settings.customLabelActions,
    destinationLabel: settings.destinationLabel,
    filters: settings.filters
  });
}

function renderResumeState() {
  const progress = savedScanProgress;
  const hasTargets = Array.isArray(progress?.targets);
  const nextIndex = Number.isInteger(progress?.nextIndex) ? progress.nextIndex : 0;
  const canResume = hasTargets &&
    (nextIndex < progress.targets.length ||
      (Array.isArray(progress.failedTargets) && progress.failedTargets.length > 0));
  elements.scanResumeRow.hidden = !canResume;
  elements.resumeScanButton.textContent = hasTargets && nextIndex < progress.targets.length
    ? "Resume scan"
    : "Retry failed folders";
  elements.resumeScanButton.disabled = busy || !canResume;
  elements.discardScanButton.disabled = busy || !canResume;
}

function invalidateScan() {
  lastScan = null;
  elements.results.hidden = true;
  elements.confirmCard.hidden = true;
  elements.comparisonCard.hidden = true;
  if (savedScanProgress &&
      savedScanProgress.configurationKey !== getScanConfigurationKey(activeGmailTab?.url)) {
    savedScanProgress = null;
    void clearScanProgress();
    renderResumeState();
  }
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
  const actionBreakdown = summarizeScanBreakdown(scan.items);
  elements.resultActionSummary.textContent = actionBreakdown.length
    ? `Combined preview by action: ${actionBreakdown.map((entry) => `${entry.approximate ? "~" : ""}${entry.count.toLocaleString()} ${getActionSummaryVerb(entry.action)}`).join(" · ")}`
    : "No completed folder scans yet.";

  const items = sortScanItems(scan.items, settings.sortResultsByCount);
  const maxCount = Math.max(1, ...items.map((item) => item.count));
  for (const item of items) {
    const row = document.createElement("div");
    row.className = "breakdown-row";

    const meta = document.createElement("div");
    meta.className = "breakdown-meta";

    const includeCheck = document.createElement("input");
    includeCheck.type = "checkbox";
    includeCheck.checked = item.selected !== false;
    includeCheck.setAttribute("aria-label", `Include ${item.label} in cleanup`);
    includeCheck.addEventListener("change", () => {
      item.selected = includeCheck.checked;
    });
    const label = document.createElement("span");
    label.append(includeCheck, ` ${item.label} · ${item.actionLabel} · ${item.ageSummary}`);

    const right = document.createElement("div");
    right.className = "breakdown-right";

    const count = document.createElement("strong");
    count.textContent = item.display;

    const openBtn = document.createElement("button");
    openBtn.className = "open-link-btn";
    openBtn.type = "button";
    openBtn.textContent = "New tab";
    openBtn.title = `Open ${item.label} search in a new Gmail tab`;
    openBtn.addEventListener("click", () => {
      void openSearchInGmail(item.query, true);
    });

    const copyBtn = document.createElement("button");
    copyBtn.className = "open-link-btn";
    copyBtn.type = "button";
    copyBtn.textContent = "Copy";
    copyBtn.title = `Copy the generated ${item.label} Gmail query`;
    copyBtn.addEventListener("click", () => {
      void copySearchQuery(item.query);
    });

    right.append(count, openBtn, copyBtn);
    meta.append(label, right);

    const track = document.createElement("div");
    track.className = "breakdown-bar-track";
    const fill = document.createElement("div");
    fill.className = "breakdown-bar-fill";
    fill.style.width = `${item.count > 0 ? Math.max(4, Math.round((item.count / maxCount) * 100)) : 0}%`;
    track.append(fill);

    const queryDetails = document.createElement("details");
    queryDetails.className = "query-details";
    const querySummary = document.createElement("summary");
    querySummary.textContent = "Search query";
    const queryCode = document.createElement("code");
    queryCode.textContent = item.query;
    queryDetails.append(querySummary, queryCode);
    row.append(meta, track, queryDetails);
    elements.breakdownList.append(row);
  }

  for (const failed of scan.failedTargets || []) {
    const row = document.createElement("div");
    row.className = "breakdown-row scan-failed-row";
    const meta = document.createElement("div");
    meta.className = "breakdown-meta";
    const label = document.createElement("span");
    label.textContent = `${failed.label} · scan failed`;
    const retry = document.createElement("button");
    retry.className = "open-link-btn";
    retry.type = "button";
    retry.textContent = "Retry";
    retry.title = `Retry scanning ${failed.label}`;
    retry.disabled = busy;
    retry.addEventListener("click", () => void retrySingleTarget(failed.id));
    meta.append(label, retry);
    const error = document.createElement("p");
    error.className = "field-help";
    error.textContent = failed.error;
    row.append(meta, error);
    elements.breakdownList.append(row);
  }

  elements.comparisonList.textContent = "";
  for (const comparison of scan.comparison || []) {
    const row = document.createElement("div");
    row.className = "comparison-row";
    const label = document.createElement("span");
    label.textContent = comparison.label;
    const counts = document.createElement("strong");
    counts.textContent = `${comparison.beforeDisplay} → ${comparison.afterDisplay} · ${comparison.processedCount} processed`;
    row.append(label, counts);
    elements.comparisonList.append(row);
  }
  elements.comparisonCard.hidden = !scan.comparison?.length;
  elements.totalCount.textContent = scan.totalDisplay;
  if (chrome.action?.setBadgeText) {
    void chrome.action.setBadgeText({ text: formatBadgeCount(scan.totalCount) });
    void chrome.action.setBadgeBackgroundColor?.({ color: scan.approximate ? "#8a5300" : "#1a73e8" });
  }
  elements.approxNote.hidden = false;
  elements.approxNote.textContent = scan.approximate ? "Estimated" : "Exact";
  elements.approxExplanation.hidden = false;
  const elapsedLabel = scan.durationMs !== null && scan.durationMs !== undefined
    ? ` (scanned in ${formatDurationMs(scan.durationMs)})`
    : "";
  elements.approxExplanation.textContent = `${explainResultPrecision(scan.approximate)}${elapsedLabel}`;
  elements.runLimitNote.textContent =
    `One run is limited to ${settings.maxPerRun.toLocaleString()} conversations across all selected targets.`;
  elements.previewTourBanner.hidden = settings.previewTourDismissed;
  elements.results.hidden = false;
  elements.confirmCard.hidden = true;
  updateActionButtonLabel();
  if (settings.readOnlyMode) {
    elements.actionButton.hidden = true;
  }
}

async function copySearchQuery(query) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(query);
    } else {
      const input = document.createElement("textarea");
      input.value = query;
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.append(input);
      try {
        input.select();
        if (!document.execCommand("copy")) {
          throw new Error("Clipboard access was denied.");
        }
      } finally {
        input.remove();
      }
    }
    setStatus("Generated Gmail search query copied.", "success");
  } catch (error) {
    setStatus(`Could not copy the search query: ${error.message}`, "error");
  }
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

  const scanTargets = buildScanTargets(searchFilters);
  await clearScanProgress();
  savedScanProgress = {
    configurationKey: getScanConfigurationKey(activeGmailTab.url),
    accountLabel: parseGmailAccountLabel(activeGmailTab.url),
    targets: scanTargets,
    nextIndex: 0,
    items: [],
    failedTargets: [],
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  await continueScan(savedScanProgress);
}

function buildScanTargets(searchFilters) {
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
  const targets = [...enabledFolders, ...enabledCustomLabels];
  return settings.deduplicateTargets ? deduplicateTargetQueries(targets) : targets;
}

function createScanItem(target, result) {
  return {
    ...target,
    count: result.count,
    approximate: Boolean(result.approximate),
    display: result.display
  };
}

function buildScanResult(progress) {
  const items = [...progress.items];
  const totalCount = items.reduce((sum, item) => sum + item.count, 0);
  const approximate = items.some((item) => item.approximate);
  return {
    daysOld: settings.daysOld,
    ageSummary: getAgeSummary(settings.filters, settings.daysOld),
    accountLabel: progress.accountLabel,
    items,
    failedTargets: [...(progress.failedTargets || [])],
    totalCount,
    approximate,
    totalDisplay: approximate ? `${totalCount.toLocaleString()}+` : totalCount.toLocaleString(),
    scannedAt: progress.updatedAt,
    durationMs: computeElapsedMs(progress.startedAt, progress.updatedAt)
  };
}

async function persistScanProgress(progress) {
  progress.updatedAt = new Date().toISOString();
  savedScanProgress = progress;
  await saveScanProgress(progress);
  renderResumeState();
}

async function clearCompletedScanProgress() {
  savedScanProgress = null;
  await clearScanProgress();
  renderResumeState();
}

async function continueScan(progress, retryFailures = false) {
  scanCancelled = false;
  setBusy(true);
  elements.confirmCard.hidden = true;
  setStatus("");
  setProgress(true, 0.04, "Preparing Gmail tab…");

  try {
    await refreshGmailTabState();
    if (!activeGmailTab) {
      throw new Error("The selected Gmail account is not open. Open it and resume the scan.");
    }
    while (progress.nextIndex < progress.targets.length && !scanCancelled) {
      const index = progress.nextIndex;
      const target = progress.targets[index];
      setProgress(
        true,
        0.05 + (index / progress.targets.length) * 0.9,
        `Scanning ${target.label} (${index + 1} of ${progress.targets.length})…`
      );
      await persistScanProgress(progress);
      try {
        const response = await sendToGmailTab(activeGmailTab.id, {
          type: "SCAN_QUERY",
          query: target.query
        });
        if (!response.ok) {
          throw new Error(response.error || `Failed to scan ${target.label}.`);
        }
        progress.items = progress.items.filter((item) => item.id !== target.id);
        progress.items.push(createScanItem(target, response.result));
        progress.failedTargets = progress.failedTargets.filter((item) => item.id !== target.id);
      } catch (error) {
        progress.failedTargets = [
          ...progress.failedTargets.filter((item) => item.id !== target.id),
          { ...target, error: error.message }
        ];
      }
      progress.nextIndex = index + 1;
      await persistScanProgress(progress);
    }

    if (retryFailures && !scanCancelled && progress.nextIndex >= progress.targets.length) {
      await retryFailedTargets(progress, false);
    }

    lastScan = buildScanResult(progress);
    setProgress(false);
    renderScanResults(lastScan);
    if (!scanCancelled && settings.recordScanHistory) {
      await appendHistory({
        id: `${Date.now()}-scan`,
        timestamp: new Date().toISOString(),
        mode: "scan",
        status: "success",
        daysOld: lastScan.daysOld,
        ageSummary: lastScan.ageSummary,
        folders: lastScan.items.map((item) => item.label),
        totalCount: lastScan.totalCount
      });
    }
    if (!scanCancelled && settings.desktopNotifications && typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("TrashDash scan complete", { body: `${lastScan.totalDisplay} matching conversation(s).` });
    }
    if (scanCancelled) {
      setStatus("Scan paused after the current folder. Resume it when ready.", "");
    } else if (progress.failedTargets.length > 0) {
      setStatus(`Scan finished with ${progress.failedTargets.length} failed target(s). Retry individually or resume.`, "error");
    } else if (lastScan.totalCount === 0) {
      setStatus("No conversations match the selected Gmail search filters.", "success");
    } else if (settings.dryRun) {
      setStatus("Dry-run enabled. Review preview or run simulation.", "");
    } else {
      setStatus("Review counts above before confirming cleanup.", "");
    }
    if (!scanCancelled && progress.failedTargets.length === 0) {
      await clearCompletedScanProgress();
    }
  } catch (error) {
    setProgress(false);
    lastScan = buildScanResult(progress);
    renderScanResults(lastScan);
    setStatus(`Scan interrupted: ${error.message}`, "error");
    await persistScanProgress(progress);
  } finally {
    setProgress(false);
    setBusy(false);
    renderResumeState();
  }
}

async function resumeScan() {
  if (busy || !savedScanProgress) {
    return;
  }
  if (savedScanProgress.configurationKey !== getScanConfigurationKey(activeGmailTab?.url)) {
    await clearCompletedScanProgress();
    setStatus("Saved scan settings changed. Start a new scan to refresh the preview.", "error");
    return;
  }
  await continueScan(savedScanProgress, true);
}

async function retryFailedTargets(progress, singleTargetId) {
  const targets = progress.failedTargets.filter(
    (target) => !singleTargetId || target.id === singleTargetId
  );
  for (const target of targets) {
    if (scanCancelled) {
      break;
    }
    const pos = targets.indexOf(target) + 1;
    setProgress(true, 0.95, `Retrying ${target.label} (${pos} of ${targets.length})…`);
    try {
      const response = await sendToGmailTab(activeGmailTab.id, {
        type: "SCAN_QUERY",
        query: target.query
      });
      if (!response.ok) {
        throw new Error(response.error || `Failed to scan ${target.label}.`);
      }
      progress.items = progress.items.filter((item) => item.id !== target.id);
      progress.items.push(createScanItem(target, response.result));
      progress.failedTargets = progress.failedTargets.filter((item) => item.id !== target.id);
    } catch (error) {
      progress.failedTargets = progress.failedTargets.map((failed) =>
        failed.id === target.id ? { ...failed, error: error.message } : failed
      );
    }
    await persistScanProgress(progress);
  }
}

async function retrySingleTarget(targetId) {
  if (busy || !savedScanProgress || !activeGmailTab) {
    return;
  }
  scanCancelled = false;
  setBusy(true);
  try {
    await retryFailedTargets(savedScanProgress, targetId);
    lastScan = buildScanResult(savedScanProgress);
    renderScanResults(lastScan);
    if (savedScanProgress.failedTargets.length === 0 &&
        savedScanProgress.nextIndex >= savedScanProgress.targets.length) {
      await clearCompletedScanProgress();
      setStatus("All scan targets completed.", "success");
    } else {
      setStatus("The target could not be scanned. Retry it or resume the scan.", "error");
    }
  } finally {
    setBusy(false);
    renderResumeState();
  }
}

function showConfirmDialog() {
  if (settings.readOnlyMode) {
    setStatus("Read-only scan mode is enabled. Turn it off to run cleanup actions.", "");
    return;
  }
  if (!lastScan || lastScan.totalCount === 0) {
    return;
  }
  if (settings.dryRun) {
    void executeCleanup();
    return;
  }

  const activeItems = lastScan.items.filter((item) => item.count > 0 && item.selected !== false);
  const countsByAction = new Map();
  for (const item of activeItems) {
    countsByAction.set(item.action, (countsByAction.get(item.action) || 0) + item.count);
  }
  const parts = [...countsByAction].map(([action, count]) => {
    return `~${count.toLocaleString()} ${getActionSummaryVerb(action)}`;
  });
  const needsPermanentOptIn = activeItems.some((item) => item.action === "delete");
  const needsTypedConfirm = requiresTypedConfirmation(lastScan.totalCount, Math.min(settings.safetyLimit, LARGE_CLEANUP_THRESHOLD));
  elements.typedConfirmInput.value = "";
  elements.typedConfirmRow.hidden = !needsTypedConfirm;
  elements.permanentOptIn.checked = false;
  elements.permanentOptInRow.hidden = !needsPermanentOptIn;
  elements.permanentSecondCheck.checked = false;
  elements.permanentSecondCheckRow.hidden = !needsPermanentOptIn;
  const accountSummary = lastScan.accountLabel.match(/account #\d+/i)?.[0] || "selected Gmail account";

  elements.confirmSummary.textContent =
    `This will process up to ${settings.maxPerRun.toLocaleString()} conversations total: ${parts.join("; ")} in ${activeItems.map((i) => i.label).join(", ")} using ${accountSummary}.`;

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
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  elements.confirmCard.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
  elements.cancelConfirm.focus();
}

async function executeCleanup() {
  if (busy || !lastScan || lastScan.totalCount === 0) {
    return;
  }

  const currentScan = lastScan;
  const targets = currentScan.items.filter((item) => item.count > 0 && item.selected !== false);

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
      destinationLabel: targets.some((target) => target.action === "label") ? settings.destinationLabel : "",
      deletedCount: targets.filter((t) => t.action === "delete").reduce((s, t) => s + t.count, 0),
      trashedCount: targets.filter((t) => t.action === "trash").reduce((s, t) => s + t.count, 0),
      totalCount: currentScan.totalCount
    });
    setStatus(formatDryRunSummary(targets), "success");
    return;
  }

  if (targets.some((target) => target.action === "delete") && !isScanFresh(currentScan.scannedAt)) {
    setStatus("This scan preview is older than 5 minutes. Run a fresh scan before deleting permanently.", "error");
    return;
  }

  if (targets.some((target) => target.action === "delete") && (!elements.permanentOptIn.checked || !elements.permanentSecondCheck.checked)) {
    setStatus("Complete both permanent-deletion confirmation checkboxes before continuing.", "error");
    return;
  }

  await refreshGmailTabState();
  if (!activeGmailTab) {
    setStatus("Gmail tab was closed. Reopen Gmail and scan again.", "error");
    return;
  }
  if (isAccountSessionMismatch(currentScan.accountLabel, activeGmailTab.url)) {
    setStatus("The active Gmail account changed since this scan. Re-scan before acting.", "error");
    return;
  }

  setBusy(true);
  elements.confirmCard.hidden = true;
  setStatus("");
  setProgress(true, 0.05, "Starting cleanup in Gmail tab…");

  const actionTotals = {};
  let remainingBudget = settings.maxPerRun;
  const completedTargets = [];
  const comparisons = [];
  const partialFailures = [];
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
        `Cleaning ${target.label} (${i + 1} of ${targets.length} · ${target.display} matched · ${remainingBudget.toLocaleString()} left in budget)…`
      );

      const guardedQuery = applyPostScanGuard(target.query, currentScan.scannedAt);
      const response = await sendToGmailTab(activeGmailTab.id, {
        type: "ACT_ON_QUERY",
        query: guardedQuery,
        action: target.action,
        destinationLabel: settings.destinationLabel,
        maxItems: remainingBudget
      });

      const processedCount = Math.max(0, Number(response.result?.processedCount) || 0);
      if (response.result) {
        comparisons.push(buildCountComparison(target, response.result));
        try {
          const refreshed = await sendToGmailTab(activeGmailTab.id, {
            type: "SCAN_QUERY",
            query: target.query
          });
          if (refreshed.ok && refreshed.result) {
            currentScan.items = currentScan.items.map((item) =>
              item.id === target.id
                ? {
                    ...item,
                    count: refreshed.result.count,
                    approximate: Boolean(refreshed.result.approximate),
                    display: refreshed.result.display
                  }
                : item
            );
            currentScan.totalCount = currentScan.items.reduce((sum, item) => sum + item.count, 0);
            currentScan.approximate = currentScan.items.some((item) => item.approximate);
            currentScan.totalDisplay = currentScan.approximate
              ? `${currentScan.totalCount.toLocaleString()}+`
              : currentScan.totalCount.toLocaleString();
          }
        } catch {
          // Keep the action's reported remaining count if live refresh fails.
        }
      }
      actionTotals[target.action] = (actionTotals[target.action] || 0) + processedCount;
      remainingBudget = Math.max(0, remainingBudget - processedCount);
      if (remainingBudget === 0 &&
          (i + 1 < targets.length || Number(response.result?.remainingCount) > 0)) {
        limitReached = true;
      }
      if (processedCount > 0) {
        completedTargets.push(target.label);
        const lastCleanedAt = { ...settings.lastCleanedAt, [target.id]: new Date().toISOString() };
        settings = await saveSettings({ lastCleanedAt });
        renderFolders();
      }
      if (!response.ok) {
        partialFailures.push({
          id: target.id,
          label: target.label,
          processedCount,
          error: response.error || `Could not clean ${target.label}.`
        });
        continue;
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
      destinationLabel: actionTotals.label ? settings.destinationLabel : "",
      deletedCount: deletedTotal,
      trashedCount: trashedTotal,
      totalCount: totalProcessed,
      partialFailures
    });

    setProgress(false);
    const summary = [];
    if (deletedTotal > 0) {
      summary.push(`${deletedTotal.toLocaleString()} deleted`);
    }
    if (trashedTotal > 0) {
      summary.push(`${trashedTotal.toLocaleString()} moved to Trash`);
      elements.undoTrashBtn.hidden = false;
    }
    for (const [action, count] of Object.entries(actionTotals)) {
      if (action === "delete" || action === "trash" || count <= 0) {
        continue;
      }
      summary.push(`${count.toLocaleString()} ${getActionSummaryVerb(action)}`);
    }
    const report = buildCompletionReport({ actionTotals, completedTargets, partialFailures, limitReached });
    elements.completionReportText.textContent = report.headline;
    elements.completionReport.hidden = false;
    const failureReport = formatPartialFailureReport(partialFailures);
    setStatus(
      `Actions complete: ${summary.join(", ") || "no conversations processed"}.${limitReached ? ` The ${settings.maxPerRun.toLocaleString()}-conversation run limit was reached; scan again to continue.` : ""}` +
        (failureReport ? ` Partial failures — ${failureReport}` : ""),
      failureReport ? "error" : "success"
    );
    lastScan = { ...currentScan, comparison: comparisons };
    renderScanResults(lastScan);
    elements.actionButton.hidden = true;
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
      destinationLabel: actionTotals.label ? settings.destinationLabel : "",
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
  const allHistory = await getHistory();
  const stats = getHistoryStats(allHistory);
  elements.historyStats.textContent = `${stats.totalRuns} run(s) · ${stats.totalConversations.toLocaleString()} processed · ${stats.dryRuns} dry-run · ${stats.errors} stopped`;
  const history = filterHistoryEntries(allHistory, {
    query: elements.historySearchInput.value,
    status: elements.historyStatusFilter.value
  });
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
    badge.textContent = getHistoryEntryLabel(entry);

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
  savedScanProgress = await getScanProgress();
  renderResumeState();
  const compat = checkBrowserCompatibility({
    hasTabs: Boolean(chrome.tabs?.query),
    hasScripting: Boolean(chrome.scripting?.executeScript),
    hasStorage: Boolean(chrome.storage?.local)
  });
  if (!compat.compatible) {
    setStatus(`Missing browser APIs: ${compat.missing.join(", ")}.`, "error");
  } else if (typeof navigator !== "undefined" && navigator.userAgent && !isSupportedChromiumBrowser(navigator.userAgent)) {
    setStatus("This browser may not support all Chromium extension features.", "");
  }
  showDueReminders();
  if (!settings.onboardingCompleted) {
    showOnboarding();
  }
  if (settings.lastActiveTab === "history") {
    switchTab("history");
  } else {
    void renderHistory();
  }

  elements.openGmailBtn.addEventListener("click", () => {
    void openSelectedGmail();
  });
  elements.openGmailBannerBtn.addEventListener("click", () => {
    void openSelectedGmail();
  });
  elements.openSettingsBtn.addEventListener("click", () => {
    const url = chrome.runtime?.getURL?.("settings.html");
    if (url && chrome.tabs?.create) {
      void chrome.tabs.create({ url });
    }
  });
  elements.openSidePanelBtn.addEventListener("click", () => {
    const url = chrome.runtime?.getURL?.("sidepanel.html");
    if (url && chrome.tabs?.create) {
      void chrome.tabs.create({ url });
    }
  });
  elements.onboardingHelp.addEventListener("click", () => {
    switchTab("clean");
    showOnboarding();
  });
  elements.onboardingBack.addEventListener("click", () => {
    onboardingStep = Math.max(0, onboardingStep - 1);
    renderOnboarding();
  });
  elements.onboardingNext.addEventListener("click", () => {
    if (onboardingStep < ONBOARDING_STEPS.length - 1) {
      onboardingStep += 1;
      renderOnboarding();
    } else {
      void finishOnboarding().catch((error) => setStatus(error.message, "error"));
    }
  });
  elements.onboardingSkip.addEventListener("click", () => {
    void finishOnboarding().catch((error) => setStatus(error.message, "error"));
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
  elements.resetFiltersBtn.addEventListener("click", async () => {
    settings = await saveSettings({ filters: { ...DEFAULT_SEARCH_FILTERS } });
    syncFormFromSettings();
    invalidateScan();
    setStatus("Search filters reset to defaults.", "success");
  });
  elements.selectAllCategories.addEventListener("click", async () => {
    const catIds = FOLDERS.filter((folder) => !folder.permanentOnly).map((folder) => folder.id);
    settings = await saveSettings({ folders: [...new Set([...settings.folders, ...catIds])] });
    invalidateScan();
    renderFolders();
    setStatus("Added all Gmail categories to scan targets.", "success");
  });
  elements.clearAllTargets.addEventListener("click", async () => {
    settings = await saveSettings({ folders: [], customLabels: [] });
    invalidateScan();
    renderFolders();
    setStatus("All folder and custom-label targets cleared.", "success");
  });

  elements.addCustomLabel.addEventListener("click", () => void addCustomLabel());
  elements.labelSearchInput.addEventListener("input", renderCustomLabels);
  elements.customLabelInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void addCustomLabel();
    }
  });

  for (const control of elements.advancedFilters.querySelectorAll(
    "#exclude-starred-toggle, #exclude-important-toggle, #after-date-input, #before-date-input, #sender-filter-input, #min-size-input, #max-size-input, #has-attachment-toggle, #read-state-select, #automated-only-toggle, #exclude-calendar-toggle"
  )) {
    control.addEventListener("change", () => void onSearchFiltersChange());
  }

  elements.gmailAccount.addEventListener("change", async () => {
    settings = await saveSettings({ gmailAccount: elements.gmailAccount.value });
    await refreshGmailTabState();
    invalidateScan();
    setStatus("");
  });

  elements.profileSelect.addEventListener("change", () => void applySelectedProfile());
  elements.saveProfile.addEventListener("click", () => void saveCurrentProfile());
  elements.importSettingsBtn.addEventListener("click", () => elements.importSettingsInput.click());
  elements.importSettingsInput.addEventListener("change", async () => {
    const file = elements.importSettingsInput.files?.[0];
    if (!file) return;
    try {
      const imported = parseImportedSettings(await file.text());
      settings = await saveSettings(imported);
      syncFormFromSettings();
      renderFolders();
      renderProfiles();
      setStatus("Imported cleanup settings.", "success");
    } catch (error) {
      setStatus(error.message, "error");
    } finally {
      elements.importSettingsInput.value = "";
    }
  });
  elements.exportSettingsBtn.addEventListener("click", () => {
    const blob = new Blob([serializeSettingsExport(settings)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "trashdash-settings.json";
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Exported cleanup settings JSON.", "success");
  });
  elements.profileName.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void saveCurrentProfile();
    }
  });
  elements.removeProfile.addEventListener("click", async () => {
    const index = Number.parseInt(elements.profileSelect.value, 10);
    if (!Number.isInteger(index) || !settings.profiles[index]) {
      return;
    }
    const name = settings.profiles[index].name;
    settings = await saveSettings({
      profiles: settings.profiles.filter((_, profileIndex) => profileIndex !== index)
    });
    renderProfiles();
    elements.profileSelect.value = "";
    setBusy(busy);
    setStatus(`Removed cleanup profile “${name}”.`, "success");
  });

  elements.customQuery.addEventListener("change", async () => {
    try {
      const query = elements.customQuery.value.trim()
        ? validateCustomSearchQuery(elements.customQuery.value)
        : "";
      settings = await saveSettings({ customSearchQuery: query });
      elements.customQuery.value = query;
      setStatus("");
    } catch (error) {
      setStatus(error.message, "error");
      elements.customQuery.value = settings.customSearchQuery;
    }
  });
  elements.saveQueryFavorite.addEventListener("click", () => void saveQueryFavorite());
  elements.queryFavoriteName.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void saveQueryFavorite();
    }
  });
  elements.queryFavoriteSelect.addEventListener("change", async () => {
    const favorite = getSelectedQueryFavorite();
    elements.customQuery.value = favorite?.query || "";
    settings = await saveSettings({ customSearchQuery: elements.customQuery.value });
    setBusy(busy);
  });
  elements.openQueryFavorite.addEventListener("click", () => {
    const favorite = getSelectedQueryFavorite();
    if (favorite) {
      void openSearchInGmail(favorite.query, true);
    }
  });
  elements.removeQueryFavorite.addEventListener("click", async () => {
    const index = Number.parseInt(elements.queryFavoriteSelect.value, 10);
    if (!Number.isInteger(index) || !settings.queryFavorites[index]) {
      return;
    }
    const name = settings.queryFavorites[index].name;
    settings = await saveSettings({
      queryFavorites: settings.queryFavorites.filter((_, favoriteIndex) => favoriteIndex !== index)
    });
    renderQueryFavorites();
    elements.queryFavoriteSelect.value = "";
    setBusy(busy);
    setStatus(`Removed Gmail search favorite “${name}”.`, "success");
  });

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

  elements.safetyLimit.addEventListener("change", async () => {
    const limit = clampSafetyLimit(elements.safetyLimit.value);
    elements.safetyLimit.value = String(limit);
    settings = await saveSettings({ safetyLimit: limit });
    setStatus(`Safety confirmation threshold set to ${limit.toLocaleString()}.`, "success");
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

  elements.typedConfirmInput.addEventListener("input", () => setBusy(busy));
  elements.permanentOptIn.addEventListener("change", () => setBusy(busy));
  elements.permanentSecondCheck.addEventListener("change", () => setBusy(busy));

  elements.deduplicateTargetsToggle.addEventListener("change", async () => {
    settings = await saveSettings({ deduplicateTargets: elements.deduplicateTargetsToggle.checked });
    invalidateScan();
  });

  elements.themeSelect.addEventListener("change", async () => {
    settings = await saveSettings({ theme: elements.themeSelect.value });
    document.documentElement.dataset.theme = settings.theme;
  });

  elements.localeSelect.addEventListener("change", async () => {
    settings = await saveSettings({ locale: elements.localeSelect.value });
    applyLocale();
  });

  elements.desktopNotifyToggle.addEventListener("change", async () => {
    const enabled = elements.desktopNotifyToggle.checked;
    if (enabled && typeof Notification !== "undefined" && Notification.permission === "default") {
      await Notification.requestPermission?.();
    }
    settings = await saveSettings({ desktopNotifications: enabled });
  });

  elements.compactLayoutToggle.addEventListener("change", async () => {
    settings = await saveSettings({ compactLayout: elements.compactLayoutToggle.checked });
    document.body.classList.toggle("compact", settings.compactLayout);
  });

  elements.highContrastToggle.addEventListener("change", async () => {
    settings = await saveSettings({ highContrast: elements.highContrastToggle.checked });
    document.body.classList.toggle("high-contrast", settings.highContrast);
  });

  elements.readOnlyToggle.addEventListener("change", async () => {
    settings = await saveSettings({ readOnlyMode: elements.readOnlyToggle.checked });
    elements.actionButton.hidden = settings.readOnlyMode || !lastScan || lastScan.totalCount === 0;
    elements.confirmCard.hidden = true;
  });

  elements.dryRunToggle.addEventListener("change", async () => {
    settings = await saveSettings({ dryRun: elements.dryRunToggle.checked });
    elements.confirmCard.hidden = true;
    updateActionButtonLabel();
  });

  elements.openPermissionsBtn.addEventListener("click", () => {
    const url = chrome.runtime?.getURL?.("permissions.html");
    if (url && chrome.tabs?.create) {
      void chrome.tabs.create({ url });
    }
  });
  elements.checkLayoutBtn.addEventListener("click", async () => {
    await refreshGmailTabState();
    if (!activeGmailTab) {
      setStatus("Open a Gmail tab first to check layout compatibility.", "error");
      return;
    }
    try {
      const res = await sendToGmailTab(activeGmailTab.id, { type: "CHECK_LAYOUT" });
      elements.diagnosticsOutput.textContent = JSON.stringify(res.layout || {}, null, 2);
      elements.diagnosticsOutput.hidden = false;
      const ready = Boolean(res.layout?.hasMain && res.layout?.hasToolbar);
      setStatus(ready ? "Gmail layout looks compatible." : "Some Gmail controls were not detected.", ready ? "success" : "error");
    } catch (error) {
      setStatus(error.message, "error");
    }
  });
  elements.checkVersionBtn.addEventListener("click", () => {
    const current = chrome.runtime?.getManifest?.().version || "2.3.0";
    const target = elements.manualVersionInput.value.trim();
    if (!target) {
      setStatus(`Installed version: ${current}. Paste a release version to compare offline.`, "");
      return;
    }
    const res = evaluateManualUpdateCheck(current, target);
    elements.diagnosticsOutput.textContent = res.message;
    elements.diagnosticsOutput.hidden = false;
    setStatus(res.message, res.updateAvailable ? "" : "success");
  });
  elements.downloadSupportReportBtn.addEventListener("click", async () => {
    const history = await getHistory();
    const version = chrome.runtime?.getManifest?.().version || "2.3.0";
    const report = buildSanitizedSupportReport(settings, history, version);
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "trashdash-support-report.json";
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Downloaded sanitized support report (no emails or labels).", "success");
  });
  elements.runDiagnosticsBtn.addEventListener("click", async () => {
    const history = await getHistory();
    const report = buildPrivacyDiagnostics({
      settingsCount: Object.keys(settings).length,
      historyCount: history.length,
      hasPendingScan: Boolean(savedScanProgress)
    });
    elements.diagnosticsOutput.textContent = JSON.stringify(report, null, 2);
    elements.diagnosticsOutput.hidden = false;
  });
  elements.dismissStatusBtn.addEventListener("click", () => setStatus(""));
  elements.dismissPreviewTour.addEventListener("click", async () => {
    settings = await saveSettings({ previewTourDismissed: true });
    elements.previewTourBanner.hidden = true;
  });
  elements.scanButton.addEventListener("click", () => void handleScan());
  elements.resumeScanButton.addEventListener("click", () => void resumeScan());
  elements.cancelScanButton.addEventListener("click", () => {
    scanCancelled = true;
    elements.cancelScanButton.disabled = true;
    elements.progressText.textContent = "Cancellation requested; the current folder scan will finish first…";
  });
  elements.discardScanButton.addEventListener("click", async () => {
    await clearCompletedScanProgress();
    setStatus("Saved scan progress discarded.", "success");
  });
  elements.sortResults.addEventListener("change", async () => {
    settings = await saveSettings({ sortResultsByCount: elements.sortResults.value === "count" });
    if (lastScan) {
      renderScanResults(lastScan);
    }
  });
  elements.actionButton.addEventListener("click", showConfirmDialog);
  elements.cancelConfirm.addEventListener("click", () => {
    elements.confirmCard.hidden = true;
    updateActionButtonLabel();
    elements.actionButton.focus();
  });
  elements.confirmCleanup.addEventListener("click", () => void executeCleanup());
  elements.restoreTrashBtn.addEventListener("click", async () => {
    await openSearchInGmail(buildRestoreFromTrashQuery(1), true);
    setStatus("Opened Trash in a new Gmail tab so you can review and restore conversations.", "success");
  });

  elements.undoTrashBtn.addEventListener("click", async () => {
    if (!activeGmailTab) {
      return;
    }
    try {
      const res = await sendToGmailTab(activeGmailTab.id, { type: "UNDO_LAST_ACTION" });
      elements.undoTrashBtn.hidden = true;
      setStatus(res.ok ? "Triggered Gmail Undo for the last move." : res.error, res.ok ? "success" : "error");
    } catch (error) {
      setStatus(error.message, "error");
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!elements.confirmCard.hidden) {
        event.preventDefault();
        elements.cancelConfirm.click();
        return;
      }
      if (!elements.clearHistoryConfirm.hidden) {
        event.preventDefault();
        elements.cancelClearHistory.click();
        return;
      }
      if (!elements.onboardingCard.hidden) {
        event.preventDefault();
        elements.onboardingSkip.click();
        return;
      }
    }
    if (!event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (!elements.onboardingCard.hidden) {
      return;
    }
    const tagName = document.activeElement?.tagName;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(tagName) || document.activeElement?.isContentEditable) {
      return;
    }
    if (event.code === "KeyS") {
      event.preventDefault();
      elements.scanButton.click();
    } else if (event.code === "KeyG") {
      event.preventDefault();
      void openSelectedGmail();
    } else if (event.code === "KeyH") {
      event.preventDefault();
      switchTab("history");
    } else if (event.code === "KeyC") {
      event.preventDefault();
      switchTab("clean");
    } else if (event.code === "KeyR" && !elements.resumeScanButton.hidden && !elements.resumeScanButton.disabled) {
      event.preventDefault();
      elements.resumeScanButton.click();
    }
  });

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

  elements.historySearchInput.addEventListener("input", () => void renderHistory());
  elements.historyStatusFilter.addEventListener("change", () => void renderHistory());
  elements.historyEnabledToggle.addEventListener("change", async () => {
    settings = await saveSettings({ historyEnabled: elements.historyEnabledToggle.checked });
  });
  elements.recordScanHistoryToggle.addEventListener("change", async () => {
    settings = await saveSettings({ recordScanHistory: elements.recordScanHistoryToggle.checked });
  });
  elements.historyRetentionInput.addEventListener("change", async () => {
    const days = clampDays(elements.historyRetentionInput.value);
    elements.historyRetentionInput.value = String(days);
    settings = await saveSettings({ historyRetentionDays: days });
    setStatus(`History retention set to ${days} day(s).`, "success");
  });

  elements.exportHistoryCsv.addEventListener("click", async () => {
    const history = await getHistory();
    const blob = new Blob([formatHistoryCsv(history, settings.exportFields)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "trashdash-history.csv";
    link.click();
    URL.revokeObjectURL(url);
  });

  elements.clearHistory.addEventListener("click", () => {
    elements.clearHistoryConfirm.hidden = false;
    elements.cancelClearHistory.focus();
  });
  elements.cancelClearHistory.addEventListener("click", () => {
    elements.clearHistoryConfirm.hidden = true;
  });
  elements.confirmClearHistory.addEventListener("click", async () => {
    await clearHistory();
    elements.clearHistoryConfirm.hidden = true;
    await renderHistory();
    setStatus("Local activity history cleared.", "success");
  });
}

void init();
