"""Optional Playwright regression test. No network is needed after browser setup."""
import json
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

LOCAL = (Path(__file__).resolve().parents[1] / "index.html").as_uri()
URL = LOCAL
SOFTWARE = False
exports = []


def download(page, button):
    with page.expect_download() as event:
        page.locator(button).click()
    data = event.value.path().read_bytes()
    if button == "#export":
        report = json.loads(data)
        # Measurements may include a timer or renderer. Compare the actual
        # replay contract across file and HTTP, including non-default settings.
        exports.append({k: report[k] for k in ("schema", "lab", "settings", "reference", "replay")})
    return data


def settle(page):
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())) )")


LABS = ("alpine", "relief", "texture", "rig", "probe", "maths",
        "occlusion", "interiors", "forest", "temporal", "viewmodel",
        "reflections", "baked", "ambient", "shadows", "grip",
        "volume", "cascades", "reuse", "loads", "abs",
        "stable", "contact", "ssgi", "traction", "splitabs")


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
      function diff(a,b,start=0) {
        let count=0;
        for(let i=start;i<a.length;i++) if(a[i]!==b[i]) count++;
        return count;
      }
      const gap={camera:2};
      // Bottom 140 canvas rows contain only the reflector for this camera.
      const floor=560*1200;
      return {
        solid:diff(image('occlusion'),image('occlusion',{},true)),
        stale:diff(image('occlusion',{...gap,freeze:true}),image('occlusion',gap,true)),
        flat:diff(image('interiors',{depth:0}),image('interiors',{},true)),
        shader:diff(image('interiors'),image('interiors',{},false,true)),
        mesh:diff(image('forest',{range:100}),image('forest',{},true)),
        spatial:diff(image('temporal',{blend:0}),image('temporal',{},true)),
        scale:diff(image('viewmodel'),image('viewmodel',{scale:25})),
        shared:diff(image('viewmodel',{isolate:false}),image('viewmodel',{},true)),
        screen:diff(image('reflections',{fallback:false}),image('reflections',{},true)),
        probe:diff(image('reflections',{steps:0}),image('reflections',{steps:0},true)),
        liveOrb:diff(image('reflections'),image('reflections',{orb:-100}),floor),
        cachedOrb:diff(image('reflections',{steps:0}),image('reflections',{steps:0,orb:-100}),floor),
        staleMap:diff(image('baked',{lamp:-2}),image('baked',{lamp:-2},true)),
        ambient:diff(image('ambient',{strength:0}),image('ambient',{},true)),
        contact:diff(image('ambient'),image('ambient',{},true)),
        hard:diff(image('shadows',{radius:0}),image('shadows',{},true)),
        soft:diff(image('shadows'),image('shadows',{},true)),
        axes:diff(image('grip'),image('grip',{},true)),
        noDust:diff(image('volume',{density:0}),image('volume',{density:0},true)),
        shuttered:diff(image('volume',{width:0}),image('volume',{width:0},true)),
        beams:diff(image('volume'),image('volume',{},true)),
        single:diff(image('cascades',{count:1}),image('cascades',{},true)),
        split:diff(image('cascades'),image('cascades',{},true)),
        fresh:diff(image('reuse',{history:1}),image('reuse',{},true)),
        accumulated:diff(image('reuse'),image('reuse',{},true)),
        cut:diff(image('reuse',{frame:40,camera:'keep'}),image('reuse',{frame:40,camera:'reset'})),
        restart:diff(image('reuse',{frame:40,camera:'reset'}),image('reuse',{frame:40,camera:'reset'},true)),
        wrap:diff(image('reuse',{frame:0,camera:'reset'}),image('reuse',{frame:0,camera:'reset'},true)),
        recovered:diff(image('reuse',{frame:47,camera:'keep'}),image('reuse',{frame:47,camera:'reset'})),
        hardReuse:diff(image('reuse',{radius:0}),image('reuse',{radius:0},true)),
        corner:diff(image('loads'),image('loads',{},true)),
        brake:diff(image('abs'),image('abs',{},true)),
        still:diff(image('stable',{travel:0}),image('stable',{travel:0},true)),
        shimmer:diff(image('stable',{mask:true}),image('stable',{mask:true},true)),
        turn:diff(image('stable',{path:'turn',frame:0}),image('stable',{path:'turn',frame:40})),
        returned:diff(image('stable',{path:'turn',frame:0}),image('stable',{path:'turn',frame:63})),
        splitLines:diff(image('stable'),image('stable',{lines:true})),
        spatialErrors:diff(image('stable',{errors:true}),image('stable',{mask:true})),
        short:diff(image('contact',{length:0}),image('contact',{length:0},true)),
        lifted:diff(image('contact',{blocker:'outside',lift:.25,length:0}),
          image('contact',{blocker:'outside',lift:.25,length:0},true)),
        rover:diff(image('contact'),image('contact',{},true)),
        direct:diff(image('ssgi',{gain:0}),image('ssgi',{},true)),
        dark:diff(image('ssgi',{reach:0}),image('ssgi',{},true)),
        bounce:diff(image('ssgi'),image('ssgi',{},true)),
        filled:diff(image('ssgi',{panel:'orange'}),image('ssgi',{panel:'orange'},true)),
        noReach:diff(image('ssgi',{panel:'orange',reach:0}),image('ssgi',{},true)),
        noGain:diff(image('ssgi',{panel:'orange',gain:0}),image('ssgi',{},true)),
        spin:diff(image('traction'),image('traction',{},true)),
        yaw:diff(image('splitabs'),image('splitabs',{},true)),
        path:diff(image('splitabs'),image('splitabs',{turning:true})),
        pedalPath:diff(image('splitabs',{turning:true}),image('splitabs',{turning:true},true)),
        cached:diff(image('splitabs',{turning:true}),image('splitabs',{turning:true}))
      };
    }""")
    print("Differing pixels", checks)
    for key in ("stale", "probe", "liveOrb", "staleMap", "contact", "soft", "axes",
                "beams", "split", "accumulated", "corner", "brake",
                "shimmer", "turn", "splitLines", "spatialErrors", "rover", "bounce", "spin", "yaw",
                "cut", "filled", "path", "pedalPath"):
        assert checks.pop(key) > 0, key
    # GPU float32 can select an adjacent texel at a boundary.
    assert checks.pop("shader") < 1200 * 700 * 0.001
    assert all(value == 0 for value in checks.values()), checks


def exercise_turn(page, width):
    page.goto(URL+"#stable?path=__proto__&frame=NaN&yaw=Infinity&size=0&count=-1&fit=bad")
    settle(page)
    for name, value in dict(path="pan", frame="3", yaw="32", size="128", count="3", fit="fixed").items():
        assert page.locator("#param-"+name).input_value() == value
    page.locator("#param-path").select_option("turn")
    page.locator("#compare").click()
    page.locator("#param-lines").check()
    page.locator("#param-mask").check()
    page.locator("#scan").click()
    page.wait_for_selector("#peaks:visible", timeout=20000)
    peak = json.loads(download(page, "#export"))
    stats = peak["measured"]
    assert stats["frame"] == 42 and stats["crossChanged"] == stats["changed"] == 41
    assert stats["pixels"] == 126998 and stats["excluded"] == 5602
    assert stats["crossings"] == 813 and stats["depthReads"] == 259598
    assert peak["referenceMeasurements"]["changed"] > stats["changed"]
    if width == 375:
        page.locator("#step-back").tap()
    else:
        page.locator("#step-back").press("Enter")
    assert page.locator("#param-frame").input_value() == "41"
    page.locator("#step-ahead").click()
    assert json.loads(download(page, "#export")) == peak
    for w, h in [(812, 375), (375, 812), (width, 900)]:
        page.set_viewport_size({"width": w, "height": h})
        settle(page)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert json.loads(download(page, "#export")) == peak
        page.goto(URL+"#stable")
        settle(page)
        page.goto(URL+peak["replay"])
        settle(page)
        page.reload()
        page.wait_for_selector("#scores td")
        assert json.loads(download(page, "#export")) == peak
    page.locator("#param-errors").check()
    assert not page.locator("#param-mask").is_checked()
    page.locator("#param-yaw").press("End")
    page.locator("#param-fit").select_option("tight")
    page.locator("#param-blend").check()
    page.locator("#param-filter").check()
    for size in ("32", "256"):
        page.locator("#param-size").select_option(size)
        result = json.loads(download(page, "#export"))
        assert result["measured"]["mapBytes"] == 12*int(size)**2
        assert result["measured"]["yawDeg"] == 78.75
        assert result["measured"]["depthReads"] > 4*result["measured"]["floorPixels"]
        page.reload()
        page.wait_for_selector("#scores td")
        assert json.loads(download(page, "#export")) == result
    page.locator("#param-path").select_option("still")
    static = json.loads(download(page, "#export"))
    for key in ("measured", "referenceMeasurements"):
        assert static[key]["changed"] == static[key]["excluded"] == 0
    page.locator("#scan").click()
    page.locator("#clear").click()
    settle(page)
    assert page.locator("#scan").is_enabled() and page.locator("#peaks").is_hidden()
    page.goto(URL+"#stable?path=turn&matched=true&size=256&yaw=90&frame=32")
    settle(page)
    hard = json.loads(download(page, "#export"))["measured"]
    page.locator("#param-blend").check()
    blend = json.loads(download(page, "#export"))
    assert hard["overlapM"] == 0 and blend["measured"]["overlapM"] == .15
    for key in ("originsM", "stepM", "zOriginsM", "zStepM"):
        assert hard[key] == blend["measured"][key]
    page.goto(URL+blend["replay"])
    page.reload()
    page.wait_for_selector("#scores td")
    assert json.loads(download(page, "#export")) == blend
    page.locator("#scan").click()
    page.wait_for_selector("#peaks:visible", timeout=20000)
    assert "35.33" in page.locator("#peaks").inner_text()
    assert "0.004811%" in page.locator("#peaks").inner_text()
    page.locator("#param-band").select_option("half")
    page.locator("#param-lines").check()
    projected = json.loads(download(page, "#export"))
    s = projected["measured"]
    assert len(s["splitWidthsM"]) == 2 and max(s["splitWidthsM"]) <= .6
    assert s["splitWidthsM"] != s["previousWidthsM"]
    assert s["stepM"] == hard["stepM"] and abs(s["crossDelta"]-35.0508463) < 1e-6
    page.goto(URL+projected["replay"])
    page.reload()
    page.wait_for_selector("#scores td")
    assert json.loads(download(page, "#export")) == projected
    page.locator("#compare").click()
    page.locator("#param-band").select_option("median")
    frozen = json.loads(download(page, "#export"))
    widths = frozen["measured"]["splitWidthsM"]
    assert widths == frozen["measured"]["previousWidthsM"]
    assert widths == frozen["referenceMeasurements"]["splitWidthsM"]
    assert "Path medians" in page.locator("#coverage").inner_text()
    page.locator("#step-back").click()
    assert json.loads(download(page, "#export"))["measured"]["splitWidthsM"] == widths
    page.goto(URL+frozen["replay"])
    page.reload()
    page.wait_for_selector("#scores td")
    assert json.loads(download(page, "#export")) == frozen
    for band, enabled in (("near", [widths[0], 0]), ("far", [0, widths[1]])):
        page.locator("#param-band").select_option(band)
        single = json.loads(download(page, "#export"))
        assert single["measured"]["splitWidthsM"] == single["measured"]["previousWidthsM"] == enabled
        page.goto(URL+single["replay"])
        page.reload()
        page.wait_for_selector("#scores td")
        assert json.loads(download(page, "#export")) == single
    page.locator("#param-blend").uncheck()
    assert page.locator("#param-band").is_disabled()
    assert json.loads(download(page, "#export"))["measured"] == hard
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def exercise_lighting(page, width):
    def replay():
        result = json.loads(download(page, "#export"))
        for w, h in [(812, 375), (width, 900)]:
            page.set_viewport_size({"width": w, "height": h})
            page.goto(URL+result["replay"])
            page.reload()
            page.wait_for_selector("#lighting:visible")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert json.loads(download(page, "#export")) == result
        return result

    page.goto(URL+"#reuse?compare=true&camera=bad&history=Infinity")
    settle(page)
    assert page.locator("#param-camera").input_value() == "loop"
    page.locator("#param-camera").select_option("keep")
    page.locator("#param-residual").check()
    kept = replay()["measured"]
    assert kept["frame"] == 40 and kept["recoveryFrames"] == 7 and kept["ghostPixels"] > 0
    assert kept["retainedCurve"][0]["changed"] == kept["ghostPixels"]
    page.locator("#study-cursor").press("End")
    assert json.loads(download(page, "#export"))["measured"]["ghostPixels"] == 0
    if width == 375:
        page.locator("#jump-cut").tap()
    else:
        page.locator("#jump-cut").click()
    page.locator("#param-camera").select_option("reset")
    reset = replay()
    assert reset["measured"]["frame"] == 40 and reset["measured"]["window"] == 1
    assert reset["measured"]["ghostPixels"] == reset["measured"]["recoveryFrames"] == 0
    assert reset["measured"]["mae"] == reset["referenceMeasurements"]["mae"]
    page.locator("#param-history").press("Home")
    assert json.loads(download(page, "#export"))["measured"]["retainedCurve"][0]["changed"] == 0

    page.goto(URL+"#contact?blocker=outside&view=errors&lift=.25")
    settle(page)
    outside = replay()["measured"]
    assert outside["blockerPixels"] == 0 and outside["blockerOnly"] == outside["blockerMissed"] == 589
    assert len(outside["sweep"]) == 30
    assert outside["sweep"][12]["falseHits"] == outside["falseHits"]
    page.locator("#study-cursor").press("Home")
    assert page.locator("#param-thickness").input_value() == "0.05"
    page.locator("#param-view").select_option("truth")
    truth = json.loads(download(page, "#export"))
    assert truth["reference"] == "Geometry" and truth["referenceMeasurements"]["error"] == 0
    assert truth["measured"]["missed"] == outside["sweep"][0]["missed"]
    page.locator("#param-length").press("Home")
    assert json.loads(download(page, "#export"))["measured"]["hits"] == 0

    page.goto(URL+"#ssgi?panel=orange&probe=open&wall=true&compare=true")
    settle(page)
    opened = replay()
    a, b = opened["measured"], opened["referenceMeasurements"]
    assert opened["reference"] == "Zero on miss"
    assert a["wallLeaks"] > 0 and a["lookups"] == a["misses"]
    assert b["lookups"] == b["fills"] == b["excessLight"] == 0
    assert a["rays"] == b["rays"] and a["hits"] == b["hits"]
    assert "Rejected" in page.locator("#study-title").inner_text()
    page.locator("#param-probe").select_option("local")
    page.locator("#param-leaks").check()
    guarded = replay()["measured"]
    assert guarded["wallLeaks"] == 0 and guarded["lookups"] < a["lookups"]
    assert guarded["rays"] == a["rays"] and guarded["recovered"] > 0
    assert guarded["excessLight"] < a["excessLight"]
    page.locator("#param-reach").press("Home")
    dark = json.loads(download(page, "#export"))["measured"]
    assert dark["rays"] == dark["lookups"] == dark["meanBounce"] == 0
    print(f"{width}px · cuts, contact sweep, paired probes and repeated resize/replay OK")


def exercise_vehicle(page, width):
    def export():
        return json.loads(download(page, "#export"))

    page.goto(URL+"#splitabs?left=NaN&right=Infinity&speed=-5&compare=true")
    settle(page)
    assert page.locator("#param-fine").is_disabled()
    assert abs(export()["measured"]["assisted"]["distanceM"]-83.172137) < .0001
    page.locator("#param-turning").check()
    page.wait_for_selector("#drive:visible")
    result = export()
    measured = result["measured"]
    a = measured["assisted"]
    assert result["reference"] == "Pedal only" and measured["model"]["yawInertiaKgM2"] == 2200
    assert a["peakHeadingRad"] > 3.14 and a["peakOffsetM"] > a["lateralM"] > 0
    assert abs(measured["halfMinusFull"]["assisted"]["headingRad"]) < .02
    assert len(measured["current"]["wheels"]) == 4
    swap = page.locator("#swap-grip")
    if width == 375:
        swap.tap()
    else:
        swap.click()
    reflected = export()["measured"]["assisted"]
    for key in ("headingRad", "lateralM"):
        assert reflected[key] == -a[key]
    for key in ("peakMomentNm", "distanceM"):
        assert reflected[key] == a[key]
    page.locator("#equal-grip").click()
    even = export()["measured"]["assisted"]
    assert even["peakMomentNm"] == even["headingRad"] == even["lateralM"] == 0
    page.locator("#drive a").click()
    page.wait_for_function("document.querySelector('#param-pedal').value === '55'")
    coarse = export()["measured"]
    drift = coarse["halfMinusFull"]["assisted"]
    assert abs(drift["headingRad"]) > .25
    gap = coarse["pressureSplit"]
    assert gap["wheel"] == 0 and gap["slip"][0] < .12 < gap["slip"][1]
    assert "2.61 s" in page.locator("#drive-gap").inner_text()
    page.locator("#param-fine").check()
    replay = export()
    fine = replay["measured"]
    assert fine["assisted"]["dt"] == .0005 and fine["current"]["speed"] == 0
    assert fine["assisted"]["headingRad"]-coarse["assisted"]["headingRad"] == drift["headingRad"]
    for w, h in [(812, 375), (width, 900)]:
        page.set_viewport_size({"width": w, "height": h})
        page.goto(URL+replay["replay"])
        page.reload()
        page.wait_for_selector("#drive:visible")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert export() == replay
    page.locator("#param-case677").check()
    page.locator("#param-valves").select_option("filtered")
    sensitive = export()
    assert sensitive["settings"]["speed"] == 113.37499336339533
    assert page.locator("#param-speed").is_hidden() and swap.is_hidden()
    assert abs(sensitive["measured"]["halfMinusFull"]["assisted"]["headingRad"]) > 2.6
    assert "0.30 s" in page.locator("#drive-gap").inner_text()
    page.locator("#param-valves").select_option("filteredLinear")
    timed = export()
    assert abs(timed["measured"]["halfMinusFull"]["assisted"]["headingRad"]) < .003
    assert any("delayS" in row for row in timed["measured"]["trace"]["changes"])
    page.goto(URL+timed["replay"])
    page.reload()
    page.wait_for_selector("#drive:visible")
    assert export() == timed
    page.locator("#param-impulse").select_option("frozen")
    locked = export()["measured"]
    assert not locked["analytic"] and locked["trace"]["changes"] == locked["sourceTrace"]["changes"]
    page.locator("#param-impulse").select_option("area")
    exact = export()
    assert exact["measured"]["analytic"] and exact["measured"]["sourceTrace"] == locked["sourceTrace"]
    assert exact["measured"]["assisted"]["headingRad"] != locked["assisted"]["headingRad"]
    assert "Frozen 1 ms log" in page.locator("#drive-note").inner_text()
    page.goto(URL+exact["replay"])
    page.reload()
    page.wait_for_selector("#drive:visible")
    assert export() == exact
    page.locator("#param-impulse").select_option("feedback")
    assert "sourceTrace" not in export()["measured"]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator("#param-case677").uncheck()
    assert swap.is_visible() and page.locator("#param-speed").is_visible()
    page.locator("#param-impulse").select_option("frozen")
    page.locator("#param-valves").select_option("sampled")
    for index in (125, 293, 881):
        page.locator("#param-loadCase").select_option(f"c{index}")
        assert swap.is_hidden() and page.locator("#param-speed").is_hidden()
        original = export()["measured"]
        page.locator("#param-midLoad").check()
        solved = export()
        stats = solved["measured"]
        assert stats["caseIndex"] == index and stats["sourceTrace"] == original["sourceTrace"]
        assert stats["trace"]["changes"] == stats["sourceTrace"]["changes"]
        assert stats["assisted"]["maxLoadErrorN"] <= 1e-8 and stats["assisted"]["maxPitchErrorN"] <= 1e-8
        assert stats["assisted"]["headingRad"] != original["assisted"]["headingRad"]
        assert "Midpoint · Front" in page.locator("#drive-note").inner_text()
        page.goto(URL+solved["replay"])
        page.reload()
        page.wait_for_selector("#drive:visible")
        assert export() == solved
        page.locator("#param-midLoad").uncheck()
    page.locator("#param-loadCase").select_option("c264")
    static = export()
    assert static["measured"]["caseIndex"] == 264 and not static["measured"]["fixture"]["transfer"]
    assert page.locator("#param-midLoad").is_disabled()
    assert "load transfer off. Static" in page.locator("#drive-note").inner_text()
    page.goto(URL+static["replay"])
    page.reload()
    page.wait_for_selector("#drive:visible")
    assert export() == static
    page.locator("#param-loadCase").select_option("manual")
    assert swap.is_visible() and page.locator("#param-speed").is_visible()
    page.goto(URL+"#splitabs?turning=true&speed=130&left=.2&right=.2&frame=100")
    settle(page)
    slick = export()["measured"]["assisted"]
    assert slick["durationS"] == 20 and not slick["stopped"]
    assert f'{slick["finalSpeed"]:.2f} m/s' in page.locator("#extra").inner_text()
    page.locator("#param-turning").uncheck()
    settle(page)
    assert page.locator("#param-valves").is_disabled()
    assert page.locator("#drive").is_hidden() and "cutoff" in page.locator("#extra").inner_text()
    print(f"{width}px · mirrored braking, step drift, cutoff and repeated turn replay OK")


def exercise_replays(page):
    def export():
        return json.loads(download(page, "#export"))

    page.goto(URL+"#grip?load=&load=1&mu=0x1&lateral=-0&longitudinal=0")
    settle(page)
    grip = export()
    assert grip["settings"] == dict(load=4, mu=.9, longitudinal=0, lateral=0)
    assert grip["replay"] == "#grip?longitudinal=0&lateral=0"
    # The collection anchor keeps the active experiment on screen.
    page.goto(URL+"#collection")
    settle(page)
    assert export() == grip
    page.goto(URL+"#splitabs?frame=41&pedal=0&transfer=bad&frame=8")
    settle(page)
    coast = export()
    assert coast["measured"]["current"]["t"] == 8.2 and coast["settings"]["transfer"]
    page.goto(URL+"#viewmodel?isolate=1&cut=NaN&compare=true")
    settle(page)
    camera = export()
    assert camera["settings"]["isolate"] and camera["replay"] == "#viewmodel?compare=true&cut=76"
    page.go_back()
    settle(page)
    assert export() == coast
    page.go_forward()
    settle(page)
    assert export() == camera
    page.goto(URL+"#traction?target=.145&frame=20")
    settle(page)
    patch = export()
    assert patch["settings"]["target"] == .15 and patch["measured"]["current"]["mu"] == .3
    # Invalidate asynchronous work and export before the next animation frame.
    page.goto(URL+"#stable?frame=41&path=turn&blend=true&matched=true&band=far")
    settle(page)
    with page.expect_download() as event:
        page.evaluate("""() => {
          const click = id => document.getElementById(id).click();
          click('scan');
          for(let i=0;i<4;i++) click('next');
          click('export');
        }""")
    quick = json.loads(event.value.path().read_text())
    settle(page)
    assert quick["lab"] == "splitabs" and quick == export()
    assert page.locator("#peaks").is_hidden() and page.locator("#scan").is_enabled()


def exercise(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce",
                            has_touch=width == 375, offline=URL.startswith("file:"))
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("requestfailed", lambda req: errors.append((req.url, req.failure)))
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
        if lab not in ("maths", "rig", "grip", "loads", "abs", "traction", "splitabs"):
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
        if lab == "reflections":
            page.locator("#param-mask").check()
            page.locator("#param-steps").press("Home")
        if lab == "baked":
            assert page.locator("#rebake").is_disabled()
            page.locator("#param-lamp").press("Home")
            stale = json.loads(download(page, "#export"))
            assert stale["measured"]["stale"] and stale["measured"]["mae"] > 10
            page.reload()
            page.wait_for_selector("#metrics dd")
            assert json.loads(download(page, "#export")) == stale
            page.locator("#rebake").click()
            assert page.locator("#rebake").is_disabled()
        if lab == "ambient":
            page.locator("#param-blur").uncheck()
            page.locator("#param-strength").press("Home")
        if lab == "shadows":
            page.locator("#param-radius").press("Home")
        if lab == "grip":
            canvas = page.locator("#scene")
            canvas.scroll_into_view_if_needed()
            rect = canvas.bounding_box()
            if width == 375:
                page.touchscreen.tap(rect["x"] + rect["width"] * 482 / 1200, rect["y"] + rect["height"] * 130 / 700)
                assert float(page.locator("#param-longitudinal").input_value()) == 5
                assert "longitudinal=5" in page.url
            page.mouse.move(rect["x"] + rect["width"] * 350 / 1200, rect["y"] + rect["height"] / 2)
            page.mouse.down()
            page.mouse.move(rect["x"] + rect["width"] * 130 / 1200, rect["y"] + rect["height"] * 130 / 700, steps=4)
            page.mouse.up()
            assert float(page.locator("#param-longitudinal").input_value()) == 5
            assert float(page.locator("#param-lateral").input_value()) == -5
        if lab == "volume":
            default_volume = json.loads(download(page, "#export"))["measured"]
            assert 0.4 < default_volume["meanTransmission"] < 0.5
            assert default_volume["meanScatter"] > 0
            page.locator("#param-only").check()
            page.locator("#param-width").press("Home")
        if lab == "cascades":
            page.locator("#param-count").press("End")
            page.locator("#param-size").select_option("64")
            page.locator("#param-tint").check()
        if lab in ("reuse", "loads", "abs", "stable", "traction", "splitabs"):
            initial_frame = page.locator("#param-frame").input_value()
            page.locator("#motion").click()
            page.wait_for_function("n => document.querySelector('#param-frame').value !== n", arg=initial_frame)
            page.locator("#motion").click()
            if lab == "reuse":
                page.locator("#param-frame").press("Home")
                tracked = json.loads(download(page, "#export"))
                assert tracked["measured"]["mae"] < tracked["referenceMeasurements"]["mae"]
                page.locator("#param-motion").uncheck()
            else:
                page.locator("#param-frame").press("End")
        if lab == "abs":
            stopped = json.loads(download(page, "#export"))["measured"]
            assert stopped["speedKmh"] == 0
            assert stopped["assisted"]["distanceM"] < stopped["unassisted"]["distanceM"]
            page.locator("#param-pedal").press("Home")
        if lab == "stable":
            page.locator("#param-mask").check()
            page.locator("#param-frame").press("Home")
        if lab == "contact":
            page.locator("#param-view").select_option("errors")
            page.locator("#param-steps").press("Home")
        if lab == "ssgi":
            full = json.loads(download(page, "#export"))["measured"]
            page.locator("#param-only").check()
            page.locator("#param-crop").press("End")
        if lab == "splitabs":
            normal = json.loads(download(page, "#export"))["measured"]
            assert normal["current"]["speed"] == 0
            assert normal["assisted"]["distanceM"] < normal["unassisted"]["distanceM"]
            page.locator("#param-pair").check()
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
        if lab == "reflections":
            assert measured["hits"] == 0 and measured["probeOnly"] == measured["floorPixels"] > 0
            assert result["referenceMeasurements"]["unfilled"] == measured["floorPixels"]
        if lab == "baked":
            assert measured["lampX"] == measured["storedX"] == -3
            assert not measured["stale"] and measured["mae"] < 1 and measured["mapBytes"] == 24576
        if lab == "ambient":
            assert measured["peakOcclusion"] == measured["contactPixels"] == 0
        if lab == "shadows":
            assert measured["penumbra"] == 0 and measured["umbra"] > 0
            assert measured == result["referenceMeasurements"]
        if lab == "grip":
            assert measured["fx"] > 0 > measured["fy"]
            assert abs(measured["delivered"] - 3.6) < 1e-9 and measured["independent"] > 5
        if lab == "volume":
            assert measured["meanScatter"] == 0 and 0 < measured["meanTransmission"] < 1
        if lab == "cascades":
            assert len(measured["splits"]) == 5 and measured["mapBytes"] == 4*64*64*4
            assert measured["nearMae"] < result["referenceMeasurements"]["nearMae"]
        if lab == "reuse":
            assert measured["frame"] == 0 and measured["rejected"] > 0
            assert measured["mae"] > tracked["measured"]["mae"]
            assert measured["rejected"] + measured["reused"] + measured["outside"] == 7*480*280
        if lab == "loads":
            assert measured["timeS"] == 4 and len(measured["loadKN"]) == 4
            assert measured["requestedKN"] == measured["deliveredKN"] == 0
        if lab == "abs":
            assert not measured["assisted"]["stopped"] and measured["assisted"]["durationS"] == 20
            assert measured["assisted"] == measured["unassisted"]
        if lab == "stable":
            assert measured["changed"] == 0 and result["referenceMeasurements"]["changed"] > 0
        if lab == "contact":
            assert measured["hits"] > measured["falseHits"] and measured["missed"] > 0
            assert measured["error"] < result["referenceMeasurements"]["error"]
        if lab == "ssgi":
            assert measured["hits"] + measured["misses"] == measured["rays"]
            assert measured["meanBounce"] < full["meanBounce"] and full["hits"] > 0
        if lab == "traction":
            assert measured["assisted"]["spinTimeS"] < measured["unassisted"]["spinTimeS"]
            assert measured["current"]["t"] == 4
        if lab == "splitabs":
            assert len(measured["current"]["wheels"]) == 4
            assert measured["assisted"]["peakMomentNm"] < normal["assisted"]["peakMomentNm"]
            assert measured["assisted"]["distanceM"] > normal["assisted"]["distanceM"]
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
    exercise_turn(page, width)
    exercise_lighting(page, width)
    exercise_vehicle(page, width)
    exercise_replays(page)
    assert not errors, errors
    print(f"{width}px · {len(LABS)} labs, controls, notes, comparisons, replay, PNG and JSON OK")
    page.close()


def run(url, software):
    global URL, SOFTWARE
    URL, SOFTWARE = url, software
    records = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"),
                                    args=["--disable-webgl"] if SOFTWARE else [])
        print(browser.version)
        for width in (1440, 375):
            exports.clear()
            exercise(browser, width)
            records[width] = exports.copy()
        browser.close()
    return records


if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else LOCAL, os.environ.get("GT_SOFTWARE") == "1")
