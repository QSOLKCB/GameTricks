"""Optional Playwright regression test. No network is needed after browser setup."""
import json
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else (Path(__file__).resolve().parents[1] / "index.html").as_uri()


def download(page, button):
    with page.expect_download() as event:
        page.locator(button).click()
    return event.value.path().read_bytes()


def settle(page):
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())) )")


def exercise(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.on("request", lambda req: errors.append(req.url) if not req.url.startswith(URL.rsplit("/", 1)[0]+"/") else None)
    page.goto(URL)
    page.set_default_timeout(8000)
    page.wait_for_selector("#metrics dd")
    assert page.locator(".card").count() == 6
    assert page.locator("#motion").get_attribute("aria-label") == "Play"
    page.locator("#motion").click()
    assert page.locator("#motion").get_attribute("aria-label") == "Pause"
    page.locator("#motion").click()
    page.locator("#sources").click()
    assert page.locator('dialog a[href*="youtube.com"]').count() == 5
    page.keyboard.press("Escape")
    for i, lab in enumerate(("alpine", "relief", "texture", "rig", "probe", "maths")):
        page.locator(".card").nth(i).click()
        settle(page)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, lab)
        assert page.locator("canvas#scene").evaluate("""c => {
          const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          return new Set(data.filter((x,i)=>i%4096===0)).size>12;
        }"""), lab
        page.locator("#explain").click()
        assert page.locator("dialog code").is_visible()
        page.locator("dialog button").click()
        page.locator("#compare").click()
        if lab not in ("maths", "rig"):
            page.locator("#wipe").focus()
            page.keyboard.press("ArrowLeft")
            assert page.locator("#wipe").input_value() == "49"
        page.locator("#enlarge").click()
        assert page.locator("#viewer.big").is_visible()
        page.keyboard.press("Escape")
        assert page.locator("#viewer.big").count() == 0
        if lab == "alpine":
            page.locator("#param-wire").check()
            page.locator("#param-radius").press("Home")
        if lab == "texture":
            page.locator("#param-size").select_option("128")
            page.locator("#param-repeat").check()
            png = download(page, "#tile")
            assert png.startswith(b"\x89PNG") and int.from_bytes(png[16:20], "big") == 128
        if lab == "maths":
            for method in ("sqrt", "reciprocal", "lomont", "classic"):
                page.locator("#param-method").select_option(method)
                settle(page)
            page.locator("#run").click()
            page.wait_for_selector("#extra:visible")
        result = json.loads(download(page, "#export"))
        assert result["lab"] == lab and result["reference"]
        assert result["measured"] and page.url.endswith(result["replay"])
        if lab == "maths":
            assert len(result["benchmark"]["reference"]) == 8
            print("Median ms for 262144 calls", {k:v for k,v in result["benchmark"].items() if k.startswith("median")})
        if lab == "alpine":
            assert result["measured"]["triangles"] == 2560
            assert result["referenceMeasurements"]["triangles"] == 40960
            page.reload()
            page.wait_for_selector("#metrics dd")
            assert page.locator("#param-wire").is_checked()
            assert page.locator("#wipe").input_value() == "49"
        page.locator("#clear").click()
        assert page.locator("#compare").get_attribute("aria-pressed") == "false"
        assert not errors, errors
    page.goto(URL+"#maths?method=__proto__&passes=Infinity&x=nan")
    settle(page)
    assert page.locator("#param-passes").input_value() == "1"
    assert page.locator("#param-method").input_value() == "classic"
    assert not errors, errors
    print(f"{width}px · 6 labs, controls, notes, comparisons, replay, PNG and JSON OK")
    page.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        print(browser.version)
        for width in (1440, 375):
            exercise(browser, width)
        browser.close()
