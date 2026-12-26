#!/usr/bin/env python3
"""Validate the TrashDash Chrome extension (direct Gmail-tab mode)."""

import json
import os
import re
import shutil
import struct
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXT_DIR = os.path.join(ROOT, "extension")
TEST_FILE = os.path.join(ROOT, "tests", "test_logic.js")
JSC_PATH = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"

ALLOWED_PERMISSIONS = {"activeTab", "scripting", "storage", "clipboardWrite"}
ALLOWED_HOST_PERMISSIONS = {"https://mail.google.com/*"}
ALLOWED_URL_PREFIXES = ("https://mail.google.com/",)


def read_text(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def validate_manifest_and_assets():
    manifest = json.loads(read_text(os.path.join(EXT_DIR, "manifest.json")))

    assert manifest.get("manifest_version") == 3, "manifest_version must be 3"
    assert "oauth2" not in manifest, "Direct mode should not require oauth2"

    perms = set(manifest.get("permissions", []))
    extra_perms = perms - ALLOWED_PERMISSIONS
    assert not extra_perms, f"Unexpected permissions: {extra_perms}"

    hosts = set(manifest.get("host_permissions", []))
    extra_hosts = hosts - ALLOWED_HOST_PERMISSIONS
    assert not extra_hosts, f"Unexpected host_permissions: {extra_hosts}"

    popup = manifest.get("action", {}).get("default_popup")
    assert popup and os.path.isfile(os.path.join(EXT_DIR, popup)), f"Missing popup: {popup}"
    assert os.path.isfile(os.path.join(EXT_DIR, "content.js")), "Missing content.js"
    for extra_page in ("sidepanel.html", "settings.html", "permissions.html"):
        assert os.path.isfile(os.path.join(EXT_DIR, extra_page)), f"Missing {extra_page}"
    assert not os.path.exists(os.path.join(EXT_DIR, "background.js")), "Old background.js should be removed"

    for size_str, rel_path in manifest.get("icons", {}).items():
        icon_path = os.path.join(EXT_DIR, rel_path)
        assert os.path.isfile(icon_path), f"Missing icon: {rel_path}"
        with open(icon_path, "rb") as f:
            header = f.read(24)
        assert header[:8] == b"\x89PNG\r\n\x1a\n", f"Invalid PNG: {rel_path}"
        w, h = struct.unpack(">II", header[16:24])
        assert w == int(size_str) and h == int(size_str), (
            f"Icon {rel_path} is {w}x{h}, expected {size_str}x{size_str}"
        )

    print("OK  manifest.json (zero OAuth, minimal permissions), icons, files")


def validate_dom_and_modules():
    html = read_text(os.path.join(EXT_DIR, "popup.html"))
    popup_js = read_text(os.path.join(EXT_DIR, "popup.js"))
    shared_js = read_text(os.path.join(EXT_DIR, "shared.js"))

    html_ids = set(re.findall(r'id="([^"]+)"', html))
    js_ids = set(re.findall(r'querySelector\("#([^"]+)"\)', popup_js))
    missing_ids = js_ids - html_ids
    assert not missing_ids, f"Missing HTML IDs referenced in popup.js: {sorted(missing_ids)}"

    exports = set(re.findall(r"export\s+(?:async\s+)?(?:function|const)\s+(\w+)", shared_js))
    match = re.search(r'import\s*\{([^}]+)\}\s*from\s*"\.\/shared\.js"', popup_js)
    assert match, "Expected shared.js import in popup.js"
    imports = {tok.strip() for tok in match.group(1).split(",") if tok.strip()}
    missing = imports - exports
    assert not missing, f"popup.js imports missing exports: {sorted(missing)}"

    print(f"OK  DOM IDs ({len(js_ids)}) and ES module imports/exports")


def validate_privacy_and_urls():
    for fname in ("shared.js", "content.js", "popup.js"):
        src = read_text(os.path.join(EXT_DIR, fname))
        for url in re.findall(r"https?://[^\s\"'`)]+", src):
            assert url == "https://mail.google.com" or url.startswith(ALLOWED_URL_PREFIXES), (
                f"Disallowed external URL in {fname}: {url}"
            )
        assert "fetch(" not in src, f"Unexpected network fetch() in direct mode file {fname}"

    content_js = read_text(os.path.join(EXT_DIR, "content.js"))
    # Rows may be selected for user-requested actions, but content access stays count-only.
    for line in content_js.splitlines():
        if "tr.zA" in line:
            assert "querySelectorAll" in line, f"Unexpected message-row use in content.js: {line.strip()}"
    row_members = set(re.findall(r"\brow\.([A-Za-z_$][\w$]*)", content_js))
    assert row_members <= {"querySelectorAll"}, (
        f"Message row accessed beyond checkbox controls in content.js: {sorted(row_members)}"
    )

    print("OK  Privacy audit (zero network calls, Gmail-only URLs, row text never read)")


def get_js_runner():
    node = shutil.which("node")
    if node:
        return ("node", node)
    if os.path.isfile(JSC_PATH):
        return ("jsc", JSC_PATH)
    return (None, None)


def validate_js_syntax(runner_kind, runner_path):
    if not runner_path:
        print("SKIP  JS syntax check (neither node nor jsc found)")
        return

    for fname in ("shared.js", "content.js", "popup.js"):
        path = os.path.join(EXT_DIR, fname)
        src = read_text(path)
        if runner_kind == "node":
            res = subprocess.run([runner_path, "--check", path], capture_output=True, text=True)
        else:
            cleaned = re.sub(r'^import\s*\{[^}]*\}\s*from\s*"[^"]+";?', "", src, flags=re.M)
            cleaned = re.sub(r"^export\s+", "", cleaned, flags=re.M)
            res = subprocess.run([runner_path, "-e", f"new Function({cleaned!r});"], capture_output=True, text=True)
        assert res.returncode == 0, f"Syntax check failed for {fname}: {res.stderr or res.stdout}"

    print(f"OK  JS syntax checks ({runner_kind})")


def run_unit_tests(runner_kind, runner_path):
    if not runner_path:
        print("SKIP  Unit tests (neither node nor jsc found)")
        return

    shared_plain = re.sub(r"^export\s+", "", read_text(os.path.join(EXT_DIR, "shared.js")), flags=re.M)
    test_src = read_text(TEST_FILE)
    bundle = f"{shared_plain}\n\n{test_src}\n"

    if runner_kind == "node":
        res = subprocess.run([runner_path, "-"], input=bundle, capture_output=True, text=True)
    else:
        res = subprocess.run(
            [runner_path, "-e", bundle + "\nif (typeof drainMicrotasks === 'function') drainMicrotasks();"],
            capture_output=True,
            text=True,
        )

    output = (res.stdout or "") + (res.stderr or "")
    print(output.strip())
    assert res.returncode == 0, "Unit tests failed"
    assert "All " in output and "unit tests passed." in output, "Unit tests did not complete!"
    print(f"OK  Unit tests ({runner_kind})")


def main():
    validate_manifest_and_assets()
    validate_dom_and_modules()
    validate_privacy_and_urls()
    runner_kind, runner_path = get_js_runner()
    validate_js_syntax(runner_kind, runner_path)
    run_unit_tests(runner_kind, runner_path)
    print("\nREADY  No Google Cloud or OAuth setup required. Load extension/ unpacked and open Gmail.")


if __name__ == "__main__":
    main()
