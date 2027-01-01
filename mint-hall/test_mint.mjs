// test_mint.mjs (D19) - node --test test_mint.mjs. Real three.js r186 scene graph in Node, no GPU, no browser.
// D16's checks run over the Mint hall (counts printed and pinned, low fallback, runtime switch, art gate, shadow caster,
// heartbeat, dispose, fly-in clamps, D3 wiring, clearance walk), plus what is new here: doors that move during the
// fly-in (the walk re-measures the leaves every frame), the D17 row 6 noon discovery at +0 draws, and the D18 sound
// hooks driven through the real world_sound engine (muted, so no AudioContext) and through a recording stub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const VENDOR = join(HERE, 'vendor', 'three-0.186.1');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const PINS = { [join(VENDOR, 'three.module.js')]: '9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea',
  [join(VENDOR, 'three.core.js')]: '9edde002b066a9a05676a6127f67735b62baf399bdea529f2f7e31657da769e6',
  [join(HERE, 'place_core.js')]: 'b94a089524f13fdffcaa5ea474c07bbc8120e28fb4dc3c6fcd69733ea502bfdc', // D16, unchanged
  [join(HERE, 'ref', 'discoveries.55f4d5fa.json')]: '55f4d5fa13150a7ff53beb7f78cb12e085337883314be708940448bd6f759264',
  [join(HERE, 'ref', 'sound_table.9a918f68.json')]: '9a918f687faec029cc9b7148fe9e2aab9fd7b0836a9156167dc59fae3a4624f6' };
for (const [f, h] of Object.entries(PINS)) if (sha(f) !== h) throw new Error('pin mismatch: ' + f);
const THREE = await import(join(VENDOR, 'three.module.js'));
const C = await import(join(HERE, 'place_core.js'));
const M = await import(join(HERE, 'mint_world.js'));
const D3 = process.env.D3_DIR || join(HERE, '..', '..', 'vision_d3', 'frame_budget');
const D18 = process.env.D18_DIR || join(HERE, '..', '..', 'vision_d18', 'world_sound');
const DISC = JSON.parse(readFileSync(join(HERE, 'ref', 'discoveries.55f4d5fa.json'), 'utf8'));
const TABLE = JSON.parse(readFileSync(join(HERE, 'ref', 'sound_table.9a918f68.json'), 'utf8'));
const HAVE_D18 = existsSync(join(D18, 'world_sound.js')) && existsSync(join(D18, 'bank', 'manifest.json'));

// Pinned counts: [draws, main, shadow, textures, texture bytes, verdict]
const PIN = { high: [34, 24, 10, 4, 50331644, 'PASS'], low: [19, 19, 0, 3, 2097148, 'PASS'], dispose: { geometries: 24, materials: 12, textures: 3 } };
const fmt = (q, b) => `COUNTS mint ${q}: draws ${b.draws} (main ${b.mainDraws} + shadow ${b.shadowDraws}) /150, ` +
  `textures ${b.textures}, texture bytes ${b.textureBytes} = ${b.textureMB.toFixed(3)} MB /256, ${b.verdict}`;
const pick = (b) => [b.draws, b.mainDraws, b.shadowDraws, b.textures, b.textureBytes, b.verdict];
const matByName = (scene, name) => { let hit = null; scene.traverse((o) => { if (o.material && o.material.name === name) hit = o.material; }); return hit; };
const lights = (scene, type) => { const out = []; scene.traverse((o) => { if (o.type === type) out.push(o); }); return out; };
function onTextureDispose(scene, skip, fn) {
  const seen = new Set();
  scene.traverse((o) => { const m = o.material && o.material.map; if (m && m !== skip && !seen.has(m)) { seen.add(m); m.addEventListener('dispose', fn); } });
  return seen.size;
}

// World-space boxes of every visible solid mesh, one per instance (rotations become their AABB). userData.solid
// false (the oculus light shaft) is not a solid. Each box keeps the mesh it came from.
function solids(scene) {
  scene.updateMatrixWorld(true);
  const out = [], m = new THREE.Matrix4();
  scene.traverseVisible((o) => {
    if (!o.isMesh || o.userData.solid === false) return;
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); out.push({ o, b: bb.clone().applyMatrix4(m).applyMatrix4(o.matrixWorld) }); }
    else out.push({ o, b: bb.clone().applyMatrix4(o.matrixWorld) });
  });
  return out;
}
const leafMeshes = (scene) => { const out = []; scene.traverse((o) => { if (o.isMesh && o.parent && o.parent.isGroup && o.parent !== scene && o.material.name === 'steel' && !o.isInstancedMesh) out.push(o); }); return out; };

