#!/usr/bin/env python3
"""One-click automation: check files -> run tests -> package zip -> SHA-256 -> manifest -> combined report.

Usage:
  python3 scripts/automate.py              # full pipeline, writes delivery zip next to repo
  python3 scripts/automate.py --check-only # checks + tests only (used by CI)
"""
import argparse
import hashlib
import json
import re
import subprocess
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REQUIRED = [
    "index.html", "css/app.css", "js/core.js", "js/i18n.js", "js/media.js", "js/app.js",
    "manifest.webmanifest", "sw.js", "assets/icon.svg",
    "README.md", "README.zh-CN.md", "README.en.md", "LICENSE",
    "docs/PRODUCT_COMPARISON.md", "docs/PLATFORM_RECOMMENDATION.md", "docs/MONETIZATION.md",
    ".github/workflows/ci.yml", ".github/workflows/pages.yml",
    "scripts/automate.py", "tests/run-tests.js",
]
SECRET_PATTERNS = [
    re.compile(r"sk-[A-Za-z0-9]{20,}"),
    re.compile(r"ghp_[A-Za-z0-9]{30,}"),
    re.compile(r"github_pat_[A-Za-z0-9_]{30,}"),
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"-----BEGIN (RSA |EC )?PRIVATE KEY-----"),
]
SKIP_DIRS = {".git", "node_modules", "__pycache__", "_site"}
TEXT_EXT = {".js", ".html", ".css", ".md", ".json", ".yml", ".yaml", ".py", ".txt", ".webmanifest", ".svg"}


def iter_files():
    for p in sorted(ROOT.rglob("*")):
        if any(part in SKIP_DIRS for part in p.relative_to(ROOT).parts):
            continue
        if p.is_file():
            yield p


def check_files():
    missing = [f for f in REQUIRED if not (ROOT / f).exists()]
    return missing


def secret_scan():
    hits = []
    for p in iter_files():
        if p.suffix not in TEXT_EXT:
            continue
        text = p.read_text(encoding="utf-8", errors="ignore")
        for pat in SECRET_PATTERNS:
            if pat.search(text):
                hits.append(f"{p.relative_to(ROOT)} ~ {pat.pattern}")
    return hits


def run_tests():
    out, code = "", 0
    for script in ["tests/run-tests.js", "tests/smoke-dom.js"]:
        proc = subprocess.run(
            ["node", script], cwd=ROOT,
            capture_output=True, text=True, timeout=300,
        )
        out += proc.stdout + proc.stderr
        code = code or proc.returncode
    return code, out


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def package(out_zip):
    files = list(iter_files())
    with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED) as z:
        for p in files:
            z.write(p, f"OneStopMediaStudio/{p.relative_to(ROOT)}")
    return files


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check-only", action="store_true")
    ap.add_argument("--out", default=str(ROOT.parent / "your_files" / "OneStopMediaStudio.zip"))
    args = ap.parse_args()

    report = {"generated_at": datetime.now(timezone.utc).isoformat(), "steps": []}
    ok = True

    missing = check_files()
    report["steps"].append({"step": "file-check", "ok": not missing, "missing": missing})
    ok = ok and not missing

    hits = secret_scan()
    report["steps"].append({"step": "secret-scan", "ok": not hits, "hits": hits})
    ok = ok and not hits

    code, out = run_tests()
    summary = [ln for ln in out.splitlines() if "passed" in ln][-1:] or [""]
    report["steps"].append({"step": "tests", "ok": code == 0, "summary": summary[0].strip()})
    ok = ok and code == 0
    print(out)

    if ok and not args.check_only:
        out_zip = Path(args.out)
        out_zip.parent.mkdir(parents=True, exist_ok=True)
        files = package(out_zip)
        manifest = {
            "package": out_zip.name,
            "sha256": sha256(out_zip),
            "size_bytes": out_zip.stat().st_size,
            "files": [
                {"path": str(p.relative_to(ROOT)), "sha256": sha256(p), "size_bytes": p.stat().st_size}
                for p in files
            ],
        }
        manifest_path = out_zip.with_suffix(".manifest.json")
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        report["steps"].append({
            "step": "package", "ok": True, "zip": str(out_zip),
            "sha256": manifest["sha256"], "files": len(files),
            "manifest": str(manifest_path),
        })

    report["ok"] = ok
    print("=== 合併報告 Combined report ===")
    for s in report["steps"]:
        print(f"- {s['step']}: {'✅' if s['ok'] else '❌'} {s.get('summary', '')}")
        if s.get("missing"):
            print("  missing:", s["missing"])
        if s.get("hits"):
            print("  secret hits:", s["hits"])
        if s.get("zip"):
            print(f"  zip: {s['zip']}\n  sha256: {s['sha256']}\n  files: {s['files']}")
    print("RESULT:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
