# TrashDash — Chrome Extension (Direct Gmail Mode)

A simple, privacy-first Manifest V3 Chrome extension that previews and cleans up old Gmail messages directly inside your open Gmail tab — **no Google Cloud Console, no OAuth Client ID, no login screen, and no backend required.**

## How to install & use

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this `extension/` folder.
4. Open [Gmail](https://mail.google.com/) in a Chrome tab (already signed in).
5. Click the **TrashDash** toolbar icon.
6. Choose folders or Gmail categories and set a global age threshold, or add a per-target age override.
7. Choose an action per target: delete permanently, move to Trash, archive, mark as read, or move to an existing Gmail label.
8. Optionally save cleanup profiles and age presets, set per-target reminders and the per-run limit, add custom Gmail labels, or refine the search.
9. Click **Scan open Gmail tab** to preview matching conversation counts and actions.
10. Review the confirmation. Permanent deletion requires checking **Allow permanent deletion for this run** before confirming.

## Features

- **Zero setup:** Load unpacked and use immediately — no API keys, OAuth tokens, or Cloud Console setup.
- **Preview before actions:** Navigates to Gmail's search view for each selected target and reads only result counts before any action.
- **Custom labels and guided filters:** Search custom labels, date bounds, sender addresses/domains, message size, attachment presence, read status, starred/important exclusions, and likely automated senders using Gmail search operators.
- **Per-target actions:** Move to Trash, permanently delete, archive, mark as read, or move matching conversations to an existing Gmail label.
- **Per-target age limits and presets:** Override the global age per folder/custom label, save up to 10 named presets, and cap each run at 1–10,000 conversations.
- **Calendar protection:** Optionally exclude calendar invitations.
- **Saved settings and searches:** Reuse named cleanup profiles and locally saved Gmail search favorites.
- **Account selection:** Choose among open Gmail accounts; the confirmation identifies the account used.
- **Reminders:** Set weekly, monthly, or quarterly per-target reminders. TrashDash checks them locally when opened; it does not run in the background.
- **Convenience controls:** Open scan searches in a new tab, copy generated queries, clear all targets, and use the first-run walkthrough.
- **Keyboard shortcuts:** `Alt+S` scans, `Alt+G` opens Gmail, `Alt+H` opens history, and `Escape` cancels confirmation.
- **Validated query inputs:** Filter values are validated before scanning; date bounds replace the age threshold, and custom-label searches exclude Spam and Trash.
- **One-click "Open" shortcut:** Jump directly to any folder's search results in Gmail to review or clean manually.
- **Gmail categories:** Target `Primary`, `Social`, `Promotions`, `Updates`, and `Forums`.
- **Explicit confirmation:** Shows a preview and confirmation before actions; permanent deletion additionally requires a per-run opt-in.
- **Dry-run mode & local history:** Simulate runs without deleting and view/export your last 50 runs locally.
- **Privacy by design:** Never reads message contents or sender data from messages. User-entered filter preferences are stored locally and used in Gmail's normal search interface.

## Permissions (minimum required)

| Permission / Host | Why it is needed |
| --- | --- |
| `activeTab` | Interact with the active Gmail tab when triggered. |
| `scripting` | Inject `content.js` on demand into the open Gmail tab (no always-on background script). |
| `storage` | Save folder/age preferences and local cleanup history. |
| `clipboardWrite` | Copy a generated Gmail search query when you select **Copy**. |
| `https://mail.google.com/*` | Find and operate inside your open Gmail tab only. |

TrashDash does not call an external API or backend. Gmail search queries are processed by Gmail in the tab the user already opened.

## Limitations to know

- **Requires an open Gmail tab** (no silent background scheduling).
- **Label moves require an existing Gmail label** and the matching label must appear in Gmail's Move to menu. TrashDash stops without moving conversations if it cannot identify the exact destination.
- **English Gmail UI recommended** for automatic button matching (`Delete forever` / `Delete`). If Gmail uses another language or changes its layout, the extension safely stops without clicking anything blindly — use the **Open** button beside any folder to finish manually.
- **Best for personal/direct use:** If you later want to publish a large-scale public SaaS product, direct tab automation can be affected by Gmail UI changes; a Gmail API + OAuth architecture is more durable for large multi-user scale.

## Local validation & tests

From the project root directory:

```bash
python3 tests/validate_extension.py
```

This checks `manifest.json`, minimal permissions, PNG icons, HTML↔JS DOM IDs, ES module imports/exports, privacy rules (Gmail-only host, no message content reads), JavaScript syntax, and runs unit tests in `tests/test_logic.js`.
