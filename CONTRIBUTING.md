# Contributing to TrashDash

Thanks for your interest in contributing to TrashDash.

## Development Setup

1. Clone the repository.
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `extension/`.
3. Open [Gmail](https://mail.google.com/) in Chrome and test changes with **Dry-run simulation** enabled first.

## Running Checks

Before opening a pull request, run the local validation and unit test suite:

```bash
python3 tests/validate_extension.py
```

## Guidelines

- Keep permissions in `extension/manifest.json` strictly minimal.
- Never fetch, read, log, or transmit email subjects, senders, snippets, bodies, or attachments.
- Never add external tracking, analytics, or third-party scripts to the extension.
- Add or update unit tests in `tests/test_logic.js` for any changes to `extension/shared.js`.
- Keep PRs focused, clean, and descriptive.
