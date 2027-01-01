"""mut_d19.py - planted-bug check for D19 (the Mint hall). Each mutant edits one string in mint_world.js in a private
copy of this directory (its own TMPDIR too) and runs `node --test test_mint.mjs` there; at least one test must FAIL.
place_core.js is D16's file, unchanged and pinned by sha256 (D16's mut_d16.py covers it), so no mutant touches it.
Exit 0 only if every mutant is killed and none is invalid."""
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
DEN = os.path.dirname(os.path.dirname(HERE))
MW = "mint_world.js"
M = [  # (name, old, new); old must occur exactly once in mint_world.js
    ("doors never open", "pivot.rotation.y = s * door * Math.PI / 2;", "pivot.rotation.y = 0;"),
    ("doors swing inward", "pivot.rotation.y = s * door * Math.PI / 2;", "pivot.rotation.y = -s * door * Math.PI / 2;"),
    ("doors open late", "open_s: [0.2, 1.6]", "open_s: [2.2, 3.6]"),
    ("skip leaves the doors shut", "const r = base.skip(); setDoor(1);", "const r = base.skip();"),
    ("lintel down to 2.8 m", "lintel = H - DOOR.h", "lintel = H - 2.8"),
    ("a column in the nave", "[[-6.5, H / 2, z], [6.5, H / 2, z]]", "[[-0.5, H / 2, z], [6.5, H / 2, z]]"),
    ("no door waypoints", "[0, 3.12, 21.4], [0, 3.05, 20.4], [0, 3.02, 19.4], ", ""),
    ("ends at the press", "[0, 1.75, 0.8], [0, 1.7, -0.5]]", "[0, 1.75, 0.8], [0, 1.7, -3.5]]"),
    ("coins stay at low", "add(decor, instanced(cyl(0.1, 0.1, 0.1, 10), mats.brass, coins));", "add(scene, instanced(cyl(0.1, 0.1, 0.1, 10), mats.brass, coins));"),
    ("shadow map 1024", "shadow: 2048, decor: true", "shadow: 1024, decor: true"),
    ("board not an atlas", "atlasSlots: ['board']", "atlasSlots: []"),
    ("oculus sun off the press", "sun.position.set(0, H + 6, PZ);", "sun.position.set(0, H + 6, 0);"),
    ("hall lamp casts the shadow", "light: sun,", "light: lamps[0],"),
    ("lamps ignore the heartbeat", "lamps.forEach((l) => { l.intensity = on ? 1.2 : 0; });", ""),
    ("die lamp always lit", "mats.glow.emissive.setHex(on ? 0xff9a3c : 0x000000);", "mats.glow.emissive.setHex(0xff9a3c);"),
    ("shaft is a solid", "shaft.userData.solid = false;", ""),
    ("shaft in the decor", "scene.add(shaft);", "decor.add(shaft);"),
    ("shaft casts a shadow", "scene.add(shaft);", "scene.add(shaft); shaft.castShadow = true;"),
    ("noon adds a draw", "mats.shaft.opacity = now ? 0.3 : 0.05;", "shaft.visible = now; mats.shaft.opacity = now ? 0.3 : 0.05;"),
    ("sun ignores noon", "sun.intensity = now ? 6 : 2;", "sun.intensity = 2;"),
    ("noon hour runs to 14", "hour_to: 13", "hour_to: 14"),
    ("noon starts after 12", "h >= DISCOVERY.hour_from", "h > DISCOVERY.hour_from"),
    ("any day part", "clock.dayPart === DISCOVERY.day_part && ", ""),
    ("presence not needed", " && inHall;", ";"),
    ("forecourt counts as inside", "cam.z < ROOM.z && cam.y > 0", "cam.z < ROOM.z + 5 && cam.y > 0"),
    ("chime every frame", "fired = now && !noon;", "fired = now;"),
    ("chime never re-arms", "noon = now;", "noon = noon || now;"),
    ("chime at the door", "position: CHIME_POS.slice()", "position: DOOR_POS.slice()"),
    ("hours past dawn dropped", "{ hour: ev.hour, hoursPastDawn: ev.hoursPastDawn }", "{ hour: ev.hour }"),
    ("door cue every frame", "if (!opened && door > 0 && prevDoor === 0 && !fly.done())", "if (door > 0 && !fly.done())"),
    ("door cue on a skip", "&& prevDoor === 0 && !fly.done()) {", "&& prevDoor === 0) {"),
    ("door cue says close", "engine.door(SLUG, 'open', DOOR_POS)", "engine.door(SLUG, 'close', DOOR_POS)"),
    ("no door for the fly pass", "engine.attachFly(fly, p.camera, { door: DOOR_POS, THREE })", "engine.attachFly(fly, p.camera, { THREE })"),
]


def main():
    t0 = time.time()
    src = open(os.path.join(HERE, MW), encoding="utf-8").read()
    killed, invalid = 0, 0
    print("$ python3 mut_d19.py")
    for name, old, new in M:
        if src.count(old) != 1:
            invalid += 1
            print("%-8s %-30s (pattern occurs %d times)" % ("INVALID", name, src.count(old)), flush=True)
            continue
        tmp = tempfile.mkdtemp(prefix="mut_d19_")
        try:
            d = os.path.join(tmp, "w")
            shutil.copytree(HERE, d, ignore=shutil.ignore_patterns("outputs", "__pycache__"))
            with open(os.path.join(d, MW), "w", encoding="utf-8") as f:
                f.write(src.replace(old, new))
            env = dict(os.environ, TMPDIR=tmp, D3_DIR=os.path.join(DEN, "vision_d3", "frame_budget"),
                       D18_DIR=os.path.join(DEN, "vision_d18", "world_sound"))
            r = subprocess.run(["node", "--test", "test_mint.mjs"], cwd=d, env=env, capture_output=True, text=True, timeout=300)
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
