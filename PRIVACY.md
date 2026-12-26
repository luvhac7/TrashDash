# Privacy Policy — TrashDash

**Effective Date:** December 26, 2026

TrashDash is designed with privacy as a core requirement.

## Data Collection & Usage

- **No TrashDash backend or analytics:** The extension does not send data to a TrashDash server or third-party analytics service.
- **Gmail search stays in Gmail:** User-selected search criteria are applied through the Gmail tab the user opened; Gmail processes those searches as part of normal use.
- **No message content access:** The extension does not read message subjects, sender data from messages, snippets, bodies, or attachments. It reads Gmail's result-count indicators and toolbar controls.
- **User-entered filters:** Sender addresses/domains and other search criteria entered by the user are saved locally as preferences and used to build Gmail searches. The extension does not discover sender addresses from messages.

## Local Browser Storage

The extension uses `chrome.storage.local` solely on your device to store:
- Selected folder/category targets, per-target actions and age thresholds, named age presets and cleanup profiles, the per-run limit, destination Gmail label, selected Gmail account index, and reminder timestamps.
- Custom label targets and user-entered search filter preferences.
- Named Gmail search favorites.
- Dry-run toggle preference.
- Local cleanup activity history (timestamp, target labels, action types, destination label when used, and aggregate counts — capped at the last 50 runs).

The run-specific permanent-deletion opt-in is not saved as a preference; it must be checked again for each run. Account selection stores only Gmail's `/u/<index>` account number, not an email address. Reminders are evaluated locally when the popup opens; no background alarm or notification is scheduled.

You can clear this history at any time from the **History → Clear** button or by removing the extension.

## Permissions

| Permission | Purpose |
| --- | --- |
| `activeTab` | Connect to your active Gmail tab when you open the popup. |
| `scripting` | Inject `content.js` on demand into your open Gmail tab. |
| `storage` | Persist preferences and local history inside Chrome. |
| `clipboardWrite` | Copy a generated Gmail search query only when you use the **Copy** control. |
| `https://mail.google.com/*` | Locate and run cleanups inside your open Gmail tab only. |

## Contact

For privacy questions, open an issue on this repository.

## Additional Local-First Controls
- **Activity history toggle & retention**: You can disable recording local history or configure a retention window inside the History tab.
- **Sanitized support report**: Exports only version, schema version, counts, locale, and theme — never email addresses, labels, or search queries.
- **Offline version comparison**: Manual update checks compare version strings locally with zero network requests.
- **Privacy diagnostics**: Inspect local storage scope and zero-OAuth status directly in the popup.
