# Release Checklist

1. Bump `version` in `extension/manifest.json`.
2. Update `CHANGELOG.md` with user-facing changes.
3. Run `python3 tests/validate_extension.py`.
4. Run `python3 tests/run_perf.py`.
5. Package the extension via `scripts/package_extension.sh`.
6. Smoke test unpacked install in Chrome and Microsoft Edge against a test Gmail account.
