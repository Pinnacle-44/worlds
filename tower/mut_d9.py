"""mut_d9.py - planted-bug check for D9. Each mutant edits one string in a private copy of this
directory; test_tower_world.mjs must FAIL. Exit 0 only if every mutant is killed."""
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
F = "tower_world.js"
M = [  # (name, old, new)
    ("shadow pass dropped", "shadow += casters.length * SHADOW_DRAWS[l.type];", "shadow += 0;"),
    ("draw gate inclusive", "!(r.draws < TOWER_BUDGET.draws_max_exclusive)", "r.draws > TOWER_BUDGET.draws_max_exclusive"),
    ("texture gate inclusive", "!(r.textureMB < TOWER_BUDGET.texture_mb_max_exclusive)",
     "r.textureMB > TOWER_BUDGET.texture_mb_max_exclusive"),
    ("mips ignored", "if (tex.generateMipmaps) while", "if (false) while"),
    ("hidden counted", "scene.traverseVisible(", "scene.traverse("),
    ("empty instances counted", "if (o.isInstancedMesh && o.count === 0) return;", ""),
    ("groups ignored", "Math.max(1, o.geometry.groups.length) : 1", "1 : 1"),
    ("only .map counted", "if (m[k] && m[k].isTexture)", "if (k === 'map' && m[k] && m[k].isTexture)"),
    ("low keeps shadows", "shadow: 0, shadows: false", "shadow: 0, shadows: true"),
    ("low keeps decor", "skyline: 0, decor: false", "skyline: 0, decor: true"),
    ("low DPR 2", "dprMax: 1,", "dprMax: 2,"),
    ("old placeholder leaked", "if (owned.has(slot)) owned.get(slot).dispose();", ""),
    ("caller art disposed", "if (art[slot]) owned.delete(slot); else owned.set(slot, t);", "owned.set(slot, t);"),
    ("heartbeat lenient", "hb && hb.status === 'ok'", "hb && hb.status"),
    ("no hitch clamp", "t + Math.min(dt, 0.1)", "t + dt"),
    ("no float snap", "if (FLY_IN_SECONDS - t < 1e-9) t = FLY_IN_SECONDS;", ""),
    ("reduced motion ignored", "if (opts && opts.reducedMotion) t = FLY_IN_SECONDS;", ""),
    ("no WebGL goes 3D", "if (!caps || caps.webgl !== true) return '2d';", "if (!caps) return '2d';"),
    ("mullion in the door", "-11 + 2 * i", "-12 + 2 * i"),
    ("no slow-down waypoint", "[0, 2.4, 16], ", ""),
]


def main():
    src = open(os.path.join(HERE, F)).read()
    killed, rows = 0, []
    for name, old, new in M:
        assert src.count(old) == 1, (name, src.count(old))
        tmp = tempfile.mkdtemp(prefix="mut_d9_")
        try:
            d = os.path.join(tmp, "w")
            shutil.copytree(HERE, d, ignore=shutil.ignore_patterns("outputs"))
            with open(os.path.join(d, F), "w") as f:
                f.write(src.replace(old, new))
            env = dict(os.environ, TMPDIR=tmp)
            rc = subprocess.run(["node", "test_tower_world.mjs"], cwd=d, env=env,
                                capture_output=True, timeout=300).returncode
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        k = rc != 0
        killed += k
        rows.append("%-8s %s" % ("KILLED" if k else "SURVIVED", name))
    print("\n".join(rows))
    print("mutants %d, killed %d, survived %d" % (len(M), killed, len(M) - killed))
    return 0 if killed == len(M) else 1


if __name__ == "__main__":
    sys.exit(main())
