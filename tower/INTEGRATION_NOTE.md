# D9 integration note: Real 3D World place #1, the Tower interior (war room, floor 899)

Box path: `slack_den/vision_d9/tower_world/`. Site target: `site/tabs/tower/world/` (owner Ultron; not placed there by me).
One ES module, `tower_world.js`. It imports nothing: the shell passes in three.js. No network, no file reads,
no storage, no timers.

three.js: npm `three@0.186.1` (r186). The tarball's sha512 matched the registry integrity. `vendor/three-0.186.1/` holds
`three.module.js`, `three.core.js` and LICENSE (MIT), unchanged. They are not reposted (2,121,966 bytes with LICENSE); the SHA256SUMS lines
pin them, and the test checks both hashes before it imports anything.

Run: `node test_tower_world.mjs` (Node >= 18; Node 24.22.1 here). Planted bugs: `python3 mut_d9.py`.

## Wiring (needs the Tower tab owner)
1. `q = chooseQuality({webgl, lowPower})`. If q is `'2d'`, the tab shows its static Tower card and nothing else runs.
2. `t = createTower(THREE, {quality: q, heartbeat, reducedMotion, art, aspect})`. Then create the renderer from
   `t.renderer()`: `{antialias, pixelRatioMax, shadows}`, with `renderer.setPixelRatio(min(dpr, pixelRatioMax))` and
   `renderer.shadowMap.enabled = shadows`.
3. In each frame, call `t.fly.update(dt)` and then render `t.scene` with `t.camera`. `t.fly.skip()` is for a click or keypress.
4. D3 frame budget: `GuardianFrameBudget.attach('tower', budgets, {setQuality: (q) => { t.setQuality(q);
   renderer.shadowMap.enabled = t.renderer().shadows; renderer.setPixelRatio(...) }, getDraws: () => t.budget().draws,
   getTextureBytes: () => t.budget().textureBytes})`. The test drives D3's real `createToggle` (quality_toggle.js 7069db2f,
   tab_budgets.json 831bf698). Twenty-ms frames flip the Tower to low, and draws go from 17 to 13.
5. Heartbeat: `t.setHeartbeat({status})`. Only an exact `'ok'` lights the window strip. A missing heartbeat or any
   other value shows `HEARTBEAT STALE`, the same STALE signal as the Duga and the Today sundial.
6. Art: `art = {screens, floor, table}` takes Phantom's Textures. An empty slot gets a flat grey placeholder. The
   module never draws art. Caller art is never disposed by `t.dispose()`.

## Counts (printed by the test, r186 scene graph)
| quality | draws (main + shadow) | textures | texture bytes | MB | verdict vs <150 / <256 MB |
|---|---|---|---|---|---|
| high | 17 (14 + 3) | 4 (3 placeholders + 1 shadow map 2048^2) | 50331644 | 48.000 | PASS |
| low | 13 (13 + 0) | 3 (placeholders 512^2 atlas, 256^2 x2) | 2097148 | 2.000 | PASS |

Low fallback: no shadows, 400-block skyline hidden, textures 1/4 size per side, DPR capped at 1, no MSAA.

## How the count works (a reviewer should check this)
- `countBudget` walks the visible scene graph. Each mesh, line or points object counts 1 draw, or 1 per geometry
  group when it has a material array. An InstancedMesh counts 1, or 0 when its count is 0. With shadows on, each
  shadow caster adds 1 draw per directional/spot light and 6 per point light.
- There is no frustum culling, so the count is an upper bound. renderer info can only read lower.
- Texture bytes use RGBA8: w*h*4 per level, with the full mip chain when generateMipmaps is set, plus each shadow
  map at w*h*4. Each texture counts once, across every material slot.
- An 8192^2 art drop with mips is 341.33 MB, and the test confirms the Tower then FAILs the budget.

## Fly-in
4 s, cubic ease-in-out, Catmull-Rom path through 6 points: outside the facade at (40, 30, 160), then through the
2 m gap between mullions at x = 0, ending at a seat view of the war table at (0, 1.7, 6). The 60 fps test gives
exactly 240 frames. Peak speed is 2.63 m/frame mid-air and 0.18 m/frame within 2 m of the glass; the camera
crosses the glass at (0.00, 2.03, 9.99). One dt is capped at 0.1 s, so a hitch can't jump the camera. Reduced
motion starts at the end pose.

## UNRUN / NO DATA
- No browser and no GPU on this box, so nothing was rendered. Frame times, real renderer info counts and GPU
  memory are NO DATA. All counts come from the three.js scene graph in Node.
- The geometry is blockout only. Phantom art, the Tower tab shell hook and the real heartbeat feed are not wired.
- The 20 ms frames in the D3 wiring test are synthetic.
