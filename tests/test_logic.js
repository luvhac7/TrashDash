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
      nonTrashAction: "delete",
      dryRun: true
    });
    assertEqual(updated.daysOld, 1, "clamped daysOld");
    assertEqual(updated.nonTrashAction, "delete", "updated nonTrashAction");
    assertEqual(updated.dryRun, true, "updated dryRun");

    const reloaded = await getSettings();
    assertDeepEqual(reloaded.folders, ["spam", "social"], "invalid folder filtered out");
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

  printLog(`All ${passed} unit tests passed.`);
}

runTests().catch((err) => {
  printLog(`TEST FAILED: ${err.message}`);
  if (typeof process !== "undefined" && process.exit) {
    process.exit(1);
  }
  throw err;
});
