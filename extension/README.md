# TrashDash — Chrome Extension (Direct Gmail Mode)

A simple, privacy-first Manifest V3 Chrome extension that previews and cleans up old Gmail messages directly inside your open Gmail tab — **no Google Cloud Console, no OAuth Client ID, no login screen, and no backend required.**

## How to install & use

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this `extension/` folder.
4. Open [Gmail](https://mail.google.com/) in a Chrome tab (already signed in).
5. Click the **TrashDash** toolbar icon.
6. Choose your folders (defaults to **Spam** and **Trash**) and age filter (defaults to **30 days**).
7. Click **Scan open Gmail tab** to preview matching conversation counts.
8. Click **Clean up** (or **Simulate cleanup** with Dry-run enabled) and confirm.

## Features

- **Zero setup:** Load unpacked and use immediately — no API keys, OAuth tokens, or Cloud Console setup.
- **Preview before cleanup:** Navigates to Gmail's search view for each selected folder (`in:spam older_than:30d`, `in:trash older_than:30d`, etc.) and reads only the result count before asking to delete.
- **One-click "Open" shortcut:** Jump directly to any folder's search results in Gmail to review or clean manually.
- **Optional inbox categories:** Clean `Promotions`, `Social`, or `Updates` with a safe default action of **Move to Trash**.
- **Explicit confirmation:** Shows an in-UI confirmation dialog before deleting, clearly stating when permanent deletion cannot be undone.
- **Dry-run mode & local history:** Simulate runs without deleting and view/export your last 50 runs locally.
- **Privacy by design:** Never reads or stores message subjects, senders, snippets, bodies, or attachments.

## Permissions (minimum required)

| Permission / Host | Why it is needed |
| --- | --- |
| `activeTab` | Interact with the active Gmail tab when triggered. |
| `scripting` | Inject `content.js` on demand into the open Gmail tab (no always-on background script). |
| `storage` | Save folder/age preferences and local cleanup history. |
| `https://mail.google.com/*` | Find and operate inside your open Gmail tab only. |

No data leaves your browser and no external servers are called.

## Limitations to know

- **Requires an open Gmail tab** (no silent background scheduling).
- **English Gmail UI recommended** for automatic button matching (`Delete forever` / `Delete`). If Gmail uses another language or changes its layout, the extension safely stops without clicking anything blindly — use the **Open** button beside any folder to finish manually.
- **Best for personal/direct use:** If you later want to publish a large-scale public SaaS product, direct tab automation can be affected by Gmail UI changes; a Gmail API + OAuth architecture is more durable for large multi-user scale.

## Local validation & tests

From the project root directory:

```bash
python3 tests/validate_extension.py
```

This checks `manifest.json`, minimal permissions, PNG icons, HTML↔JS DOM IDs, ES module imports/exports, privacy rules (Gmail-only host, no message content reads), JavaScript syntax, and runs unit tests in `tests/test_logic.js`.
