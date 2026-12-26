#!/usr/bin/env python3
"""Execute tests/perf_test.js against extension/shared.js using node or jsc."""

import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC_PATH = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"

def main():
    with open(os.path.join(ROOT, "extension", "shared.js"), "r", encoding="utf-8") as f:
        shared = re.sub(r"^export\s+", "", f.read(), flags=re.M)
    with open(os.path.join(ROOT, "tests", "perf_test.js"), "r", encoding="utf-8") as f:
        perf = f.read()
    bundle = f"{shared}\n\n{perf}\n"
    node = shutil.which("node")
    if node:
        res = subprocess.run([node, "-"], input=bundle, text=True, capture_output=True)
    elif os.path.isfile(JSC_PATH):
        jsc_bundle = bundle.replace("console.log(", "print(")
        res = subprocess.run([JSC_PATH, "-e", jsc_bundle], text=True, capture_output=True)
    else:
        print("SKIP  neither node nor jsc available")
        return
    print((res.stdout + res.stderr).strip())
    sys.exit(res.returncode)

if __name__ == "__main__":
    main()
