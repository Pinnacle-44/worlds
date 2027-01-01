// test_tower_world.mjs (D9) - node test_tower_world.mjs. Real three.js r186 scene graph in Node, no GPU, no browser.
// Prints the draw/texture counts for high and low. Pins the vendored three.js by sha256 before anything runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const VENDOR = join(HERE, 'vendor', 'three-0.186.1');
const PINS = { 'three.module.js': '9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea',
  'three.core.js': '9edde002b066a9a05676a6127f67735b62baf399bdea529f2f7e31657da769e6' };
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
for (const [f, h] of Object.entries(PINS)) if (sha(join(VENDOR, f)) !== h) throw new Error('three.js pin mismatch: ' + f);
const THREE = await import(join(VENDOR, 'three.module.js'));
const W = await import(join(HERE, 'tower_world.js'));
const D3 = process.env.D3_DIR || join(HERE, '..', '..', 'vision_d3', 'frame_budget');
const MB = 1048576;

const fmt = (q, b) => `COUNTS ${q}: draws ${b.draws} (main ${b.mainDraws} + shadow ${b.shadowDraws}) /150, ` +
  `textures ${b.textures}, texture bytes ${b.textureBytes} = ${b.textureMB.toFixed(3)} MB /256, ${b.verdict}`;
const pick = (b) => [b.draws, b.mainDraws, b.shadowDraws, b.textures, b.textureBytes, b.verdict];

test('three.js r186 pinned', () => assert.equal(THREE.REVISION, '186'));

test('high budget: counts printed and pinned', () => {
  const b = W.createTower(THREE).budget();
  console.log(fmt('high', b));
  assert.deepEqual(pick(b), [17, 14, 3, 4, 50331644, 'PASS']);
});

test('low fallback: counts printed, below high on every bar', () => {
  const hi = W.createTower(THREE).budget(), lo = W.createTower(THREE, { quality: 'low' }).budget();
  console.log(fmt('low', lo));
  assert.deepEqual(pick(lo), [13, 13, 0, 3, 2097148, 'PASS']);
  assert(lo.draws < hi.draws && lo.textures < hi.textures && lo.textureBytes < hi.textureBytes);
});

test('runtime switch matches a fresh build both ways', () => {
  const t = W.createTower(THREE);
  let freed = 0;
  t.scene.traverse((o) => { if (o.material && o.material.map) o.material.map.addEventListener('dispose', () => freed++); });
  t.setQuality('low');
  assert.equal(freed, 3); // the high placeholders go back to the GPU, not leak
  assert.deepEqual(pick(t.budget()), pick(W.createTower(THREE, { quality: 'low' }).budget()));
  t.setQuality('high');
  assert.deepEqual(pick(t.budget()), pick(W.createTower(THREE).budget()));
  assert.throws(() => t.setQuality('ultra'));
});

function meshes(n, tex) {
  const s = new THREE.Scene(), g = new THREE.BoxGeometry(), m = new THREE.MeshBasicMaterial({ map: tex || null });
  for (let i = 0; i < n; i++) s.add(new THREE.Mesh(g, m));
  return s;
}
const fakeTex = (w, h) => { const t = new THREE.Texture(); t.image = { width: w, height: h }; t.generateMipmaps = false; return t; };

test('gate: 149 draws pass, 150 fail; 256 MB fails, just under passes', () => {
  assert.equal(W.countBudget(meshes(149)).verdict, 'PASS');
  assert.deepEqual(W.countBudget(meshes(150)).reasons, ['draws 150 >= 150']);
  assert.equal(W.countBudget(meshes(1, fakeTex(8192, 8192))).verdict, 'FAIL');
  assert.equal(W.countBudget(meshes(1, fakeTex(8192, 8191))).verdict, 'PASS');
});

test('gate: oversize Phantom art fails the Tower, hidden objects and empty instances are not counted', () => {
  const big = fakeTex(8192, 8192);
  big.generateMipmaps = true;
  const b = W.createTower(THREE, { art: { screens: big } }).budget();
  assert.equal(b.verdict, 'FAIL');
  assert.match(b.reasons[0], /^texture MB 3\d\d\.\d\d >= 256$/);
  const s = meshes(3);
  s.children[0].visible = false;
  s.add(new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 0));
  assert.equal(W.countBudget(s).draws, 2);
});

test('multi-material groups cost one draw each; every texture slot is counted once', () => {
  const s = new THREE.Scene(), a = fakeTex(4, 4), e = fakeTex(2, 2);
  s.add(new THREE.Mesh(new THREE.BoxGeometry(), [new THREE.MeshBasicMaterial({ map: a }), new THREE.MeshStandardMaterial({ map: a, emissiveMap: e })]));
  const b = W.countBudget(s);
  assert.deepEqual([b.draws, b.textures, b.textureBytes], [6, 2, 64 + 16]);
});

test('shadow pass counted only when shadows are on', () => {
  const s = meshes(4);
  s.children.forEach((m) => { m.castShadow = true; });
  const l = new THREE.PointLight();
  l.castShadow = true;
  l.shadow.mapSize.set(512, 512);
  s.add(l);
  assert.equal(W.countBudget(s).draws, 4);
  const b = W.countBudget(s, { shadows: true });
  assert.deepEqual([b.draws, b.shadowDraws, b.textures, b.textureBytes], [28, 24, 1, 512 * 512 * 4]);
});

test('textureBytes: RGBA8, full mip chain', () => {
  const t = (w, h, mip) => { const x = fakeTex(w, h); x.generateMipmaps = mip; return W.textureBytes(x); };
  assert.deepEqual([t(1, 1, true), t(2, 2, true), t(4, 1, true), t(4, 4, false)], [4, 20, 28, 64]);
  assert.equal(W.textureBytes(new THREE.Texture()), 0);
});

