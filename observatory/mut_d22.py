"""mut_d22.py - planted-bug check for D22 (the Observatory). Each mutant edits one string in observatory_world.js in a
private copy of this directory (its own TMPDIR too) and runs `node --test test_observatory.mjs` there; at least one test
must FAIL. place_core.js is D16's file, unchanged and pinned by sha256 (D16's mut_d16.py covers it), so no mutant
touches it. Exit 0 only if every mutant is killed and none is invalid."""
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
DEN = os.path.dirname(os.path.dirname(HERE))
MW = "observatory_world.js"
M = [  # (name, old, new); old must occur exactly once in observatory_world.js
    # shutters, slit, path
    ("shutters never open", "pivot.rotation.y = s * slit * SLIT.slide_deg * RAD;", "pivot.rotation.y = 0;"),
    ("shutters slide into the slit", "pivot.rotation.y = s * slit * SLIT.slide_deg * RAD;", "pivot.rotation.y = -s * slit * SLIT.slide_deg * RAD;"),
    ("shutters slide 12 deg", "slide_deg: 22", "slide_deg: 12"),
    ("shutters open late", "open_s: [0.2, 1.6]", "open_s: [2.2, 3.6]"),
    ("skip leaves the slit shut", "const r = base.skip(); setSlit(1);", "const r = base.skip();"),
    ("slit faces -z", "Math.PI / 2 + W / 2, 2 * Math.PI - W", "-Math.PI / 2 + W / 2, 2 * Math.PI - W"),
    ("one shutter half on the wrong side", "s < 0 ? Math.PI / 2 - W / 2 : Math.PI / 2", "s < 0 ? Math.PI / 2 : Math.PI / 2"),
    ("no slit waypoints", "[0, 5.35, 9.1], [0, 5.25, 8.3],", ""),
    ("path off the slit centre", "[0, 5.2, 7.8], [0, 5.12, 7.1]", "[2.4, 5.2, 7.8], [0, 5.12, 7.1]"),
    ("ends at the eyepiece", "[0, 2.3, 3.5], [0, 1.9, 3.3]]", "[0, 2.3, 3.5], [0, 2.0, 1.7]]"),
    ("tube parked toward the slit", "tilt.rotation.x = -(90 - deg) * RAD;", "tilt.rotation.x = (90 - deg) * RAD;"),
    ("eyepiece at the front", "eyepiece.position.set(0, -SCOPE.back_m - 0.15, 0);", "eyepiece.position.set(0, SCOPE.front_m + 0.15, 0);"),
    # budget, quality, light, heartbeat, dispose
    ("stars hidden at low", "    scene.add(m);\n    skyMeshes.push(m);", "    decor.add(m);\n    skyMeshes.push(m);"),
    ("star dust stays at low", "const dm = add(decor, instanced(sphere(0.03)", "const dm = add(scene, instanced(sphere(0.03)"),
    ("shadow map 1024", "shadow: 2048, decor: true", "shadow: 1024, decor: true"),
    ("plaque not an atlas", "atlasSlots: ['plaque']", "atlasSlots: []"),
    ("moon behind the dome", "moon.position.set(0, 16, 16);", "moon.position.set(0, 16, -16);"),
    ("night lamp casts the shadow", "light: moon,", "light: lamps[0],"),
    ("lamps ignore the heartbeat", "lamps.forEach((l) => { l.intensity = on ? 0.9 : 0; });", ""),
    ("lamp glow always lit", "mats.glow.emissive.setHex(on ? 0xff2010 : 0x000000);", "mats.glow.emissive.setHex(0xff2010);"),
    ("dispose leaks the dome", "extra.forEach((g) => g.dispose());", ""),
    # the sky: real events only
    ("heartbeat lights a star", "EVENT_KINDS = ['drop_merged', 'record_settled']", "EVENT_KINDS = ['drop_merged', 'record_settled', 'heartbeat']"),
    ("ts unchecked", "if (!(isFinite(ts) && ts > 0)) return 'bad ts';", ""),
    ("ref not required", "if (typeof e.ref !== 'string' || !e.ref || e.ref.length > 200) return 'no record ref';", ""),
    ("duplicate ids light twice", "if (ids.has(e['id'])) { reject('duplicate id'); continue; }", ""),
    ("oldest kept on overflow", "ok.sort((a, b) => b.t - a.t);", "ok.sort((a, b) => a.t - b.t);"),
    ("overflow uncounted", "out.overflow_stars += Math.max(0, ok.length - SKY.max_stars);", ""),
    ("30 stars per bot", "max_stars: 24,", "max_stars: 30,"),
    ("13th bot accepted", "if (out.constellations.length >= SKY.max_constellations)", "if (out.constellations.length > SKY.max_constellations)"),
    ("repeated bot accepted", "if (seenBots.has(bot)) { reject('repeated bot'); continue; }", ""),
    ("empty sky reads LIT", "if (out.stars > 0) out.state = 'LIT';", "out.state = 'LIT';"),
    ("setSky keeps old stars", "skyMeshes.forEach((m) => { m.count = 0; });", ""),
    ("pick tolerance 5 m", "if (off <= SKY.pick_tol_m &&", "if (off <= 5 &&"),
    ("pick behind the camera", "if (along <= 0) continue;", ""),
    ("eyepiece pick radius 30 m", "<= 0.3) return open('eyepiece');", "<= 30) return open('eyepiece');"),
    ("records unsorted", "return all.sort((a, b) => Number(b.ts) - Number(a.ts));", "return all;"),
    # discoveries
    ("crew-lines on two bots", "opened.size >= 3", "opened.size >= 2"),
    ("crew-lines never shown", "mats.lines.opacity = 0.5;", ""),
    ("crew-lines mesh in the decor", "scene.add(lines);", "decor.add(lines);"),
    ("crew-lines hidden until found", "lines['name'] = 'crew-lines';", "lines['name'] = 'crew-lines'; lines.visible = false;"),
    ("midnight hour runs to 2", "hour_from: 0, hour_to: 1", "hour_from: 0, hour_to: 2"),
    ("any day part", "clock.dayPart === 'night' && ", ""),
    ("presence not needed", " && insideDome(cam);", ";"),
    ("drum height ignored", "(p.y <= DOME.drum_h ? hr < DOME.r : Math.hypot(hr, dy) < DOME.r)", "Math.hypot(hr, dy) < DOME.r"),
    ("tube does not swing", "setScope(now ? 90 : SCOPE.park_deg);", "setScope(SCOPE.park_deg);"),
    ("stars do not brighten", "if (now) mats.star.color.multiplyScalar(1.6);", ""),
    ("transit every frame", "fired = now && !midnight", "fired = now"),
    ("vantage looks backwards", "addScaledVector(d, SCOPE.back_m", "addScaledVector(d.negate(), SCOPE.back_m"),
    # sound hooks
    ("shutter cue every frame", "if (!started && slit > 0 && prev === 0 && !fly.done())", "if (slit > 0 && !fly.done())"),
    ("shutter cue on a skip", "&& prev === 0 && !fly.done()) {", "&& prev === 0) {"),
    ("no slit for the fly pass", "engine.attachFly(fly, p.camera, { door: SLIT_POS,", "engine.attachFly(fly, p.camera, {"),
    ("events queued with no sound", "if (listening) pending.push(ev);", "pending.push(ev);"),
    ("extend edits the D18 table", "const t = JSON.parse(JSON.stringify(table));", "const t = table;"),
    ("extend overrides a door row", "if ((t.doors || []).some((d) => d.slug === SLUG)) throw new Error('sound table already has a door row for ' + SLUG);", ""),
    ("shutter is glass", "family: 'steel' },", "family: 'glass' },"),
    ("transit sound at the floor", "position: [0, DOME.drum_h + DOME.r, 0]", "position: [0, 0, 0]"),
]


