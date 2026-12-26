# TrashDash Architecture

TrashDash is a local-first Manifest V3 Chrome extension operating directly on an open `mail.google.com` tab.

## Modules
- `extension/shared.js`: Pure query builders, validators, normalizers, storage helpers, i18n, and diagnostics.
- `extension/content.js`: Count-only Gmail DOM bridge injected on demand via `activeTab` + `scripting`.
- `extension/popup.html` / `popup.js` / `popup.css`: Popup UI, scan orchestration, confirmations, and local history.
- `extension/sidepanel.html` / `settings.html` / `permissions.html`: Dedicated full-height local views.

## Privacy Guarantees
- Zero OAuth tokens or external servers.
- Zero `fetch()` calls.
- Never reads message subjects, senders, snippets, bodies, or attachments.
