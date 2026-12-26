// Lightweight local performance check for large-mailbox helpers.
// Run by concatenating extension/shared.js (sans exports) with this script.
const t0 = Date.now();
const targets = Array.from({ length: 200 }, (_, i) => ({
  id: `custom:Label${i}`,
  query: `label:"Label${i}" older_than:30d`,
  count: (i * 37) % 5000
}));
const deduped = deduplicateTargetQueries(targets);
const sorted = sortScanItems(deduped, true);
const history = Array.from({ length: 5000 }, (_, i) => ({
  timestamp: new Date(Date.now() - i * 60000).toISOString(),
  mode: i % 3 === 0 ? "dry-run" : "direct",
  status: i % 7 === 0 ? "error" : "success",
  folders: ["Spam", "Promotions"]
}));
const filtered = filterHistoryEntries(history, { status: 'dry-run' });
const elapsed = Date.now() - t0;
if (sorted.length !== 200 || filtered.length === 0) throw new Error('Perf sanity check failed');
console.log(`Perf check OK: ${elapsed}ms for 200 targets and 5000 history rows`);
