# TrashDash

![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
![Version](https://img.shields.io/badge/version-2.3.0-1a73e8)
![Privacy](https://img.shields.io/badge/privacy-zero%20content%20reads-137333)
![License](https://img.shields.io/badge/license-MIT-informational)

A clean, privacy-first **Chrome Extension (Manifest V3)** to preview, simulate, and bulk-clean old Gmail conversations directly inside your open Gmail tab — **with zero Google Cloud Console setup, zero OAuth Client IDs, and zero backend servers required.**

> **License:** [MIT](LICENSE)

---

## Preview

<p align="center">
  <img src="docs/preview-clean.jpg" alt="TrashDash Chrome Extension Preview" width="380">
</p>

---

## Features

- **Zero setup:** Load unpacked in Chrome, open Gmail, and start scanning immediately.
- **Preview before actions:** Scans `Spam`, `Trash`, and optional `Primary`, `Social`, `Promotions`, `Updates`, and `Forums` categories, showing exact or estimated conversation counts before changes.
- **Per-target cleanup:** Choose whether each folder/category/custom label is deleted, moved to Trash, archived, marked as read, or moved to an existing Gmail label.
- **Flexible age filters:** Set age thresholds independently per target and save up to 10 named presets; custom thresholds range from `1` to `3650` days.
- **Run safety cap:** Limit each cleanup to `1`–`10,000` conversations across all selected targets.
- **Advanced Gmail search:** Add custom labels and narrow searches by date, sender/domain, size, attachment, read status, starred/important status, or common automated-sender patterns.
- **Calendar protection:** Optionally exclude calendar invitations from search results.
- **Guided filters:** Validated criteria are saved locally and used to build Gmail searches for the preview.
- **Permanent deletion opt-in:** Permanent deletion requires an explicit per-run checkbox in addition to the review and confirmation flow.
- **Explicit confirmation:** The confirmation card summarizes selected actions and run limit before Trash, archive, read, label, or delete operations.
- **Saved profiles and search favorites:** Save reusable cleanup settings and named Gmail query shortcuts locally.
- **Account selection:** Choose among open Gmail accounts; the confirmation identifies the selected account.
- **Shortcuts and onboarding:** A first-run walkthrough documents `Alt+S` scan, `Alt+G` open Gmail, `Alt+H` history, and `Escape` cancel.
- **Local schedule reminders:** Set weekly, monthly, or quarterly reminders per target; reminders appear when the extension is next opened.
- **Open, copy, and clear controls:** Open scan searches in new Gmail tabs, copy generated queries, or clear all selected targets.
- **Dry-run simulation:** Test scans and log simulated runs without touching a single email.
- **One-click Gmail shortcuts:** Jump straight to any folder's `older_than` search in Gmail with **Open**.
- **Local activity history:** Stores the last 50 cleanup runs in `chrome.storage.local` with one-click JSON export.
- **Dark & light mode:** Adapts automatically to your system theme.
- **Strict privacy:** Never reads message content or sender data from messages. User-entered search filters are stored locally and applied through Gmail's normal search interface.

---

## Architecture

### 1. Current Production Mode (`v2.3.0` — 100% Local, Zero Backend)

```mermaid
flowchart LR
  U["User"] --> P["Popup UI (popup.html / popup.js)"]
  P --> S["chrome.storage.local (Prefs & History)"]
  P --> C["On-Demand Content Script (content.js)"]
  C --> G["Open Gmail Tab (mail.google.com)"]
  G --> T["Counts & Toolbar Actions Only (No Message Bodies)"]
```

- Runs entirely inside your browser using `activeTab`, `scripting`, `storage`, and `https://mail.google.com/*`.
- No extension-initiated API calls, API keys, or always-on background service worker; searches run through the Gmail tab the user opened.

### 2. Scalable AWS Cloud Reference Architecture (Multi-User Roadmap)

When scaling **TrashDash** into a public multi-user SaaS product (supporting scheduled cloud cleanups, cross-device sync, billing, and Gmail API batch processing), the target architecture follows this AWS Cloud design:

![AWS Cloud — TrashDash Scalable Architecture](docs/aws-architecture.png)

| Step | Flow | Purpose |
| :---: | --- | --- |
| **1** | **Extension → CloudFront → S3** | Serves static web assets, documentation, and downloadable export bundles globally. |
| **2** | **Extension → Authentication (Cognito / Google OAuth 2.0)** | Authenticates users and completes OAuth 2.0 / OIDC sign-in with minimal user friction. |
| **3** | **Extension → AWS AppSync (API)** | Authenticated GraphQL/API requests for rules, cleanup previews, schedules, and history. |
| **4** | **AppSync → AWS Lambda (Cleanup Orchestrator)** | Validates requests, enforces quotas/safety checks, and initiates cleanup jobs. |
| **5** | **Orchestrator → AWS Step Functions Workflow** | Coordinates scheduled rules (**EventBridge**) and chunked **Batch Processor Lambda** jobs reliably. |
| **6** | **KMS / Secrets Manager & S3 → Workflow** | Supplies encrypted OAuth tokens and export archive storage securely inside AWS. |
| **7** | **Workflow → Gmail API** | Executes paginated `messages.list` and chunked `batchDelete` / `batchModify` (1,000 IDs/batch). |
| **8** | **AppSync → Amazon DynamoDB** | Persists user preferences, cleanup schedules, and immutable audit logs. |

> **Note:** The AWS diagram above is the **scalable cloud reference architecture** for future multi-user releases. The `v2.3.0` extension in `extension/` runs 100% locally with **no AWS resources deployed or required**.

---

## Install Locally in Chrome

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the [`extension/`](extension/) directory.
5. Open [Gmail](https://mail.google.com/) in a Chrome tab (signed in, English UI recommended).
6. Click the **TrashDash** toolbar icon → scan → review counts and per-target actions → confirm. Permanent deletion also requires the per-run opt-in.

---

## Repository Structure

```text
TrashDash/
├── .github/
│   └── workflows/
│       └── validate.yml        # GitHub Actions CI validation
├── docs/
│   ├── aws-architecture.png    # Scalable AWS Cloud reference diagram
│   └── preview-clean.jpg       # Live Chrome extension popup preview
├── extension/                  # Unpacked Chrome extension (Manifest V3)
│   ├── icons/                  # 16, 32, 48, 128px PNG icons
│   ├── manifest.json
│   ├── popup.html
│   ├── popup.css
│   ├── popup.js
│   ├── content.js
│   ├── shared.js
│   └── README.md
├── scripts/
│   └── package_extension.sh    # Builds a versioned release zip
├── tests/
│   ├── validate_extension.py   # Manifest, DOM, privacy, syntax & test runner
│   └── test_logic.js           # Unit tests for extension/shared.js
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE                     # MIT License
├── PRIVACY.md                  # Chrome Web Store–ready privacy policy
├── SECURITY.md
└── README.md
```

---

## Permissions & Privacy

| Permission / Host | Why it is required |
| --- | --- |
| `activeTab` | Connect to your active Gmail tab when the popup is opened. |
| `scripting` | Inject `content.js` on demand (no persistent background script). |
| `storage` | Persist folder/age settings and local cleanup history. |
| `clipboardWrite` | Copy a generated Gmail search query after the user selects **Copy**. |
| `https://mail.google.com/*` | Locate and operate inside your open Gmail tab only. |

Read the full policy in [PRIVACY.md](PRIVACY.md).

---

## Validation, Testing & Packaging

Run all local checks and unit tests (zero external dependencies; uses `node` if installed or macOS `jsc`):

```bash
python3 tests/validate_extension.py
```

Build a release zip for Chrome Web Store or GitHub Releases:

```bash
./scripts/package_extension.sh
```

Output: `dist/trashdash-v2.3.0.zip`

---

## Commit & Push to GitHub

```bash
git init
git branch -M main
git add .
git commit -m "Release TrashDash v2.3.0"
git remote add origin https://github.com/luvhac7/TrashDash.git
git push -u origin main
```

---

## Roadmap

- [x] Direct Gmail-tab cleanup with zero OAuth setup (`v2.0.0`)
- [x] Dry-run simulation, local activity history & JSON export
- [x] Automated validation suite & GitHub Actions CI
- [ ] Optional Chrome Web Store publishing with Gmail API + OAuth verification
- [ ] Optional AWS Cloud backend (Step Functions + EventBridge + DynamoDB) for scheduled multi-account cleanup

---

## License

Released under the [MIT License](LICENSE).  
Copyright © 2026 **TrashDash**.

## Additional Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Keyboard Shortcuts](docs/SHORTCUTS.md)
- [Microsoft Edge Support](docs/EDGE_SUPPORT.md)
- [Testing Guide](docs/TESTING.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Release Checklist](docs/RELEASE_CHECKLIST.md)