test('three.js r186 and D16 place_core.js pinned by sha256', () => assert.equal(THREE.REVISION, '186'));

test('high budget: counts printed and pinned', () => {
  const b = M.create(THREE).budget();
  console.log(fmt('high', b));
  assert.equal(b.slug, 'mint');
  assert.deepEqual(pick(b), PIN.high);
});

test('low fallback: counts printed, below high on every bar', () => {
  const hi = M.create(THREE).budget(), lo = M.create(THREE, { quality: 'low' }).budget();
  console.log(fmt('low', lo));
  assert.deepEqual(pick(lo), PIN.low);
  assert(lo.draws < hi.draws && lo.textures < hi.textures && lo.textureBytes < hi.textureBytes);
});

test('runtime switch matches a fresh build both ways; high placeholders are freed', () => {
  const t = M.create(THREE);
  let freed = 0;
  assert.equal(onTextureDispose(t.scene, null, () => freed++), M.ART_SLOTS.length);
  t.setQuality('low');
  assert.equal(freed, M.ART_SLOTS.length);
  assert.deepEqual(pick(t.budget()), pick(M.create(THREE, { quality: 'low' }).budget()));
  t.setQuality('high');
  assert.deepEqual(pick(t.budget()), pick(M.create(THREE).budget()));
  assert.throws(() => t.setQuality('ultra'));
});

test('gate: oversize Phantom art on the ledger board fails the place', () => {
  const big = new THREE.Texture();
  big.image = { width: 8192, height: 8192 };
  big.generateMipmaps = true;
  const b = M.create(THREE, { art: { board: big } }).budget();
  assert.equal(b.verdict, 'FAIL');
  assert.match(b.reasons[0], /^texture MB 3\d\d\.\d\d >= 256$/);
});

test('start quality and renderer settings', () => {
  assert.deepEqual([undefined, {}, { webgl: false }, { webgl: 'yes' }, { webgl: true, lowPower: true }, { webgl: true }]
    .map(M.chooseQuality), ['2d', '2d', '2d', '2d', 'low', 'high']);
  assert.deepEqual(M.rendererSettings('low'), { antialias: false, pixelRatioMax: 1, shadows: false });
  assert.deepEqual(M.rendererSettings('high'), { antialias: true, pixelRatioMax: 2, shadows: true });
  assert.throws(() => M.rendererSettings('2d'));
  const t = M.create(THREE, { quality: 'low' });
  assert.deepEqual([t.quality(), t.renderer().shadows, t.budget().shadowDraws], ['low', false, 0]);
  assert.equal(M.countBudget(new THREE.Scene()).slug, 'mint');
});

test('the one shadow caster is the oculus sun aimed at the press: on at high (2048), off at low', () => {
  const casters = (t) => { const out = []; t.scene.traverse((o) => { if (o.isLight && o.castShadow) out.push(o); }); return out; };
  const t = M.create(THREE), on = casters(t);
  assert.equal(on.length, 1);
  assert.equal(on[0].type, 'SpotLight');
  assert.deepEqual([on[0].shadow.mapSize.x, on[0].position.x, on[0].position.z, on[0].target.position.z], [2048, 0, M.PRESS.z, M.PRESS.z]);
  assert(on[0].position.y > M.ROOM.h, 'above the roof, shining through the oculus');
  t.setQuality('low');
  assert.equal(casters(t).length, 0);
  assert.equal(casters(M.create(THREE, { quality: 'low' })).length, 0);
  t.setQuality('high');
  assert.equal(casters(t).length, 1);
});

test('signal follows the heartbeat only: the die lamp and the hall lamps light for an exact "ok"', () => {
  const t = M.create(THREE), glow = matByName(t.scene, 'glow'), lamps = lights(t.scene, 'PointLight');
  assert.equal(lamps.length, 2);
  assert.deepEqual([t.state().signal, glow.emissive.getHex(), lamps.map((l) => l.intensity)], ['HEARTBEAT STALE', 0, [0, 0]]);
  assert.deepEqual([{ status: 'ok' }, { status: 'OK' }, { status: 'stale' }, null, { status: 'ok' }].map(t.setHeartbeat),
    ['LIT', 'HEARTBEAT STALE', 'HEARTBEAT STALE', 'HEARTBEAT STALE', 'LIT']);
  assert.notEqual(glow.emissive.getHex(), 0);
  assert(lamps.every((l) => l.intensity > 0));
  t.setHeartbeat({ status: 'down' });
  assert.deepEqual([t.state().signal, glow.emissive.getHex(), lamps.map((l) => l.intensity)], ['HEARTBEAT STALE', 0, [0, 0]]);
  assert.equal(M.create(THREE, { heartbeat: { status: 'ok' } }).state().signal, 'LIT');
});

