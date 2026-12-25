# Security Policy

## Reporting a Vulnerability

If you discover a security or privacy issue in **TrashDash**, please do **not** open a public GitHub issue with exploit details.

Instead, report it privately via GitHub Security Advisories (**Security → Report a vulnerability** on the repository page).

## Security Principles

- **Zero backend / zero telemetry** in the v2.0 extension — all logic runs locally inside your Chrome browser.
- **Minimal Manifest V3 permissions** (`activeTab`, `scripting`, `storage`, and `https://mail.google.com/*`).
- **No content access** — the extension never reads or stores message subjects, senders, snippets, bodies, or attachments.
- **No blind actions** — if expected Gmail toolbar buttons are not found, execution stops safely instead of clicking fallback UI elements.
