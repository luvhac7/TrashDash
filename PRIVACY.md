# Privacy Policy — TrashDash

**Effective Date:** December 26, 2026

TrashDash is designed with privacy as a core requirement.

## Data Collection & Usage

- **We do NOT collect, transmit, sell, or share any personal data.**
- **No external servers or analytics:** The extension operates 100% locally inside your Chrome browser.
- **No message content access:** The extension never reads, stores, or displays email subjects, sender addresses, snippets, message bodies, or attachments. It only interacts with Gmail's search filter queries (e.g. `in:spam older_than:30d`) and conversation count indicators (e.g. `1–50 of 243`).

## Local Browser Storage

The extension uses `chrome.storage.local` solely on your device to store:
- Selected folder checkboxes and age filter preferences.
- Dry-run toggle preference.
- Local cleanup activity history (timestamp, folder labels, and aggregate counts — capped at the last 50 runs).

You can clear this history at any time from the **History → Clear** button or by removing the extension.

## Permissions

| Permission | Purpose |
| --- | --- |
| `activeTab` | Connect to your active Gmail tab when you open the popup. |
| `scripting` | Inject `content.js` on demand into your open Gmail tab. |
| `storage` | Persist preferences and local history inside Chrome. |
| `https://mail.google.com/*` | Locate and run cleanups inside your open Gmail tab only. |

## Contact

For privacy questions, open an issue on this repository.