test('dispose frees owned GPU objects, never caller art', () => {
  const art = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  let artFreed = 0, freed = 0;
  art.addEventListener('dispose', () => artFreed++);
  const t = M.create(THREE, { art: { floor: art } });
  assert.equal(onTextureDispose(t.scene, art, () => freed++), M.ART_SLOTS.length - 1);
  assert.deepEqual(t.dispose(), { ...PIN.dispose, textures: 2 });
  assert.deepEqual([freed, artFreed], [M.ART_SLOTS.length - 1, 0]);
  assert.deepEqual(M.create(THREE).dispose(), PIN.dispose);
});

test('fly-in: hitches clamp to 0.1 s, junk dt ignored, reduced motion and skip land on the end pose with the doors open', () => {
  const t = M.create(THREE), f = t.fly;
  assert.equal(t.state().door, 0);
  assert.equal(f.update(5), 0.1 / M.FLY_IN_SECONDS);
  for (const dt of [NaN, -1, Infinity, '1', undefined]) f.update(dt);
  assert.equal(f.progress(), 0.1 / M.FLY_IN_SECONDS);
  assert.equal(t.state().door, 0); // 0.1 s < the 0.2 s the leaves wait
  assert.equal(f.skip(), 1);
  assert.deepEqual([t.state().door, f.done()], [1, true]);
  const r = M.create(THREE, { reducedMotion: true });
  assert(r.fly.done() && r.camera.position.distanceTo(r.fly.end()) < 1e-9);
  assert.equal(r.state().door, 1);
  assert.deepEqual([M.doorOpenAt(0), M.doorOpenAt(0.2), M.doorOpenAt(0.9), M.doorOpenAt(1.6), M.doorOpenAt(9)].map((v) => +v.toFixed(12)), [0, 0, 0.5, 1, 1]);
});

test('D3 frame_budget wiring: slow p95 flips the Mint to its low fallback', { skip: !existsSync(join(D3, 'quality_toggle.js')) && 'UNRUN: D3 not found' }, () => {
  const req = createRequire(import.meta.url), FB = req(join(D3, 'quality_toggle.js'));
  const budgets = JSON.parse(readFileSync(join(D3, 'tab_budgets.json'), 'utf8')), b = FB.budgetFor(budgets, 'mint');
  assert.deepEqual([b.draws_max_exclusive, b.texture_mb_max_exclusive, b.sealed], [M.BUDGET.draws_max_exclusive, M.BUDGET.texture_mb_max_exclusive, false]);
  const t = M.create(THREE), tog = FB.createToggle(b, (q) => t.setQuality(q));
  for (let i = 0; i < b.window_frames; i++) { const c = t.budget(); tog.sample(20, c.draws, c.textureBytes); }
  const s = tog.status();
  assert.deepEqual([t.quality(), s.quality, s.bars.draw_calls, s.bars.texture_mb, s.max_draws], ['low', 'low', true, true, PIN.high[0]]);
  assert.equal(t.budget().draws, PIN.low[0]);
  console.log(`D3 WIRE mint: p95 ${s.p95_ms} ms > ${b.p95_ms_max} -> low; draws ${s.max_draws} -> ${t.budget().draws}, peak ${s.peak_texture_mb.toFixed(3)} MB`);
});

