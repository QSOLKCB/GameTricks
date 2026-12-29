"""Measure retained Chromium allocations outside the frame timer, in both orders."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright
from profile_integration import CASES, RUN, VIEW, open_page


def measure(browser, root):
    page = open_page(browser, root)
    session = page.context.new_cdp_session(page)

    def retained():
        session.send("HeapProfiler.collectGarbage")
        sizes = session.send("Runtime.getHeapUsage")
        return {key: sizes[key] for key in ("usedSize", "backingStorageSize")}

    rows = [dict(scene="initial", **retained())]
    for case in CASES:
        # Use the same warm-up, settings and readbacks as integration profiling.
        # Release the per-frame result before asking about retained caches.
        page.evaluate(RUN, case)
        rows.append(dict(scene=case[0], settings=case[1], **retained()))
    page.close()
    return rows


def main(base, candidate):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu", "--disable-webgl"])
        runs = [measure(browser, tree) for tree in (base, candidate, candidate, base)]
        print(json.dumps(dict(browser=browser.version, viewport=VIEW,
                              order=["base", "candidate", "candidate", "base"], runs=runs)))
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path)
    parser.add_argument("candidate", type=Path)
    args = parser.parse_args()
    main(args.base, args.candidate)
