# Testing Guide

## Validation & Unit Tests
```bash
python3 tests/validate_extension.py
```
Verifies `manifest.json` minimal permissions, DOM IDs, ES module imports/exports, privacy audit (zero network calls, Gmail-only URLs, row text never read), JS syntax, and all unit tests in `tests/test_logic.js`.

## Performance Benchmark
```bash
python3 tests/run_perf.py
```
Runs `tests/perf_test.js` across 200 targets and 5,000 history rows using Node.js or macOS `jsc`.