// Walks the fly-in at 60 fps on the high build. The static solids are measured once; the two door leaves are
// re-measured every frame because they swing while the camera approaches.
function walk(t, o) {
  o = o || {};
  const f = t.fly, cam = t.camera.position, all = solids(t.scene), leaves = new Set(leafMeshes(t.scene));
  const fixed = all.filter((s) => !leaves.has(s.o)).map((s) => s.b);
  assert.equal(leaves.size, 2);
  let prev = cam.clone(), maxStep = 0, nearStep = 0, crossed = null, frames = 0, minClear = Infinity, where = null, leafMin = Infinity, doorAt3m = null, fail = null;
  const ZP = M.ROOM.z + M.WALL_T / 2;
  while (!f.done()) {
    f.update(1 / 60);
    frames++;
    t.scene.updateMatrixWorld(true);
    const lb = [...leaves].map((m) => new THREE.Box3().setFromObject(m));
    const step = cam.distanceTo(prev);
    maxStep = Math.max(maxStep, step);
    if (Math.abs(cam.z - ZP) < 2) nearStep = Math.max(nearStep, step);
    if (prev.z >= ZP && cam.z < ZP) crossed = cam.clone();
    if (doorAt3m === null && cam.z < ZP + 3) doorAt3m = t.state().door;
    if (cam.z < M.ROOM.z) assert(Math.abs(cam.x) < M.ROOM.x - 1 && cam.y > 1 && cam.y < M.ROOM.h - 1, 'inside hall ' + cam.toArray());
    let d = Infinity;
    for (const b of fixed) d = Math.min(d, b.distanceToPoint(cam));
    for (const b of lb) { const x = b.distanceToPoint(cam); leafMin = Math.min(leafMin, x); d = Math.min(d, x); }
    if (d < minClear) { minClear = d; where = cam.clone(); }
    if (d < 0.15 && !fail) fail = `camera ${d.toFixed(3)} m from a solid at frame ${frames}, ${cam.toArray().map((v) => v.toFixed(2))}`;
    prev = cam.clone();
  }
  if (!o.allowFail) assert(!fail, fail);
  return { crossed, minClear, where, maxStep, nearStep, frames, leafMin, doorAt3m, solids: all.length, fail, cam };
}

test('fly-in: forecourt -> steel doors -> nave -> press, exactly 5 s at 60 fps, 15 cm clear of every solid, moving leaves included', () => {
  const t = M.create(THREE), r = walk(t);
  assert.equal(r.frames, M.FLY_IN_SECONDS * 60);
  assert(r.cam.distanceTo(t.fly.end()) < 1e-9);
  assert(r.crossed, 'never crossed the door plane');
  assert(Math.abs(r.crossed.x) < M.DOOR.w / 2 - 1 && r.crossed.y > 1 && r.crossed.y < M.DOOR.h - 1, 'through the door opening ' + r.crossed.toArray());
  assert.equal(r.doorAt3m, 1, 'the leaves are fully open before the camera is within 3 m of the door plane');
  // a 4 m by 6 m opening: its own bar, between the Bunker's 1.6 m door (0.15) and the Tower's 24 m facade (0.25)
  assert(r.maxStep < 3 && r.nearStep < 0.2, [r.maxStep, r.nearStep]);
  const L = M.PATH[M.PATH.length - 1];
  assert(Math.hypot(L[0] - M.PRESS.x, L[2] - M.PRESS.z) > 4, 'stands back from the press');
  console.log(`FLYIN mint: frames ${r.frames}, solids ${r.solids}, max step ${r.maxStep.toFixed(3)} m, max step within 2 m of the door ${r.nearStep.toFixed(3)} m, ` +
    `door crossing ${r.crossed.toArray().map((v) => v.toFixed(2))}, min clearance ${r.minClear.toFixed(3)} m at ${r.where.toArray().map((v) => v.toFixed(2))}, ` +
    `closest leaf ${r.leafMin.toFixed(3)} m, doors open ${r.doorAt3m} at 3 m out`);
});

test('fly-in: the walk only passes when the doors really open (leaves held shut are caught)', () => {
  const t = M.create(THREE);
  const pivots = leafMeshes(t.scene).map((m) => m.parent);
  const upd = t.fly.update;
  t.fly.update = (dt) => { const r = upd(dt); pivots.forEach((p) => { p.rotation.y = 0; }); return r; };
  const r = walk(t, { allowFail: true });
  assert(r.fail && r.leafMin < 0.15, 'a shut door must block the walk');
  // and the open leaves lie against the opening's edges, outside the path
  const o = M.create(THREE, { reducedMotion: true });
  o.scene.updateMatrixWorld(true);
  for (const m of leafMeshes(o.scene)) {
    const b = new THREE.Box3().setFromObject(m);
    assert(Math.min(Math.abs(b.min.x), Math.abs(b.max.x)) >= M.DOOR.w / 2 - 0.11 && b.min.z >= M.ROOM.z + M.WALL_T, b);
  }
});

// ----------------------------------------------------------------- D17 row 6: coinfall-chime
const noon = { hour: 12.5, dayPart: 'day', hoursPastDawn: 6 };

