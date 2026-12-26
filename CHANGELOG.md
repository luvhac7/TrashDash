# Changelog

## Unreleased
- Scan preview: exact/estimated explanations, query preview, before/after comparison, combined action breakdown, sorting, resume/cancel/retry, per-folder progress, and `50+` count parsing.
- Actions & safety: post-action refresh, partial failure reports, timeout recovery, target deduplication, nested/searchable labels, Purchases & Travel categories, typed confirmation, fresh-scan and post-scan guards, configurable safety limit, Undo shortcut, Restore helper, and account-session isolation.
- Accessibility & layout: screen-reader announcements, high contrast, reduced motion, localization (`en`/`es`/`ar`), RTL support, manual theme selector, compact layout, side-panel/settings/permissions pages, keyboard focus management, and resizable results.
- History & diagnostics: disable toggle, retention pruning, search/filter, CSV export with selectable columns, summary stats, privacy diagnostics drawer, sanitized support report, Edge support docs, layout check, and offline version check.

All notable changes to **TrashDash** are documented here.

## [2.3.0] - 2026-12-26

### Added
- Reusable named cleanup profiles and saved Gmail search favorites.
- Selection among open Gmail accounts, with the account shown in cleanup confirmation.
- New-tab opening and clipboard copying for generated Gmail search queries.
- First-run walkthrough, documented keyboard shortcuts, per-target local schedule reminders, and a clear-all target control.

### Privacy
- Search favorites, profiles, account index, and reminder timestamps stay in local extension storage; reminders run only when the popup is opened.

## [2.2.0] - 2026-12-26

### Added
- Per-target actions for Move to Trash, permanent deletion, archive, mark-as-read, and moving conversations to an existing Gmail label.
- A conversation limit shared across each cleanup run, with visible per-target age overrides and up to 10 saved age presets.
- Optional calendar-invitation exclusion and Primary/Forums scan targets.
- Per-run opt-in for permanent deletion, alongside preview and explicit confirmation.

### Privacy & safety
- Gmail automation selects visible conversation rows only, honors the configured run cap, and does not use Gmail's select-all-matching control.
- Label moves require an exact existing destination in Gmail's Move to menu; unsupported UI states stop without continuing.
- Added local validation tests for action queries and persisted target settings.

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
