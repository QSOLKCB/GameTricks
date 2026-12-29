"""Independent units, accounting identities and bounds for downloaded lab readings."""
import json
import math


def check_readings(name, p, s, ref, metrics):
    def readings(key, value, second, other):
        assert metrics[::2] == [key, second], metrics
        for actual, expected in zip(metrics[1::2], (value, other), strict=True):
            if isinstance(expected, str):
                assert actual == expected, (actual, expected)
                continue
            amount, unit, digits = expected if isinstance(expected, tuple) else (expected, "", 0)
            assert actual.endswith(unit), (actual, unit)
            text = actual.removesuffix(unit).replace(",", "")
            # Allow half the last displayed digit. Maths uses significant figures.
            tolerance = .5*10**(-digits) if digits is not None else abs(amount)*.0005
            assert abs(float(text)-amount) <= tolerance+1e-10, (actual, amount, unit)

    def percent(v, digits=1):
        return v*100, "%", digits

    if name == "alpine":
        triangles = sum(8192 if d <= p["radius"] else 2048 if d <= 2*p["radius"] else 512
                        for d in (2400, 1450, 820, 450, 180))
        assert triangles == s["triangles"] and (not ref or ref["triangles"] == 40960)
        readings("Triangles", triangles, "Saved", percent(1-triangles/40960))
    elif name == "relief":
        reads = s["depthReads"]/(960*560)
        assert 0 <= reads <= p["layers"]+1 and (not ref or ref["depthReads"] == 0)
        readings("Depth reads / px", (reads, "", 2), "Plane", "2 tris")
    elif name == "texture":
        raw = 4*int(p["size"])**2
        count = len(json.dumps(s["recipe"], separators=(",", ":")).encode())
        assert s["rgbaBytes"] == raw and s["recipeBytes"] == count
        assert not ref or ref["recipe"]["warp"] == 0
        readings("Recipe", (count, " B", 0), "Raw RGBA", (raw/1024, " KiB", 0))
    elif name == "rig":
        assert math.isclose(s["staticSagM"]*p["rate"]*1000, 320*9.81)
        assert p["bump"] or abs(s["maxRiseM"]) < 1e-10
        readings("Peak rise", (s["maxRiseM"]*100, " cm", 1), "Peak load", (s["peakLoadN"]/1000, " kN", 2))
    elif name == "probe":
        assert s["yaw"] == p["yaw"] and s["sphereSamples"] == 102466
        readings("Sphere pixels", 102466, "Reads / hit", "1")
    elif name == "maths":
        x = s["x"]
        exact = {"sqrt": math.sqrt(x), "reciprocal": 1/x}.get(p["method"], 1/math.sqrt(x))
        assert s["exact"] == exact and s["signedRelativeError"] == s["estimate"]/exact-1
        assert 0 <= s["rmsRelativeError"] <= s["peakAbsoluteRelativeError"]
        readings("Peak error", percent(s["peakAbsoluteRelativeError"], None),
                 "RMS error", percent(s["rmsRelativeError"], None))
    elif name == "occlusion":
        assert s["submitted"]+s["culled"]+s["outside"] == s["total"]
        assert p["freeze"] or s["missedBounds"] == 0
        assert not ref or ref["submitted"] == s["candidates"]
        readings("Boxes drawn", s["submitted"], "Culled", len(s["skipped"]))
    elif name == "interiors":
        assert 0 <= s["rearWallFraction"] <= 1 and s["backend"] == "Software"
        assert not ref or ref["depth"] == 0
        readings("Back wall", percent(s["rearWallFraction"]), "Renderer", "Software")
    elif name == "forest":
        total = 86*s["meshes"]+2*sum(s["viewHistogram"])
        assert s["impostors"] == sum(s["viewHistogram"]) and total == s["triangleEquivalents"]
        readings("Triangle equiv.", total, "Saved", percent(1-total/s["meshReference"]))
    elif name == "temporal":
        assert s["reused"]+s["spatialFallbacks"] == 480*280*3//4
        assert p["blend"] or s["mae"] == s["singleMAE"]
        assert not ref or ref["mae"] == s["singleMAE"]
        readings("Single MAE", (s["singleMAE"], "", 3), "Resolved MAE", (s["mae"], "", 3))
    elif name == "viewmodel":
        total = s["projectedPixels"]
        assert s["visiblePixels"]+s["hiddenPixels"] == total
        assert not p["isolate"] or s["hiddenPixels"] == 0
        readings("Visible pixels", s["visiblePixels"], "Wall loss", percent(s["hiddenPixels"]/total) if total else "—")
    elif name == "reflections":
        total = s["floorPixels"]
        assert s["hits"]+s["probeOnly"]+s["unfilled"] == total
        assert not ref or not ref["probeOnly"]
        readings("Screen hits", percent(s["hits"]/total), "Probe only", percent(s["probeOnly"]/total))
    elif name == "baked":
        size = 24*int(p["size"])**2
        assert size == s["mapBytes"] and s["stale"] == (p["lamp"] != p["baked"])
        assert not ref or ref["mae"] == ref["mapBytes"] == 0
        readings("Lightmaps", (size/1024, " KiB", 1), "RGB error", (s["mae"], "", 2))
    elif name == "ambient":
        assert 0 <= s["meanOcclusion"] <= s["peakOcclusion"] <= 1
        assert not ref or ref["meanOcclusion"] == 0
        readings("Mean AO", percent(s["meanOcclusion"], 2), "Peak AO", percent(s["peakOcclusion"]))
    elif name == "shadows":
        n = s["groundPixels"]
        assert s["umbra"]+s["penumbra"]+s["lit"] == n and (not ref or not ref["penumbra"])
        readings("Penumbra", percent(s["penumbra"]/n, 2), "Full shadow", percent(s["umbra"]/n, 2))
    elif name == "grip":
        request = math.hypot(p["longitudinal"], p["lateral"])
        force = min(p["load"]*p["mu"], request)
        assert math.isclose(force, math.hypot(s["fx"], s["fy"]), abs_tol=1e-12)
        readings("Delivered", (force, " kN", 2), "Demand met", percent(force/request) if request else "Idle")
    elif name == "volume":
        assert 0 <= s["meanTransmission"] <= 1 and s["meanScatter"] >= 0
        assert p["density"] or s["meanTransmission"] == 1
        readings("Transmission", percent(s["meanTransmission"]), "Mean scatter", (s["meanScatter"], "", 3))
    elif name == "cascades":
        size = p["count"]*int(p["size"])**2*4
        assert s["mapBytes"] == size and len(s["splits"]) == p["count"]+1
        assert not ref or ref["mapBytes"]*p["count"] == size
        readings("Near error", percent(s["nearMae"], 2), "Depth maps", (size/1024, " KiB", 0))
    elif name == "reuse":
        length = min(p["history"], p["frame"] % 40+1) if p["camera"] == "reset" else p["history"]
        assert s["window"] == length and (not ref or ref["window"] == 1)
        assert p["camera"] != "reset" or s["ghostPixels"] == 0
        readings("Mask error", percent(s["mae"], 2), "Reused", s["reused"])
    elif name == "loads":
        assert all(math.isclose(load*p["mu"], cap) for load, cap in zip(s["loadKN"], s["limitKN"], strict=True))
        assert s["deliveredKN"] <= min(sum(s["limitKN"]), s["requestedKN"])+1e-10
        readings("Requested", (s["requestedKN"], " kN", 2), "Delivered", (s["deliveredKN"], " kN", 2))
    elif name in ("abs", "splitabs"):
        a, b = s["assisted"], s["unassisted"]
        for run in (a, b):
            assert run["stopped"] == (run["finalSpeed"] == 0)
            assert run["durationS"] <= 20 and (run["stopped"] or run["durationS"] == 20)
        if name == "splitabs":
            t = min(s["timeS"], a["durationS"])
            sample = a["durationS"] if t >= a["durationS"] else math.floor(t*100+1e-10)/100
            assert abs(s["current"]["t"]-sample) < 1e-12
        readings("ABS stop" if a["stopped"] else "ABS at 20 s", (a["distanceM"], " m", 1),
                 "Pedal stop" if b["stopped"] else "Pedal at 20 s", (b["distanceM"], " m", 1))
    elif name == "stable":
        assert s["pixels"]+s["excluded"] == s["floorPixels"] and s["snapped"]
        assert s["mapBytes"] == 4*p["count"]*int(p["size"])**2
        assert not ref or (not ref["snapped"] and s["pixels"] == ref["pixels"])
        assert p["path"] != "still" or s["changed"] == 0
        readings("Shimmer", percent(s["shimmer"], 3), "Changed", s["changed"])
    elif name == "contact":
        assert math.isclose(s["error"], (s["missed"]+s["falseHits"])/s["eligible"])
        assert p["length"] or s["hits"] == s["missed"] == 0
        assert not ref or p["view"] != "truth" or ref["error"] == 0
        readings("Shadowed", percent(s["hits"]/s["eligible"], 2), "Mismatch", percent(s["error"], 2))
    elif name == "ssgi":
        assert s["hits"]+s["misses"] == s["rays"]
        if p["panel"] == "orange":
            assert not ref or not ref["lookups"]
            assert p["probe"] != "local" or not s["wallLeaks"]
            readings("Lost light", (s["lostLight"], "", 4), "Excess light", (s["excessLight"], "", 4))
        else:
            rate = s["hits"]/s["rays"] if s["rays"] else 0
            readings("Ray hits", percent(rate), "Mean bounce", (s["meanBounce"], "", 3))
    elif name == "traction":
        assert s["current"]["mu"] == (p["patch"] if 20 <= p["frame"] < 60 else p["dry"])
        assert math.isclose(s["current"]["t"], p["frame"]/20)
        readings("TCS at 4 s", (s["assisted"]["speedKmh"], " km/h", 1),
                 "No TCS", (s["unassisted"]["speedKmh"], " km/h", 1))
    else:
        raise AssertionError(name)