test('D17 row 6 is the Mint noon discovery this place implements, carried verbatim', () => {
  const row = DISC.discoveries.find((r) => r.n === 6);
  assert.deepEqual([row['id'], row.place, row.trigger.kind, row.trigger.gate, row.trigger.how, row.reward.kind, row.reward.money, row.reward.access],
    [M.DISCOVERY['id'], M.DISCOVERY.place, 'time', [M.DISCOVERY.day_part], 'day, within the noon hour.', 'cosmetic', false, false]);
  assert.equal(row.see, 'a shaft from the oculus lands on the coining press.');
  assert.deepEqual([row.cost.draw_calls_added, row.cost.new_textures, row.cost.transient], [0, 0, false]);
  assert.equal(DISC.discoveries.filter((r) => r.place === 'mint').length, 1);
});

test('noon gate: day part "day", 12 <= hour < 13, camera inside the hall; anything else is closed', () => {
  const inside = new THREE.Vector3(0, 1.7, 0), out = new THREE.Vector3(0, 3, 30);
  const g = (c, p) => M.noonGate(c, p || inside);
  assert.deepEqual([g(noon), g({ hour: 12, dayPart: 'day' }), g({ hour: 12.999, dayPart: 'day' }), g({ hour: 13, dayPart: 'day' }),
    g({ hour: 11.99, dayPart: 'day' }), g({ hour: 12.5, dayPart: 'dusk' }), g({ hour: '12.5', dayPart: 'day' }), g({ hour: 'noon', dayPart: 'day' }),
    g(null), g({ dayPart: 'day' }), g(noon, out), g(noon, new THREE.Vector3(0, 11, 0)), M.noonGate(noon, null)],
  [true, true, true, false, false, false, true, false, false, false, false, false, false]);
});

test('discovery: fires once on entering the gate, re-arms when it closes; shaft and sun follow; +0 draws, +0 textures', () => {
  const t = M.create(THREE, { reducedMotion: true });
  assert.equal(t.clock({ hour: 11.5, dayPart: 'day' }), null);
  const before = pick(t.budget()), dim = t.shaft(); // measured with the gate closed: off-noon the shaft stays in the scene
  assert.deepEqual(before, PIN.high);
  const ev = t.clock(noon);
  assert.deepEqual(ev, { id: 'coinfall-chime', n: 6, position: M.CHIME_POS, hour: 12.5, hoursPastDawn: 6 });
  assert.equal(t.clock({ ...noon, hour: 12.9 }), null, 'once per noon');
  const lit = t.shaft();
  assert(lit.opacity > 4 * dim.opacity && lit.sun > dim.sun && lit.visible && dim.visible, [dim, lit]);
  assert.deepEqual(pick(t.budget()), before, 'the noon shaft is the existing light volume: no draw, no texture');
  assert.equal(t.state().noon, true);
  assert.equal(t.clock({ hour: 13.2, dayPart: 'day' }), null);
  assert.deepEqual([t.shaft().opacity, t.state().noon], [dim.opacity, false]);
  assert.notEqual(t.clock(noon), null, 're-armed for the next noon');
  // during the fly-in the camera is outside until it passes the doors: the chime waits for it
  const f = M.create(THREE);
  let firedAt = null, frame = 0;
  while (!f.fly.done()) { f.fly.update(1 / 60); frame++; if (f.clock(noon) && firedAt === null) firedAt = [frame, f.camera.position.z]; }
  assert(firedAt && firedAt[1] < M.ROOM.z && firedAt[1] > M.ROOM.z - 0.5, firedAt);
});

test('the shaft is a light volume: not a solid, no shadow, not in the decor (so it stays at low)', () => {
  const t = M.create(THREE, { quality: 'low' });
  let shaft = null;
  t.scene.traverse((o) => { if (o.material && o.material.name === 'shaft') shaft = o; });
  assert.deepEqual([shaft.userData.solid, shaft.castShadow, shaft.parent === t.scene, shaft.material.transparent, shaft.material.depthWrite], [false, false, true, true, false]);
  assert(Math.abs(shaft.position.z - M.PRESS.z) < 1e-9 && shaft.position.y > M.PRESS.top_y);
});

// ----------------------------------------------------------------- D18 sound hooks
function stub() {
  const calls = [];
  return { calls,
    attachFly: (fly, cam, o) => { calls.push(['attachFly', o.door]); return { update: (dt) => ({ dt }), detach: () => calls.push(['detach']) }; },
    door: (slug, action, pos) => { calls.push(['door', slug, action, pos]); return { cue: 'x' }; },
    discovery: (id, pos, c) => { calls.push(['discovery', id, pos, c]); return { id }; } };
}