test('fly-in: outside -> through the mullion gap -> seat, exactly 4 s at 60 fps', () => {
  const t = W.createTower(THREE), f = t.fly, cam = t.camera.position, { x: X, z: Z, h: H } = W.ROOM;
  assert(cam.distanceTo(f.start()) < 1e-9 && cam.z > Z + 100);
  let prev = cam.clone(), maxStep = 0, nearStep = 0, crossed = null, frames = 0;
  while (!f.done()) {
    f.update(1 / 60);
    frames++;
    maxStep = Math.max(maxStep, cam.distanceTo(prev));
    if (cam.z < Z + 2) nearStep = Math.max(nearStep, cam.distanceTo(prev));
    if (prev.z >= Z && cam.z < Z) crossed = cam.clone();
    if (cam.z < Z) assert(Math.abs(cam.x) < X - 0.5 && cam.y > 0.5 && cam.y < H - 0.5, 'inside room ' + cam.toArray());
    prev = cam.clone();
  }
  assert.equal(frames, 240);
  assert(cam.distanceTo(f.end()) < 1e-9);
  assert(crossed && Math.min(...W.MULLION_X.map((x) => Math.abs(crossed.x - x))) > 0.45);
  assert(crossed.y > 0.5 && crossed.y < H - 0.5);
  console.log(`FLYIN frames ${frames}, max step ${maxStep.toFixed(3)} m, max step within 2 m of glass ${nearStep.toFixed(3)} m, window crossing ${crossed.toArray().map((v) => v.toFixed(2))}`);
  assert(maxStep < 3 && nearStep < 0.25, [maxStep, nearStep]);
});

test('fly-in: hitches clamp to 0.1 s, junk dt ignored, reduced motion and skip land on the seat', () => {
  const f = W.createTower(THREE).fly;
  assert.equal(f.update(5), 0.1 / W.FLY_IN_SECONDS);
  for (const dt of [NaN, -1, Infinity, '1', undefined]) f.update(dt);
  assert.equal(f.progress(), 0.1 / W.FLY_IN_SECONDS);
  assert.equal(f.skip(), 1);
  const r = W.createTower(THREE, { reducedMotion: true });
  assert(r.fly.done() && r.camera.position.distanceTo(r.fly.end()) < 1e-9);
  assert.deepEqual([W.ease(-1), W.ease(0), W.ease(0.5), W.ease(1), W.ease(2)], [0, 0, 0.5, 1, 1]);
});

test('start quality and renderer settings', () => {
  assert.deepEqual([undefined, {}, { webgl: false }, { webgl: 'yes' }, { webgl: true, lowPower: true }, { webgl: true }]
    .map(W.chooseQuality), ['2d', '2d', '2d', '2d', 'low', 'high']);
  assert.deepEqual(W.rendererSettings('low'), { antialias: false, pixelRatioMax: 1, shadows: false });
  assert.deepEqual(W.rendererSettings('high'), { antialias: true, pixelRatioMax: 2, shadows: true });
  assert.throws(() => W.rendererSettings('2d'));
});

test('windows follow the heartbeat only; missing or anything but "ok" is STALE', () => {
  const t = W.createTower(THREE);
  assert.equal(t.state().windows, 'HEARTBEAT STALE');
  assert.deepEqual([{ status: 'ok' }, { status: 'OK' }, { status: 'stale' }, null, { status: 'ok' }].map(t.setHeartbeat),
    ['LIT', 'HEARTBEAT STALE', 'HEARTBEAT STALE', 'HEARTBEAT STALE', 'LIT']);
});

test('dispose frees owned GPU objects, never caller art', () => {
  const art = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  let artFreed = 0, freed = 0;
  art.addEventListener('dispose', () => artFreed++);
  const t = W.createTower(THREE, { art: { floor: art } });
  t.scene.traverse((o) => { if (o.material && o.material.map && o.material.map !== art) o.material.map.addEventListener('dispose', () => freed++); });
  assert.deepEqual(t.dispose(), { geometries: 14, materials: 11, textures: 2 });
  assert.deepEqual([freed, artFreed], [2, 0]);
});

test('D3 frame_budget wiring: slow p95 flips the Tower to its low fallback', { skip: !existsSync(join(D3, 'quality_toggle.js')) && 'UNRUN: D3 not found' }, () => {
  const req = createRequire(import.meta.url), FB = req(join(D3, 'quality_toggle.js'));
  const budgets = JSON.parse(readFileSync(join(D3, 'tab_budgets.json'), 'utf8')), b = FB.budgetFor(budgets, 'tower');
  assert.deepEqual([b.draws_max_exclusive, b.texture_mb_max_exclusive], [W.TOWER_BUDGET.draws_max_exclusive, W.TOWER_BUDGET.texture_mb_max_exclusive]);
  const t = W.createTower(THREE), tog = FB.createToggle(b, (q) => t.setQuality(q));
  for (let i = 0; i < b.window_frames; i++) { const c = t.budget(); tog.sample(20, c.draws, c.textureBytes); }
  const s = tog.status();
  assert.deepEqual([t.quality(), s.quality, s.bars.draw_calls, s.bars.texture_mb, s.max_draws], ['low', 'low', true, true, 17]);
  assert.equal(t.budget().draws, 13);
  console.log(`D3 WIRE tower: p95 ${s.p95_ms} ms > ${b.p95_ms_max} -> low; draws ${s.max_draws} -> ${t.budget().draws}, peak ${s.peak_texture_mb.toFixed(3)} MB`);
});