def main():
    t0 = time.time()
    src = open(os.path.join(HERE, MW), encoding="utf-8").read()
    killed, invalid = 0, 0
    print("$ python3 mut_d22.py")
    for name, old, new in M:
        if src.count(old) != 1:
            invalid += 1
            print("%-8s %-30s (pattern occurs %d times)" % ("INVALID", name, src.count(old)), flush=True)
            continue
        tmp = tempfile.mkdtemp(prefix="mut_d22_")
        try:
            d = os.path.join(tmp, "w")
            shutil.copytree(HERE, d, ignore=shutil.ignore_patterns("outputs", "__pycache__"))
            with open(os.path.join(d, MW), "w", encoding="utf-8") as f:
                f.write(src.replace(old, new))
            env = dict(os.environ, TMPDIR=tmp, D3_DIR=os.path.join(DEN, "vision_d3", "frame_budget"),
                       D18_DIR=os.path.join(DEN, "vision_d18", "world_sound"),
                       D17_REF=os.path.join(DEN, "vision_d19", "mint_hall", "ref", "discoveries.55f4d5fa.json"))
            r = subprocess.run(["node", "--test", "test_observatory.mjs"], cwd=d, env=env, capture_output=True, text=True, timeout=300)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        by = sorted(set(re.findall(r"^✖ (.+?) \([\d.]+m?s\)$", r.stdout, re.M)))
        k = r.returncode != 0
        killed += k
        by = [b[:60] for b in by] or ["exit %d" % r.returncode]
        print("%-8s %-30s by %s" % ("KILLED" if k else "SURVIVED", name, "; ".join(by[:2]) + (" +%d more" % (len(by) - 2) if len(by) > 2 else "")), flush=True)
    print("mutants %d, valid %d, killed %d, survived %d, %.1f s wall" % (len(M), len(M) - invalid, killed, len(M) - invalid - killed, time.time() - t0))
    return 0 if killed == len(M) and invalid == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
