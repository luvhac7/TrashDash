// Local unit tests for shared.js (direct Gmail-tab mode).
// Runs via node or macOS jsc through tests/validate_extension.py.

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`ASSERTION FAILED: ${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
  }
}

function assertDeepEqual(actual, expected, message) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) {
    throw new Error(`ASSERTION FAILED: ${message} (expected ${b}, got ${a})`);
  }
}

let mockStorage = {};
globalThis.chrome = {
  storage: {
    local: {
      async get(key) {
        return { [key]: mockStorage[key] };
      },
      async set(obj) {
        Object.assign(mockStorage, obj);
      },
      async remove(key) {
        delete mockStorage[key];
      }
    }
  }
};

function printLog(msg) {
  if (typeof print === "function") {
    print(msg);
  } else {
    console.log(msg);
  }
}

let passed = 0;
async function test(name, fn) {
  mockStorage = {};
  await fn();
  passed += 1;
  printLog(`  PASS: ${name}`);
}

async function runTests() {
  await test("clampDays handles invalid and extreme values", async () => {
    assertEqual(clampDays(30), 30, "valid");
    assertEqual(clampDays("0"), 1, "zero clamped");
    assertEqual(clampDays(-5), 1, "negative clamped");
    assertEqual(clampDays("abc"), 1, "NaN clamped");
    assertEqual(clampDays(99999), 3650, "max clamped");
  });

  await test("profiles and Gmail search favorites are saved locally and normalized", async () => {
    const updated = await saveSettings({
      gmailAccount: "2",
      customSearchQuery: "from:news@example.com older_than:90d",
      profiles: [
        { name: "Work", settings: { folders: ["primary"], daysOld: 90, maxPerRun: 200 } },
        { name: "work", settings: { folders: ["spam"] } }
      ],
      queryFavorites: [
        { name: "Newsletters", query: "from:news@example.com older_than:90d" },
        { name: "newsletters", query: "in:trash" },
        { name: "Bad query", query: "bad\nquery" }
      ]
    });

    assertEqual(updated.gmailAccount, "2", "Gmail account index saved");
    assertEqual(updated.profiles.length, 1, "duplicate profile names filtered");
    assertDeepEqual(updated.profiles[0].settings.folders, ["primary"], "profile settings normalized");
    assertEqual(updated.profiles[0].settings.daysOld, 90, "profile age saved");
    assertEqual(updated.queryFavorites.length, 1, "duplicate and invalid favorites filtered");
    assertEqual(updated.queryFavorites[0].query, "from:news@example.com older_than:90d", "query saved");
    assertEqual(validateCustomSearchQuery("  from:news@example.com   older_than:90d "), "from:news@example.com older_than:90d", "query normalized");
  });

  await test("buildGmailQuery builds expected search queries", async () => {
    assertEqual(buildGmailQuery("spam", 30), "in:spam older_than:30d", "spam 30d");
    assertEqual(buildGmailQuery("trash", 14), "in:trash older_than:14d", "trash 14d");
    assertEqual(
      buildGmailQuery("promotions", 90),
      "category:promotions -in:spam -in:trash older_than:90d",
      "promotions excludes spam/trash"
    );
    let threw = false;
    try {
      buildGmailQuery("nonexistent", 30);
    } catch {
      threw = true;
    }
    assert(threw, "unknown folder throws");
  });

  await test("buildGmailQuery combines guided filters and date bounds", async () => {
    const query = buildGmailQuery("spam", 30, {
      excludeStarred: true,
      excludeImportant: true,
      afterDate: "2024-01-01",
      beforeDate: "2024-02-01",
      sender: "alerts@example.com",
      minSizeMb: "2",
      maxSizeMb: "20",
      hasAttachment: true,
      readState: "unread",
      automatedOnly: true
    });
    assertEqual(
      query,
      "in:spam -is:starred -is:important after:2024/01/01 before:2024/02/01 from:alerts@example.com larger:2M smaller:20M has:attachment is:unread {from:noreply from:no-reply from:donotreply from:do-not-reply from:notification from:notifications from:automated}",
      "guided filters combine and date range replaces older-than"
    );
    assertEqual(
      buildGmailQuery("trash", 14, { sender: "example.com" }),
      "in:trash older_than:14d from:example.com",
      "sender domain filter"
    );
    assertEqual(
      buildGmailQuery("primary", 30, { excludeCalendarInvites: true }),
      "category:primary -in:spam -in:trash older_than:30d -has:calendar",
      "calendar invitations excluded"
    );
  });

  await test("buildCustomLabelQuery safely targets user labels", async () => {
    assertEqual(
      buildCustomLabelQuery("Project Alpha", 30),
      'label:"Project Alpha" -in:spam -in:trash older_than:30d',
      "custom label excludes spam and trash"
    );
    assertEqual(
      buildCustomLabelQuery("Work/Receipts", 90, { hasAttachment: true }),
      'label:"Work/Receipts" -in:spam -in:trash older_than:90d has:attachment',
      "custom label supports nested names and filters"
    );
    let threw = false;
    try {
      validateCustomLabel('Work" OR in:trash');
    } catch {
      threw = true;
    }
    assert(threw, "custom labels reject query-injection quotes");
  });

  await test("buildTargetActionQuery adds safe action-specific Gmail terms", async () => {
    assertEqual(
      buildTargetActionQuery("category:promotions older_than:30d", "archive"),
      "category:promotions older_than:30d in:inbox",
      "archive only searches inbox conversations"
    );
    assertEqual(
      buildTargetActionQuery("in:inbox is:unread", "mark-read"),
      "in:inbox is:unread",
      "mark-read does not duplicate unread filter"
    );
    assertEqual(
      buildTargetActionQuery("label:\"Old\"", "label", "Processed"),
      'label:"Old" -label:"Processed"',
      "move-to-label excludes already-moved conversations"
    );
    let threw = false;
    try {
      buildTargetActionQuery("in:inbox", "label", 'x" OR in:trash');
    } catch {
      threw = true;
    }
    assert(threw, "invalid destination labels are rejected");
  });

  await test("validateSearchFilters rejects invalid ranges and query input", async () => {
    for (const filters of [
      { afterDate: "2024-02-30" },
      { afterDate: "2024-02-01", beforeDate: "2024-02-01" },
      { sender: "person@example.com OR in:trash" },
      { minSizeMb: "20", maxSizeMb: "10" },
      { minSizeMb: "0" }
    ]) {
      let threw = false;
      try {
        validateSearchFilters(filters);
      } catch {
        threw = true;
      }
      assert(threw, `invalid filters are rejected: ${JSON.stringify(filters)}`);
    }
  });

  await test("buildGmailSearchHash encodes query safely", async () => {
    assertEqual(
      buildGmailSearchHash("in:spam older_than:30d"),
      "#search/in%3Aspam%20older_than%3A30d",
      "encoded hash"
    );
  });

  await test("parseGmailAccountLabel and getGmailBaseUrl support multi-account URLs", async () => {
    assertEqual(
      parseGmailAccountLabel("https://mail.google.com/mail/u/0/#inbox"),
      "Gmail tab connected (account #1)",
      "account 0 label"
    );
    assertEqual(
      parseGmailAccountLabel("https://mail.google.com/mail/u/2/#search/in%3Aspam"),
      "Gmail tab connected (account #3)",
      "account 2 label"
    );
    assertEqual(parseGmailAccountLabel("https://example.com"), "", "non-gmail empty");
    assertEqual(getGmailAccountIndex("https://mail.google.com/mail/u/3/#inbox"), "3", "account index");
    assertEqual(parseGmailAccountLabel("https://mail.google.com/mail/#inbox"), "Gmail tab connected", "URL without index");
    assertEqual(
      getGmailBaseUrl("https://mail.google.com/mail/u/1/#trash"),
      "https://mail.google.com/mail/u/1/",
      "account 1 base url"
    );
    assertEqual(
      getGmailBaseUrl("https://example.com"),
      "https://mail.google.com/mail/u/0/",
      "fallback base url"
    );
  });

  await test("parseGmailCountText parses exact, approximate, and many formats", async () => {
    assertDeepEqual(
      parseGmailCountText("1–50 of 243"),
      { count: 243, approximate: false, display: "243" },
      "en-dash range"
    );
    assertDeepEqual(
      parseGmailCountText("1-50 of 1,243"),
      { count: 1243, approximate: false, display: "1,243" },
      "comma-formatted count"
    );
    assertDeepEqual(
      parseGmailCountText("1–50 of about 350"),
      { count: 350, approximate: true, display: "350" },
      "about count"
    );
    assertDeepEqual(
      parseGmailCountText("1–50 of many"),
      { count: 50, approximate: true, display: "50+" },
      "of many"
    );
    assertEqual(parseGmailCountText("No results"), null, "unmatched returns null");
  });

  await test("getSettings and saveSettings merge and sanitize values", async () => {
    const defaults = await getSettings();
    assertDeepEqual(defaults.folders, ["spam", "trash"], "default folders");
    assertEqual(defaults.daysOld, 30, "default age");

    const updated = await saveSettings({
      daysOld: 0,
      folders: ["spam", "invalid", "social"],
      customLabels: ["Client Projects", "client projects", "bad\nlabel"],
      filters: { sender: "example.com", hasAttachment: true, readState: "unread" },
      nonTrashAction: "delete",
      dryRun: true
    });
    assertEqual(updated.daysOld, 1, "clamped daysOld");
    assertEqual(updated.nonTrashAction, "delete", "updated nonTrashAction");
    assertEqual(updated.dryRun, true, "updated dryRun");
    assertDeepEqual(updated.customLabels, ["Client Projects"], "custom labels deduplicated and sanitized");
    assertEqual(updated.filters.sender, "example.com", "sender filter saved");
    assertEqual(updated.filters.hasAttachment, true, "attachment filter saved");
    assertEqual(updated.filters.readState, "unread", "read status saved");

    const reloaded = await getSettings();
    assertDeepEqual(reloaded.folders, ["spam", "social"], "invalid folder filtered out");
    assertDeepEqual(reloaded.customLabels, ["Client Projects"], "custom labels reloaded");
  });

  await test("getSettings and saveSettings normalize per-target controls", async () => {
    const updated = await saveSettings({
      folders: ["spam", "trash", "primary", "forums"],
      customLabels: ["Projects"],
      folderActions: {
        spam: "archive",
        trash: "mark-read",
        primary: "mark-read",
        forums: "label"
      },
      customLabelActions: { Projects: "label" },
      targetAgeDays: { primary: 90, "custom:Projects": 4000, invalid: 45 },
      reminderDays: { primary: 30, spam: 7, trash: 12, invalid: 90 },
      lastCleanedAt: { primary: "2026-01-01T00:00:00.000Z", invalid: "not a date" },
      agePresets: [
        { name: "Quarterly", days: 90 },
        { name: "quarterly", days: 120 },
        { name: "Too many characters in this name", days: 30 },
        { name: "Old mail", days: 4000 }
      ],
      maxPerRun: 20000,
      destinationLabel: "Processed"
    });

    assertEqual(updated.folderActions.spam, "delete", "spam action constrained to supported choices");
    assertEqual(updated.folderActions.trash, "delete", "trash remains permanent-delete only");
    assertEqual(updated.folderActions.primary, "mark-read", "folder action saved");
    assertEqual(updated.folderActions.forums, "label", "move-to-label action saved");
    assertEqual(updated.customLabelActions.Projects, "label", "custom-label action saved");
    assertDeepEqual(
      updated.targetAgeDays,
      { primary: 90, "custom:Projects": 3650 },
      "only supported target ages are retained and clamped"
    );
    assertDeepEqual(updated.reminderDays, { spam: 7, primary: 30 }, "only supported reminder intervals are retained");
    assertDeepEqual(
      updated.lastCleanedAt,
      { primary: "2026-01-01T00:00:00.000Z" },
      "only valid target cleanup timestamps are retained"
    );
    assertDeepEqual(
      updated.agePresets,
      [{ name: "Quarterly", days: 90 }, { name: "Old mail", days: 3650 }],
      "age presets are deduplicated, length-limited, and clamped"
    );
    assertEqual(updated.maxPerRun, 10000, "run limit is capped");
    assertEqual(updated.destinationLabel, "Processed", "destination label saved");
    const clearedAgeOverride = await saveSettings({ targetAgeDays: { primary: 90 } });
    assertDeepEqual(clearedAgeOverride.targetAgeDays, { primary: 90 }, "removed target overrides stay removed");
  });

  await test("appendHistory caps history at MAX_HISTORY_ITEMS", async () => {
    for (let i = 0; i < MAX_HISTORY_ITEMS + 10; i += 1) {
      await appendHistory({ id: String(i) });
    }
    const items = await getHistory();
    assertEqual(items.length, MAX_HISTORY_ITEMS, "capped at 50");
    assertEqual(items[0].id, String(MAX_HISTORY_ITEMS + 9), "most recent first");
    await clearHistory();
    assertEqual((await getHistory()).length, 0, "cleared");
  });

  await test("explainResultPrecision distinguishes exact and estimated counts", async () => {
    assert(explainResultPrecision(true).includes("estimates"), "estimated copy");
    assert(explainResultPrecision(false).includes("Exact count"), "exact copy");
  });

  await test("buildCountComparison formats before and after counts", async () => {
    const cmp = buildCountComparison(
      { id: "spam", label: "Spam", count: 40, display: "40" },
      { remainingCount: 10, remainingDisplay: "10", remainingApproximate: false, processedCount: 30 }
    );
    assertEqual(cmp.beforeDisplay, "40", "before count");
    assertEqual(cmp.afterDisplay, "10", "after count");
    assertEqual(cmp.processedCount, 30, "processed count");
  });

  await test("summarizeScanBreakdown aggregates counts per action", async () => {
    const summary = summarizeScanBreakdown([
      { action: "delete", count: 12, approximate: false },
      { action: "delete", count: 8, approximate: true },
      { action: "trash", count: 5, approximate: false }
    ]);
    assertDeepEqual(
      summary,
      [
        { action: "delete", count: 20, approximate: true },
        { action: "trash", count: 5, approximate: false }
      ],
      "combined action breakdown"
    );
  });

  await test("sortScanItems sorts folders by matching count when enabled", async () => {
    const items = [{ label: "A", count: 5 }, { label: "B", count: 40 }, { label: "C", count: 12 }];
    assertDeepEqual(sortScanItems(items, false).map((i) => i.label), ["A", "B", "C"], "folder order");
    assertDeepEqual(sortScanItems(items, true).map((i) => i.label), ["B", "C", "A"], "count desc order");
  });

  await test("scan progress can be saved, loaded, and cleared locally", async () => {
    await saveScanProgress({ nextIndex: 1, targets: [{ id: "spam" }, { id: "trash" }], items: [] });
    const loaded = await getScanProgress();
    assertEqual(loaded.nextIndex, 1, "nextIndex restored");
    await clearScanProgress();
    assertEqual(await getScanProgress(), null, "cleared");
  });

  await test("parseGmailCountText handles 50+ and over-count formats", async () => {
    assertDeepEqual(
      parseGmailCountText("1–50 of 50+"),
      { count: 50, approximate: true, display: "50+" },
      "50+ range"
    );
    assertDeepEqual(
      parseGmailCountText("1-50 of over 50"),
      { count: 50, approximate: true, display: "50+" },
      "over 50 range"
    );
    assertDeepEqual(
      parseGmailCountText("50+"),
      { count: 50, approximate: true, display: "50+" },
      "bare 50+"
    );
  });

  await test("formatPartialFailureReport summarizes per-folder errors", async () => {
    assertEqual(formatPartialFailureReport([]), "", "empty");
    assert(
      formatPartialFailureReport([{ label: "Spam", processedCount: 5, error: "timeout" }]).includes("Spam: timeout (5 processed)"),
      "formatted failure"
    );
  });

  await test("classifyTabError maps timeout and disconnect errors clearly", async () => {
    assert(classifyTabError(new Error("request timed out")).includes("Keep the Gmail tab open"), "timeout message");
    assert(classifyTabError(new Error("Receiving end does not exist")).includes("Refresh Gmail"), "disconnect message");
  });

  await test("deduplicateTargetQueries excludes earlier category and label matches", async () => {
    const out = deduplicateTargetQueries([
      { id: "promotions", query: "category:promotions older_than:30d" },
      { id: "custom:Deals", query: 'label:"Deals" older_than:30d' },
      { id: "custom:Old", query: 'label:"Old" older_than:30d' }
    ]);
    assertEqual(out[0].query, "category:promotions older_than:30d", "first unchanged");
    assert(out[1].query.includes("-category:promotions"), "excludes earlier category");
    assert(out[2].query.includes('-label:"Deals"'), "excludes earlier label");
  });

  await test("parseNestedLabel handles top-level and hierarchical labels", async () => {
    assertDeepEqual(
      parseNestedLabel("Work/2026/Receipts"),
      { full: "Work/2026/Receipts", parent: "Work/2026", leaf: "Receipts", depth: 2 },
      "nested label"
    );
    assertDeepEqual(
      parseNestedLabel("News"),
      { full: "News", parent: "", leaf: "News", depth: 0 },
      "flat label"
    );
  });

  await test("filterLabelsByQuery matches nested and flat labels case-insensitively", async () => {
    const labels = ["Work/Receipts", "Personal", "Finance/Tax"];
    assertDeepEqual(filterLabelsByQuery(labels, "work"), ["Work/Receipts"], "matches parent");
    assertDeepEqual(filterLabelsByQuery(labels, "TAX"), ["Finance/Tax"], "matches leaf");
    assertEqual(filterLabelsByQuery(labels, "").length, 3, "empty returns all");
  });

  await test("buildGmailQuery supports newer Gmail category labels", async () => {
    assertEqual(
      buildGmailQuery("purchases", 60),
      "category:purchases -in:spam -in:trash older_than:60d",
      "purchases category"
    );
    assertEqual(
      buildGmailQuery("travel", 90),
      "category:travel -in:spam -in:trash older_than:90d",
      "travel category"
    );
  });

  await test("isTransientUiFailure detects retryable Gmail UI errors", async () => {
    assert(isTransientUiFailure("Gmail did not confirm the action."), "unconfirmed");
    assert(isTransientUiFailure("Gmail's Move to menu did not open."), "menu");
    assert(!isTransientUiFailure("Invalid label name"), "non-transient");
  });

  await test("requiresTypedConfirmation triggers at threshold", async () => {
    assert(!requiresTypedConfirmation(99), "below threshold");
    assert(requiresTypedConfirmation(100), "at threshold");
    assert(requiresTypedConfirmation(500), "above threshold");
  });

  await test("isScanFresh rejects stale or invalid timestamps", async () => {
    const now = Date.parse("2026-12-26T10:00:00.000Z");
    assert(isScanFresh("2026-12-26T09:56:00.000Z", now), "4 min old is fresh");
    assert(!isScanFresh("2026-12-26T09:50:00.000Z", now), "10 min old is stale");
    assert(!isScanFresh("", now), "empty is stale");
  });

  await test("applyPostScanGuard adds a before date guard when missing", async () => {
    assertEqual(
      applyPostScanGuard("in:spam older_than:30d", "2026-12-26T12:00:00.000Z"),
      "in:spam older_than:30d before:2026/12/27",
      "adds next-day before guard"
    );
    assertEqual(
      applyPostScanGuard("in:spam before:2026/01/01", "2026-12-26T12:00:00.000Z"),
      "in:spam before:2026/01/01",
      "preserves explicit before date"
    );
  });

  await test("clampSafetyLimit constrains threshold bounds", async () => {
    assertEqual(clampSafetyLimit(250), 250, "valid");
    assertEqual(clampSafetyLimit(5), 1000, "too small defaults");
    assertEqual(clampSafetyLimit(50000), 10000, "capped at 10000");
  });

  await test("buildRestoreFromTrashQuery targets Trash safely", async () => {
    assertEqual(buildRestoreFromTrashQuery(14), "in:trash older_than:14d", "trash restore query");
    assertEqual(buildRestoreFromTrashQuery(0), "in:trash older_than:1d", "clamps days");
  });

  await test("formatDryRunSummary lists actions without side effects", async () => {
    assert(formatDryRunSummary([]).includes("0 matching"), "empty");
    const msg = formatDryRunSummary([
      { action: "trash", count: 12 },
      { action: "delete", count: 3 }
    ]);
    assert(msg.includes("12 trash") && msg.includes("3 delete") && msg.includes("no changes"), "populated");
  });

  await test("buildCompletionReport formats final cleanup summary", async () => {
    const report = buildCompletionReport({
      actionTotals: { trash: 10, archive: 4 },
      completedTargets: ["Promotions", "Social"],
      partialFailures: [],
      limitReached: true
    });
    assertEqual(report.totalProcessed, 14, "total");
    assert(report.headline.includes("14") && report.headline.includes("run limit reached"), "headline");
  });

  await test("translateUi returns localized strings with English fallback", async () => {
    assertEqual(translateUi("historyTab", "es"), "Historial", "spanish");
    assertEqual(translateUi("cleanTab", "xx"), "Clean", "fallback to en");
  });

  await test("getLocaleDirection identifies RTL locales", async () => {
    assertEqual(getLocaleDirection("ar"), "rtl", "Arabic is RTL");
    assertEqual(getLocaleDirection("he-IL"), "rtl", "Hebrew is RTL");
    assertEqual(getLocaleDirection("en"), "ltr", "English is LTR");
  });

  await test("formatBadgeCount caps large counts for toolbar badge", async () => {
    assertEqual(formatBadgeCount(0), "", "zero clears badge");
    assertEqual(formatBadgeCount(42), "42", "small count");
    assertEqual(formatBadgeCount(2500), "999+", "capped count");
  });

  await test("serializeSettingsExport wraps settings with schema metadata", async () => {
    const parsed = JSON.parse(serializeSettingsExport({ daysOld: 45 }));
    assertEqual(parsed.schemaVersion, 1, "version included");
    assertEqual(parsed.settings.daysOld, 45, "settings preserved");
  });

  await test("parseImportedSettings validates JSON and unwraps exports", async () => {
    const unwrapped = parseImportedSettings(JSON.stringify({ schemaVersion: 1, settings: { daysOld: 90 } }));
    assertEqual(unwrapped.daysOld, 90, "unwraps settings envelope");
    let threw = false;
    try { parseImportedSettings("{bad"); } catch { threw = true; }
    assert(threw, "invalid JSON throws");
  });

  await test("getProfilesForAccount filters profiles bound to another Gmail account", async () => {
    const profiles = [
      { name: "Shared", settings: { gmailAccount: "auto" } },
      { name: "Work", settings: { gmailAccount: "1" } },
      { name: "Personal", settings: { gmailAccount: "0" } }
    ];
    assertDeepEqual(getProfilesForAccount(profiles, "1").map((p) => p.name), ["Shared", "Work"], "account 1");
    assertEqual(getProfilesForAccount(profiles, "auto").length, 3, "auto returns all");
  });

  await test("appendHistory skips recording when historyEnabled is false", async () => {
    await saveSettings({ historyEnabled: false });
    await appendHistory({ id: "skip-me" });
    assertEqual((await getHistory()).length, 0, "history disabled");
  });

  await test("pruneHistoryByRetention drops entries older than retention window", async () => {
    const now = Date.parse("2026-12-26T00:00:00.000Z");
    const out = pruneHistoryByRetention([
      { id: "new", timestamp: "2026-12-20T00:00:00.000Z" },
      { id: "old", timestamp: "2025-01-01T00:00:00.000Z" }
    ], 30, now);
    assertDeepEqual(out.map((e) => e.id), ["new"], "drops old entry");
  });

  await test("filterHistoryEntries filters by status and search text", async () => {
    const entries = [
      { id: "1", mode: "direct", status: "success", folders: ["Spam"] },
      { id: "2", mode: "dry-run", status: "success", folders: ["Promotions"] },
      { id: "3", mode: "direct", status: "error", folders: ["Trash"], error: "timeout" }
    ];
    assertDeepEqual(filterHistoryEntries(entries, { status: "dry-run" }).map((e) => e.id), ["2"], "dry-run only");
    assertDeepEqual(filterHistoryEntries(entries, { query: "timeout" }).map((e) => e.id), ["3"], "error text match");
  });

  await test("formatHistoryCsv escapes commas and quotes safely", async () => {
    const csv = formatHistoryCsv([
      { timestamp: "2026-12-26T00:00:00Z", mode: "direct", status: "error", totalCount: 2, folders: ["Spam", "Trash"], error: 'bad, "quoted"' }
    ]);
    assert(csv.includes('timestamp,mode,status,totalCount,folders,error'), "header row");
    assert(csv.includes('bad, ""quoted""'), "escaped quotes and commas");
  });

  await test("normalizeExportFields keeps only allowed unique fields", async () => {
    assertDeepEqual(
      normalizeExportFields(["timestamp", "bogus", "timestamp", "error"]),
      ["timestamp", "error"],
      "sanitized unique fields"
    );
    assert(normalizeExportFields([]).includes("timestamp"), "falls back when empty");
  });

  await test("getHistoryEntryLabel distinguishes dry-run, scan-only, and live entries", async () => {
    assertEqual(getHistoryEntryLabel({ mode: "dry-run", status: "success" }), "Dry-run (no changes)", "dry run");
    assertEqual(getHistoryEntryLabel({ mode: "scan", status: "success" }), "Scan only", "scan only");
    assertEqual(getHistoryEntryLabel({ mode: "direct", status: "error" }), "Stopped", "error");
    assertEqual(getHistoryEntryLabel({ mode: "direct", status: "success" }), "Cleaned", "cleaned");
  });

  await test("migrateSettings upgrades v1 settings to schema v2", async () => {
    const migrated = migrateSettings({ daysOld: 60 });
    assertEqual(migrated.schemaVersion, SETTINGS_SCHEMA_VERSION, "schema upgraded");
    assertEqual(migrated.deduplicateTargets, true, "default deduplicate set");
    assertEqual(migrated.historyEnabled, true, "default historyEnabled set");
  });

  await test("buildPrivacyDiagnostics reports zero external calls and local storage", async () => {
    const diag = buildPrivacyDiagnostics({ settingsCount: 10, historyCount: 3, hasPendingScan: false });
    assertEqual(diag.oauthConfigured, false, "no oauth");
    assertEqual(diag.externalNetworkCalls, 0, "no network");
    assertEqual(diag.readsMessageBodies, false, "no bodies");
    assertEqual(diag.storageScope, "chrome.storage.local", "local storage");
  });

  await test("buildSanitizedSupportReport excludes emails, labels, and queries", async () => {
    const report = buildSanitizedSupportReport(
      { folders: ["spam"], customLabels: ["SecretClient"], customSearchQuery: "from:boss@example.com", locale: "en", theme: "dark" },
      [{ error: "private" }],
      "2.3.0"
    );
    const json = JSON.stringify(report);
    assert(!json.includes("SecretClient"), "label stripped");
    assert(!json.includes("boss@example.com"), "email stripped");
    assertEqual(report.customLabelCount, 1, "counts preserved");
    assertEqual(report.historyCount, 1, "history count preserved");
  });

  await test("isAccountSessionMismatch blocks actions when Gmail account switches", async () => {
    assert(
      isAccountSessionMismatch("Gmail tab connected (account #1)", "https://mail.google.com/mail/u/2/#inbox"),
      "mismatch detected"
    );
    assert(
      !isAccountSessionMismatch("Gmail tab connected (account #2)", "https://mail.google.com/mail/u/1/#inbox"),
      "matching account passes"
    );
  });

  await test("isSupportedChromiumBrowser recognizes Chrome and Edge", async () => {
    assert(isSupportedChromiumBrowser("Mozilla/5.0 Chrome/130.0.0.0 Edg/130.0.0.0"), "Edge supported");
    assert(isSupportedChromiumBrowser("Mozilla/5.0 Chrome/130.0.0.0 Safari/537.36"), "Chrome supported");
    assert(!isSupportedChromiumBrowser("Mozilla/5.0 Firefox/130.0"), "Firefox flagged");
  });

  await test("checkBrowserCompatibility reports missing extension APIs", async () => {
    assertDeepEqual(checkBrowserCompatibility({ hasTabs: true, hasScripting: true, hasStorage: true }), { compatible: true, missing: [] }, "all present");
    assertDeepEqual(checkBrowserCompatibility({ hasTabs: true, hasScripting: false, hasStorage: true }), { compatible: false, missing: ["scripting"] }, "missing scripting");
  });

  await test("compareVersions and evaluateManualUpdateCheck compare semver offline", async () => {
    assertEqual(compareVersions("2.3.0", "2.4.0"), -1, "older detected");
    assertEqual(compareVersions("2.3.0", "2.3.0"), 0, "equal");
    assertEqual(compareVersions("3.0.0", "2.9.9"), 1, "newer");
    assertEqual(evaluateManualUpdateCheck("2.3.0", "2.4.0").updateAvailable, true, "update available");
  });

  await test("escapeGmailQueryLiteral escapes quotes, backslashes, and control chars", async () => {
    assertEqual(escapeGmailQueryLiteral('Work "Q1"\\A\nB'), 'Work \\"Q1\\"\\\\A B', "escaped safely");
  });

  await test("estimateBatchPasses computes Gmail page batches accurately", async () => {
    assertEqual(estimateBatchPasses(0), 0, "zero items");
    assertEqual(estimateBatchPasses(50), 1, "exact page");
    assertEqual(estimateBatchPasses(51), 2, "rounds up");
    assertEqual(estimateBatchPasses(250, 25), 10, "custom page size");
  });

  await test("countActiveFilters counts enabled guided Gmail filters", async () => {
    assertEqual(countActiveFilters({}), 0, "none active");
    assertEqual(countActiveFilters({ excludeStarred: true, sender: "a@b.com", readState: "unread" }), 3, "three active");
  });

  await test("validateSearchFilters accepts valid leap day and rejects non-leap day", async () => {
    const ok = validateSearchFilters({ afterDate: "2024-02-29", beforeDate: "2024-03-01" });
    assertEqual(ok.afterDate, "2024-02-29", "leap day valid");
    let threw = false;
    try {
      validateSearchFilters({ afterDate: "2025-02-29" });
    } catch {
      threw = true;
    }
    assert(threw, "2025-02-29 rejected");
  });

  await test("formatSizeRangeSummary formats size bounds clearly", async () => {
    assertEqual(formatSizeRangeSummary("", ""), "", "empty");
    assertEqual(formatSizeRangeSummary("5", ""), "> 5 MB", "min only");
    assertEqual(formatSizeRangeSummary("", "20"), "< 20 MB", "max only");
    assertEqual(formatSizeRangeSummary("5", "20"), "5–20 MB", "range");
  });

  await test("countSelectedTargets sums built-in folders and custom labels", async () => {
    assertEqual(countSelectedTargets({ folders: ["spam", "trash"], customLabels: ["Work"] }), 3, "sum");
    assertEqual(countSelectedTargets({}), 0, "empty");
  });

  await test("isPermanentAction flags only permanent deletion", async () => {
    assert(isPermanentAction("delete"), "delete is permanent");
    assert(!isPermanentAction("trash"), "trash is recoverable");
    assert(!isPermanentAction("archive"), "archive is safe");
  });

  await test("formatReminderSummary reports remaining days or due status", async () => {
    const now = Date.parse("2026-12-26T00:00:00.000Z");
    assertEqual(formatReminderSummary(0, "", now), "", "disabled");
    assertEqual(formatReminderSummary(30, "", now), "Every 30d · due now", "never cleaned");
    assertEqual(formatReminderSummary(30, "2026-12-20T00:00:00.000Z", now), "Every 30d · 24d left", "days remaining");
  });

  await test("validateMaxItems enforces integer range bounds", async () => {
    assertEqual(validateMaxItems(250), 250, "valid");
    let threw = false;
    try { validateMaxItems(0); } catch { threw = true; }
    assert(threw, "zero rejected");
    threw = false;
    try { validateMaxItems(2.5); } catch { threw = true; }
    assert(threw, "float rejected");
  });

  await test("isGmailSearchHash validates Gmail search hash fragments", async () => {
    assert(isGmailSearchHash("#search/in%3Aspam"), "encoded search");
    assert(!isGmailSearchHash("#inbox"), "inbox is not search");
    assert(!isGmailSearchHash("#search/"), "empty query rejected");
  });

  await test("normalizeToastText collapses whitespace and trims", async () => {
    assertEqual(normalizeToastText("  Conversation\n  moved\t to Trash  "), "Conversation moved to Trash", "normalized");
    assertEqual(normalizeToastText(null), "", "null safe");
  });

  await test("buildActionAuditSummary produces deterministic summary", async () => {
    assertEqual(buildActionAuditSummary({ trash: 8, archive: 2, delete: 0 }), "archive:2 | trash:8", "sorted non-zero");
    assertEqual(buildActionAuditSummary({}), "none", "empty");
  });

  await test("getHistoryStats summarizes run counts accurately", async () => {
    const stats = getHistoryStats([
      { mode: "direct", status: "success", totalCount: 15 },
      { mode: "dry-run", status: "success", totalCount: 99 },
      { mode: "scan", status: "success", totalCount: 5 },
      { mode: "direct", status: "error", totalCount: 2 }
    ]);
    assertDeepEqual(stats, { totalRuns: 4, dryRuns: 1, scanOnly: 1, errors: 1, totalConversations: 15 }, "accurate totals");
  });

  await test("deduplicateHistoryEntries removes duplicate IDs while preserving order", async () => {
    const out = deduplicateHistoryEntries([{ id: "a" }, { id: "b" }, { id: "a" }, { timestamp: "no-id" }]);
    assertEqual(out.length, 3, "deduped");
    assertEqual(out[0].id, "a", "order kept");
  });

  await test("formatDurationMs formats milliseconds and seconds cleanly", async () => {
    assertEqual(formatDurationMs(420), "420 ms", "sub-second");
    assertEqual(formatDurationMs(2350), "2.4s", "seconds");
    assertEqual(formatDurationMs(-5), "0 ms", "negative clamped");
  });

  await test("supportsClipboardApi detects clipboard writeText availability", async () => {
    assert(supportsClipboardApi({ clipboard: { writeText() {} } }), "supported");
    assert(!supportsClipboardApi({}), "missing clipboard");
    assert(!supportsClipboardApi(null), "null safe");
  });

  await test("parseVersionTag parses semver tags and rejects invalid strings", async () => {
    assertDeepEqual(parseVersionTag("v2.3.1-beta.1"), { major: 2, minor: 3, patch: 1, prerelease: "beta.1" }, "prerelease");
    assertEqual(parseVersionTag("not-a-version"), null, "invalid returns null");
  });

  await test("computeElapsedMs computes valid scan durations and rejects invalid ranges", async () => {
    assertEqual(computeElapsedMs("2026-12-27T00:00:00.000Z", "2026-12-27T00:00:02.400Z"), 2400, "elapsed ms");
    assertEqual(computeElapsedMs("2026-12-27T00:00:05.000Z", "2026-12-27T00:00:02.000Z"), null, "reversed returns null");
    assertEqual(computeElapsedMs("", "2026-12-27T00:00:02.000Z"), null, "missing start returns null");
  });

  printLog(`All ${passed} unit tests passed.`);
}

runTests().catch((err) => {
  printLog(`TEST FAILED: ${err.message}`);
  if (typeof process !== "undefined" && process.exit) {
    process.exit(1);
  }
  throw err;
});
