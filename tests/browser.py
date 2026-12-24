"""Optional Playwright regression test. No network is needed after browser setup."""
import json
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

SOFTWARE = os.environ.get("GT_SOFTWARE") == "1"
URL = sys.argv[1] if len(sys.argv) > 1 else (Path(__file__).resolve().parents[1] / "index.html").as_uri()


def download(page, button):
    with page.expect_download() as event:
        page.locator(button).click()
    return event.value.path().read_bytes()


def settle(page):
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())) )")


LABS = ("alpine", "relief", "texture", "rig", "probe", "maths",
        "occlusion", "interiors", "forest", "temporal", "viewmodel")


def compare_pixels(page):
    checks = page.evaluate("""() => {
      const { labs, scenes, surface }=GameTricks;
      function image(id,changes={},reference=false,software=false) {
        const settings=Object.fromEntries(labs.find(l=>l.id===id).fields.map(f=>[f.key,f.value]));
        const view=scenes[id]({...settings,...changes},reference,software);
        const c=surface();
        view.paint(c,0);
        return new Uint32Array(c.getImageData(0,0,1200,700).data.buffer);
      }
      function diff(a,b) {
        let count=0;
        for(let i=0;i<a.length;i++) if(a[i]!==b[i]) count++;
        return count;
      }
      const gap={camera:2};
      return {
        solid:diff(image('occlusion'),image('occlusion',{},true)),
        stale:diff(image('occlusion',{...gap,freeze:true}),image('occlusion',gap,true)),
        flat:diff(image('interiors',{depth:0}),image('interiors',{},true)),
        shader:diff(image('interiors'),image('interiors',{},false,true)),
        mesh:diff(image('forest',{range:100}),image('forest',{},true)),
        spatial:diff(image('temporal',{blend:0}),image('temporal',{},true)),
        scale:diff(image('viewmodel'),image('viewmodel',{scale:25})),
        shared:diff(image('viewmodel',{isolate:false}),image('viewmodel',{},true))
      };
    }""")
    print("Differing pixels", checks)
    assert checks.pop("stale") > 0
    # GPU float32 can select an adjacent texel at a boundary.
    assert checks.pop("shader") < 1200 * 700 * 0.001
    assert all(value == 0 for value in checks.values()), checks


def exercise(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.on("request", lambda req: errors.append(req.url) if not req.url.startswith(URL.rsplit("/", 1)[0]+"/") else None)
    page.goto(URL)
    page.set_default_timeout(8000)
    page.wait_for_selector("#metrics dd")
    assert page.locator(".card").count() == len(LABS)
    assert page.locator("#motion").get_attribute("aria-label") == "Play"
    page.locator("#motion").click()
    assert page.locator("#motion").get_attribute("aria-label") == "Pause"
    page.locator("#motion").click()
    page.locator("#sources").click()
    assert page.locator('dialog a[href*="youtube.com"]').count() == 5
    page.keyboard.press("Escape")
    if width == 1440:
        compare_pixels(page)
    for i, lab in enumerate(LABS):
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
            initial = int(page.locator("#wipe").input_value())
            page.locator("#wipe").focus()
            page.keyboard.press("ArrowLeft")
            assert int(page.locator("#wipe").input_value()) == initial - 1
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
        if lab == "occlusion":
            page.locator("#param-freeze").check()
            page.locator("#param-xray").check()
        if lab == "interiors":
            page.locator("#param-depth").press("Home")
        if lab == "forest":
            page.locator("#param-range").press("Home")
            page.locator("#param-views").select_option("4")
        if lab == "temporal":
            page.locator("#motion").click()
            page.wait_for_function("document.querySelector('#param-frame').value !== '15'")
            page.locator("#motion").click()
            page.locator("#param-speed").press("Home")
            page.locator("#param-frame").press("End")
        if lab == "viewmodel":
            page.locator("#param-isolate").uncheck()
            assert page.locator("#param-toolFov").is_disabled()
            page.locator("#param-scale").press("Home")
        result = json.loads(download(page, "#export"))
        measured = result["measured"]
        if lab == "occlusion":
            assert measured["missedBounds"] > 0
        if lab == "interiors":
            print("Window path", measured["backend"])
            if SOFTWARE:
                assert measured["backend"] == "Software"
            assert measured["rearWallFraction"] == 1
        if lab == "forest":
            assert measured["meshes"] == 0 and measured["atlasBytes"] == 4*128*224*4
        if lab == "temporal":
            assert measured["frame"] == 59 and measured["mae"] == 0
            assert result["referenceMeasurements"]["mae"] > 0
        if lab == "viewmodel":
            assert result["referenceMeasurements"]["hiddenPixels"] > 0
            assert measured["hiddenPixels"] == 0
        if i >= 6:
            page.reload()
            page.wait_for_selector("#metrics dd")
            replay = json.loads(download(page, "#export"))
            assert result == replay, (result, replay)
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
            assert int(page.locator("#wipe").input_value()) == initial - 1
        page.locator("#clear").click()
        assert page.locator("#compare").get_attribute("aria-pressed") == "false"
        assert not errors, errors
    page.goto(URL+"#maths?method=__proto__&passes=Infinity&x=nan")
    settle(page)
    assert page.locator("#param-passes").input_value() == "1"
    assert page.locator("#param-method").input_value() == "classic"
    assert not errors, errors
    print(f"{width}px · {len(LABS)} labs, controls, notes, comparisons, replay, PNG and JSON OK")
    page.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"),
                                    args=["--disable-webgl"] if SOFTWARE else [])
        print(browser.version)
        for width in (1440, 375):
            exercise(browser, width)
        browser.close()
