"""Compare real JSON downloads from the full offline and Pages browser suites."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import argparse
from tempfile import TemporaryDirectory
from threading import Thread

import browser


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def compare(local, served):
    for width in (1440, 375):
        if {e["lab"] for e in local[width]} != set(browser.LABS):
            raise AssertionError(f"{width}px missing lab exports")
        for i, (a, b) in enumerate(zip(local[width], served[width], strict=True)):
            if a != b:
                raise AssertionError(f"{width}px export {i} differs\n{a}\n{b}")
        print(f"{width}px · matched {len(local[width])} exports across all {len(browser.LABS)} labs")


def main(reverse=False):
    # Serve only the static site. No checkout metadata or unrelated files.
    root = Path(__file__).resolve().parents[1]
    with TemporaryDirectory() as temp:
        site = Path(temp) / "GameTricks"
        shutil.copytree(root / "src", site / "src")
        for name in ("index.html", "mark.svg", "style.css", "LICENSE"):
            shutil.copyfile(root / name, site / name)
        local = browser.run(browser.LOCAL, reverse)
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=temp)) as server:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                served = browser.run(f"http://127.0.0.1:{server.server_port}/GameTricks/", not reverse)
            finally:
                server.shutdown()
                worker.join()
        compare(local, served)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reverse", action="store_true", help="Disable WebGL on disk and allow it on HTTP")
    main(parser.parse_args().reverse)