test('sound hooks (stub): door cue once as the leaves start, chime once at noon; none on reduced motion or an early skip', () => {
  const t = M.create(THREE), e = stub(), s = t.attachSound(e);
  let doorFrame = null, frame = 0;
  while (!t.fly.done()) { frame++; t.fly.update(1 / 60); const o = s.update(1 / 60, noon); if (o.door && doorFrame === null) doorFrame = frame; }
  for (let i = 0; i < 30; i++) s.update(1 / 60, noon);
  assert.deepEqual(s.log(), ['door', 'chime']);
  assert.equal(doorFrame, 13, 'the first frame past 0.2 s');
  assert.deepEqual(e.calls.filter((c) => c[0] === 'door'), [['door', 'mint', 'open', M.DOOR_POS]]);
  assert.deepEqual(e.calls.filter((c) => c[0] === 'discovery'), [['discovery', 'coinfall-chime', M.CHIME_POS, { hour: 12.5, hoursPastDawn: 6 }]]);
  assert.deepEqual(e.calls[0], ['attachFly', M.DOOR_POS]);
  for (const mk of [() => M.create(THREE, { reducedMotion: true }), () => { const x = M.create(THREE); x.fly.update(0.1); x.fly.skip(); return x; }]) {
    const u = mk(), e2 = stub(), s2 = u.attachSound(e2);
    for (let i = 0; i < 20; i++) { u.fly.update(1 / 60); s2.update(1 / 60); }
    assert.deepEqual(s2.log(), []);
  }
  const k = M.create(THREE), e3 = stub(), s3 = k.attachSound(e3);
  k.fly.update(1 / 60); s3.update(1 / 60); k.fly.skip(); s3.update(1 / 60);
  assert.deepEqual(s3.log(), [], 'skip before the leaves move: jump cut, no door cue');
});

test('sound hooks against D18: mint door is steel, row 6 plays at the trigger; real world_sound engine (muted) routes them', { skip: !HAVE_D18 && 'UNRUN: D18 not found' }, async () => {
  assert.equal(sha(join(D18, 'world_sound.js')), '0e149c9aac28aa0e8f8b9ff58e8ababf59f10130671625f68133554385ac1ecc');
  assert.equal(sha(join(D18, 'sound_table.json')), PINS[join(HERE, 'ref', 'sound_table.9a918f68.json')]);
  const fam = TABLE.doors.find((d) => d.slug === 'mint');
  assert.deepEqual([fam.row, fam.family], [22, 'steel']);
  const row = TABLE.discoveries.find((r) => r['id'] === M.DISCOVERY['id']);
  assert.deepEqual([row.place, row.spatial], ['mint', 'at']);
  const WS = await import(join(D18, 'world_sound.js'));
  const manifest = JSON.parse(readFileSync(join(D18, 'bank', 'manifest.json'), 'utf8'));
  let opened = 0, fetched = 0;
  class NoAC { constructor() { opened++; throw new Error('muted engine opened a context'); } }
  const eng = WS.createWorldSound({ table: TABLE, manifest, AudioContext: NoAC, fetch: () => { fetched++; throw new Error('fetch'); }, canPlayType: () => 'probably', baseUrl: 'bank', log: () => {} });
  const t = M.create(THREE), s = t.attachSound(eng, { THREE });
  const outs = [];
  while (!t.fly.done()) { t.fly.update(1 / 60); outs.push(s.update(1 / 60, noon)); }
  outs.push(s.update(1 / 60, noon));
  const d = outs.find((o) => o.door).door, c = outs.find((o) => o.discovery).discovery, last = outs[outs.length - 1].fly;
  assert.deepEqual([d.cue, d.family, d.voice], ['door_steel_open', 'steel', null]);
  assert.deepEqual([c['id'], c.spatial, c.reason, c.played], ['coinfall-chime', 'at', 'muted', 0]);
  assert.equal(c.plays.filter((p) => p.cue === 'chime_hour').length, 6, 'one note per hour past dawn');
  assert.deepEqual([last.passed, last.arrived], [true, true]);
  const passFrame = outs.findIndex((o) => o.fly.passed) + 1;
  assert.deepEqual([opened, fetched, eng.voices()], [0, 0, 0]);
  console.log(`D18 HOOKS mint: door ${d.cue} (${d.family}), chime ${c.plays.length} plays (${c.plays.filter((p) => p.cue === 'chime_hour').length} chime_hour at 6 h past dawn), ` +
    `door pass frame ${passFrame}, arrive ${last.arrived}, muted engine opened ${opened} contexts, ${fetched} fetches`);
});
