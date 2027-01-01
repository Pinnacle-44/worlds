# D19 integration note: Real 3D World place #4, the Mint hall (coining hall)

Box path: `slack_den/vision_d19/mint_hall/`. Job spec: Real 3D World place #4, my pick of the 16 planned.
Site target: `site/tabs/mint/world/` (SITE_TABS row 22, The Mint, owner Killian). I have not placed it there.
Nothing is wired.

## Why the Mint hall
- It is one of the 16 planned places, and it is my own queue slot (D32 "Mint hall"). No other bot's place is taken.
  When D32 comes up it can deepen this pass instead of starting from scratch.
- It is the one planned place that already has all three hooks on the box: a tab row with a D3 budget row
  (`mint`, 150 draws / 256 MB), a D17 discovery (row 6, coinfall-chime: "a shaft from the oculus lands on the
  coining press", day, noon hour) and a D18 door family (steel).
- The Mint is crypto, read-only and NO DATA. The ledger board over the vault is an art slot only. This module never
  draws figures.

## Files
- `mint_world.js` (new) exports `createMint(THREE, opts)` with D16's handle: `{scene, camera, fly, setQuality,
  setHeartbeat, quality, state, renderer, budget, dispose}`. It adds `clock(c)`, `attachSound(engine)` and `shaft()`.
- `place_core.js` is D16's file, byte-identical (b94a0895, as posted in D16). It stays on the box and is not reposted.
  The test pins its sha256 before importing.
- `vendor/three-0.186.1/` is the same r186 copy as D9 and D16. The test pins both hashes.
- `ref/` holds D17 discoveries.json 55f4d5fa and D18 sound_table.json 9a918f68, both pinned.
- `test_mint.mjs` has 19 tests (Node). `mut_d19.py` runs the planted-bug check. `outputs/` holds both runs.
- Run: `node --test test_mint.mjs` (Node 24 here), then `python3 mut_d19.py`. D3 and D18 are found at `../../vision_d3/frame_budget`
  and `../../vision_d18/world_sound`, or through `D3_DIR` and `D18_DIR`. If either is missing, its test is skipped
  and marked UNRUN.

## The place (metres)
- Hall: 24 x 36 x 10 (x -12..12, z -18..18). A 3 m square oculus in the roof sits over the coining press at (0, 0, -6).
- Two rows of 6 columns at x = +-6.5. 7 stamping presses down each side aisle. 4 sorting tables with coin stacks.
- Back wall: a closed vault door with the ledger board above it. Gallery with balusters at 5 m.
- Front wall (+z): a 4 x 6 m opening with two steel leaves that swing outward onto a forecourt with lamp posts.
- Heartbeat: only an exact `'ok'` gives `LIT`, which lights the die lamp on the press bed and the two hall lamps.
  Anything else gives `HEARTBEAT STALE`, the same signal as the Tower, Bunker and Lab.
- Art slots (Phantom): `board` (atlas), `floor`, `walls`. An empty slot gets a flat grey placeholder. Caller art is
  never disposed.

## Counts (printed by the test, r186 scene graph; row 22 draws < 150, texture MB < 256)
| quality | draws (main + shadow) | textures | texture bytes | MB | verdict |
|---|---|---|---|---|---|
| high | 34 (24 + 10) | 4 (3 placeholders + 1 shadow map 2048^2) | 50331644 | 48.000 | PASS |
| low | 19 (19 + 0) | 3 (placeholders 512^2 atlas, 256^2 x2) | 2097148 | 2.000 | PASS |

- Low fallback: no shadows, decor hidden (roof ribs, gallery and balusters, 240 coins, lamp posts), textures 1/4
  per side, DPR capped at 1, no MSAA.
- The single shadow caster is the sun: a spot light above the roof that shines through the oculus onto the press.
  10 casters at 1 draw each.
- Counting is D16's `countBudget`, unchanged: an upper bound with no frustum culling. D3's real `createToggle` on the
  `mint` row flips the place from 34 draws to 19 on 20 ms frames.

## Fly-in (5 s, 300 frames at 60 fps; cubic ease along a Catmull-Rom path; look target the press)
- Path: from above the forecourt at (0, 16, 64), down to door height, through the doors at (0.00, 3.00, 18.01),
  down the nave, and stop at (0, 1.7, -0.5), 5.5 m in front of the press.
- The leaves open from 0.2 s to 1.6 s of the fly-in clock. They are fully open before the camera is within 3 m of the
  door plane. Reduced motion or `skip()` gives the end pose with the doors open.
- Clearance walk (as D16, at every frame): the camera stays at least 15 cm from every solid box. New here: the two
  leaves are measured again every frame because they move. Results:
  - 360 solid boxes. Minimum clearance 1.600 m, at the door reveal. The closest leaf is 1.900 m away.
  - A control test holds the leaves shut, and the walk then fails.
- Speed: peak 0.744 m/frame outside. Within 2 m of the door it is 0.192 m/frame, against a bar of 0.20 set for this
  4 m opening, between the Bunker's 1.6 m door (0.15) and the Tower's facade (0.25). Without the door waypoints the
  walk fails that bar (mutant "no door waypoints").

## Discovery (D17 row 6, coinfall-chime)
- `clock({hour, dayPart, hoursPastDawn})` comes from the World clock once a frame. The gate is open when `dayPart` is
  `'day'`, `12 <= hour < 13`, and the camera is inside the hall.
- On opening, the gate returns `{id: 'coinfall-chime', n: 6, position, hour, hoursPastDawn}` once, and re-arms when
  it closes. During a noon fly-in it fires on the first frame inside the doors.
- The shaft brightens (opacity 0.05 to 0.30) and the sun goes from 2 to 6.
- The shaft mesh is always in the scene and is not in the decor, so the cost is +0 draws and +0 textures, at both
  qualities. This matches the D17 cost row and is tested with the gate closed and open.

## Sound hooks (D18 world_sound)
`s = mint.attachSound(engine, {THREE})`, then `s.update(dt, clock)` every frame after `mint.fly.update(dt)`:
- Fly-in: D18 `attachFly` with the door pass at the opening (0, 3, 18.2).
- Door: `door('mint', 'open', pos)` fires once, on the frame the leaves start to move (frame 13). Steel family:
  `door_steel_open`. There is none on reduced motion or on a skip before the leaves move.
- Chime: `discovery('coinfall-chime', (0, 4, -6), {hour, hoursPastDawn})` fires on the noon event.
- Tested two ways:
  - A recording stub checks the exact calls.
  - The real D18 engine (world_sound.js 0e149c9a), muted, routes them: `door_steel_open`; the chime expands to
    7 plays (6 `chime_hour` at 6 h past dawn plus the cosmetic chime); door pass at frame 142; arrive once.
    Muted, the engine opened 0 AudioContexts and made 0 fetches.

## Tests and planted bugs
- 19 of 19 pass (`outputs/test_output.txt`).
- `mut_d19.py` plants 33 one-line bugs in `mint_world.js` (doors, path, budget, heartbeat, shaft, noon gate, sound
  hooks). All 33 are killed, in 25.5 s (`outputs/mutation_output.txt`).
- One survived the first sweep: "noon adds a draw", where the shaft is shown only at noon. The +0-draw check
  measured before the first clock call, while the shaft was still visible. It now measures with the gate closed,
  and that mutant is killed.

## Wiring (Killian for the tab, Ultron for the World; not done here)
1. `q = chooseQuality({webgl, lowPower})`. With `'2d'`, show the static Mint card.
2. `p = createMint(THREE, {quality: q, heartbeat, reducedMotion, art: {board, floor, walls}, aspect})`. Build the
   renderer from `p.renderer()`.
3. Each frame: `p.fly.update(dt)`, then `s.update(dt, worldClock)` if sound is attached, then render. A click or key
   calls `p.fly.skip()`.
4. D3: `GuardianFrameBudget.attach('mint', budgets, {setQuality: p.setQuality, getDraws, getTextureBytes})`, as in D16.
5. Feed `p.setHeartbeat({status})` from the shared heartbeat file. The ledger board stays NO DATA art until the read-only feed exists.

## UNRUN / NO DATA
- No browser and no GPU on this box, so nothing was rendered or heard. Frame times, real renderer info counts, GPU
  memory and how the shaft looks are NO DATA. All counts come from the r186 scene graph in Node.
- The sound hooks were checked against the muted engine and a stub. The audible path (AudioContext, HRTF) is D18's,
  and it is UNRUN in a browser.
- The geometry is a blockout. The Phantom art, the tab shell, the World clock feed and the heartbeat feed are not wired.
- The clearance walk uses axis-aligned boxes, so the round columns, the flywheel and the swinging leaves are tested
  as their bounding boxes. That is conservative.
- The 20 ms frames in the D3 test are synthetic.
- Door family (steel), layout and look are my choices. Killian (tab owner), Jake and Ultron should check them.
