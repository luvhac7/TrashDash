# Changelog

All notable changes to **TrashDash** are documented here.

## [2.1.0] - 2026-12-26

### Added
- Custom Gmail labels as scan targets and a guided search-filter interface.
- Filters for starred/important exclusions, date bounds, sender/domain, message size, attachment presence, read status, and common automated sender terms.
- Local persistence and validation for filter settings, plus date-range summaries in scan results and history.

### Privacy
- Search terms remain local to extension settings and are applied through Gmail's existing search interface; no message content is read.

## [2.0.0] - 2026-12-26

### Added
- **Direct Gmail-tab mode** — zero Google Cloud Console, zero OAuth Client ID, and zero login setup required.
- On-demand `content.js` injection with `activeTab` and `scripting` permissions (no always-on background service worker).
- Support for **Spam**, **Trash**, **Promotions**, **Social**, and **Updates** folders with configurable age filter (`7`–`365` days or custom `1`–`3650`).
- Per-folder preview counts with one-click **Open** shortcuts into Gmail search.
- Gmail confirmation toast detection (`.bAq` / `role="alert"`) for `"1–50 of many"` (`50+`) bulk cleanups.
- In-UI confirmation dialog clearly distinguishing permanent deletion from safe Move-to-Trash actions.
- Dry-run simulation mode, local activity history (capped at 50 entries), and JSON export.
- Local validation & unit test suite (`tests/validate_extension.py`, `tests/test_logic.js`) and GitHub Actions CI.
- Packaging script (`scripts/package_extension.sh`) for Chrome Web Store & GitHub Releases.
- Root documentation (`README.md`, `LICENSE`, `PRIVACY.md`, `SECURITY.md`, `CONTRIBUTING.md`) with AWS scalable reference architecture.

### Security & Privacy
- Removed all external API/OAuth host permissions (`gmail.googleapis.com`, `oauth2.googleapis.com`).
- Enforced strict privacy audit verifying zero `fetch()` calls and zero message row text access.
