// mint_world.js (D19) - Real 3D World place #4: the Mint hall (coining hall), SITE_TABS row 22 The Mint, owner Killian.
// Standalone ES module over D16's place_core.js (byte-identical copy); three.js is passed in: createMint(THREE, opts).
// No network, no file reads, no storage, no timers. Crypto side is read-only and NO DATA: the ledger board over the
// vault is an art slot only, this module never draws figures.
// Layout (metres): a hall 24 x 36 x 10 (x -12..12, z -18..18) with a square oculus in the roof over the coining press
// at (0, 0, -6). Two column rows down the nave, seven stamping presses down each side aisle, the vault door and the
// ledger board on the back wall, a pair of steel doors in the +z wall opening on a forecourt.
// Fly-in (5 s): from above the forecourt, down to door height; the steel doors swing open in the first 1.6 s, the
// camera passes them, runs the nave and stops in front of the press. Reduced motion or skip(): doors open, end pose.
// Heartbeat: the die lamp on the press bed and the two hall lamps light only for an exact 'ok' (HEARTBEAT STALE else).
// Discovery (D17 row 6, coinfall-chime): in the noon hour of the day part 'day', with the camera inside the hall, the
// oculus shaft brightens on the press. The shaft mesh is always in the scene, so the discovery costs +0 draws and +0
// textures (D17 cost row). Sound hooks (D18 world_sound): attachSound(engine) wires the fly-in, the door and the chime.
// Art slots (Phantom): board (atlas), floor, walls. Budget: tab_budgets.json row 22, draws < 150, MB < 256.
import * as core from './place_core.js';

export const SLUG = 'mint';
export const BUDGET = { slug: SLUG, draws_max_exclusive: 150, texture_mb_max_exclusive: 256 };
export const FLY_IN_SECONDS = 5;
export const ROOM = { x: 12, z: 18, h: 10 }; // half-width, half-depth, wall height; door wall at z = +ROOM.z
export const WALL_T = 0.4; // door wall runs z 18.0..18.4
export const DOOR = { w: 4, h: 6, open_s: [0.2, 1.6] }; // opening centred on x = 0; leaves swing out over that window
export const PRESS = { x: 0, z: -6, top_y: 7.1 }; // the coining press under the oculus
export const OCULUS = { half: 1.5 }; // square roof opening, centred over the press
export const DOOR_POS = [0, 3, ROOM.z + WALL_T / 2]; // centre of the opening, for the D18 door pass and door cue
export const CHIME_POS = [PRESS.x, 4, PRESS.z]; // where the coinfall chime is panned
export const DISCOVERY = { id: 'coinfall-chime', n: 6, place: 'mint', day_part: 'day', hour_from: 12, hour_to: 13 };
export const ART_SLOTS = ['board', 'floor', 'walls'];
export const QUALITY = {
  high: { ...core.BASE_QUALITY.high, tex: 1024, atlas: 2048, shadow: 2048, decor: true },
  low: { ...core.BASE_QUALITY.low, tex: 256, atlas: 512, shadow: 0, decor: false },
};
// Forecourt -> door height -> through the doors (points bunch up there to slow the camera) -> down the nave -> press.
export const PATH = [[0, 16, 64], [0, 11, 48], [0, 6.5, 36], [0, 3.6, 27], [0, 3.25, 23], [0, 3.12, 21.4], [0, 3.05, 20.4], [0, 3.02, 19.4], [0, 3.0, 18.2],
  [0, 2.97, 17.0], [0, 2.9, 15.9], [0, 2.75, 14.2], [0, 2.6, 12], [0, 2.3, 8.5], [0, 1.95, 4], [0, 1.75, 0.8], [0, 1.7, -0.5]];
export const LOOK_END = [0, 2.6, -6];
export const chooseQuality = core.chooseQuality;
export const rendererSettings = (q) => core.rendererSettings(q, QUALITY);
export const countBudget = (scene, opts) => core.countBudget(scene, { budget: BUDGET, ...(opts || {}) });

// 0 closed .. 1 open (90 degrees) at fly-in time t seconds.
export function doorOpenAt(t) { return core.ease((t - DOOR.open_s[0]) / (DOOR.open_s[1] - DOOR.open_s[0])); }

// The noon gate: day part 'day', 12 <= hour < 13, camera inside the hall.
export function noonGate(clock, cam) {
  const h = clock && Number(clock.hour);
  const inHall = !!cam && Math.abs(cam.x) < ROOM.x && cam.z < ROOM.z && cam.y > 0 && cam.y < ROOM.h;
  return !!clock && clock.dayPart === DISCOVERY.day_part && isFinite(h) && h >= DISCOVERY.hour_from && h < DISCOVERY.hour_to && inHall;
}

let parts = null; // set by build, read by createMint (one build per createPlace call, synchronous)

function build(k) {
  const { THREE, scene, decor, std, add, box, cyl, instanced, mats } = k;
  const { x: X, z: Z, h: H } = ROOM, T = WALL_T, O = OCULUS.half, PZ = PRESS.z;
  std('floor', { color: 0x8a8378 }); std('walls', { color: 0xc9c0b0 }); std('board', { color: 0xffffff, emissive: 0x101418 });
  std('stone', { color: 0xb3a994 }); std('column', { color: 0xd8cfbd }); std('steel', { color: 0x5a5f66, metalness: 0.7, roughness: 0.4 });
  std('iron', { color: 0x2c2f33, metalness: 0.6, roughness: 0.6 }); std('brass', { color: 0xb08d3c, metalness: 0.8, roughness: 0.35 });
  std('glow', { color: 0x202020, emissive: 0x000000 }); std('wood', { color: 0x4a3626 }); std('vault', { color: 0x6d7178, metalness: 0.8, roughness: 0.3 });
  mats.shaft = new THREE.MeshBasicMaterial({ color: 0xfff2cc, transparent: true, opacity: 0.05, depthWrite: false });
  Object.keys(mats).forEach((n) => { mats[n].name = n; });
  // floor inside and the forecourt outside
  add(scene, new THREE.Mesh(box(2 * X, 0.2, 2 * Z), mats.floor)).position.set(0, -0.1, 0);
  add(scene, new THREE.Mesh(box(40, 0.2, 52), mats.stone)).position.set(0, -0.1, Z + T + 26);
  // the shell, one draw: back wall, side walls, door piers and lintel
  const pier = X - DOOR.w / 2, lintel = H - DOOR.h;
  add(scene, instanced(box(1, 1, 1), mats.walls, [
    [0, H / 2, -Z - T / 2, [2 * X + 2 * T, H, T]], [-X - T / 2, H / 2, 0, [T, H, 2 * Z]], [X + T / 2, H / 2, 0, [T, H, 2 * Z]],
    [-(DOOR.w / 2 + pier / 2), H / 2, Z + T / 2, [pier + 2 * T, H, T]], [DOOR.w / 2 + pier / 2, H / 2, Z + T / 2, [pier + 2 * T, H, T]],
    [0, H - lintel / 2, Z + T / 2, [DOOR.w, lintel, T]]]));
  // the roof, one draw: four slabs around the oculus over the press
  const RT = 0.5, RY = H + RT / 2;
  add(scene, instanced(box(1, 1, 1), mats.stone, [
    [-(X + T + O) / 2, RY, 0, [X + T - O, RT, 2 * Z + 2 * T]], [(X + T + O) / 2, RY, 0, [X + T - O, RT, 2 * Z + 2 * T]],
    [0, RY, (-Z - T + PZ - O) / 2, [2 * O, RT, PZ - O + Z + T]], [0, RY, (PZ + O + Z + T) / 2, [2 * O, RT, Z + T - PZ - O]]]));
  // the steel doors: each leaf hangs on a pivot at the outer face of the door wall and swings outward (+z)
  const leaves = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * DOOR.w / 2, 0, Z + T + 0.12);
    scene.add(pivot);
    add(pivot, new THREE.Mesh(box(DOOR.w / 2, DOOR.h, 0.2), mats.steel), true).position.set(-s * DOOR.w / 4, DOOR.h / 2, 0);
    return { pivot, s };
  });
  // nave columns (x = +-6.5) and the side aisles: seven stamping presses each side, sorting tables at x = +-3.5
  const colZ = [-15, -9, -3, 3, 9, 15];
  add(scene, instanced(cyl(0.6, 0.7, H, 16), mats.column, colZ.flatMap((z) => [[-6.5, H / 2, z], [6.5, H / 2, z]])), true);
  const pz = [-12, -8, -4, 0, 4, 8, 12];
  add(scene, instanced(box(1.6, 2.4, 1.4), mats.iron, pz.flatMap((z) => [[-9.6, 1.2, z], [9.6, 1.2, z]])), true);
  add(scene, instanced(box(1.2, 0.9, 5), mats.wood, [[-3.5, 0.45, 2.5], [3.5, 0.45, 2.5], [-3.5, 0.45, 9], [3.5, 0.45, 9]]));
  // the coining press under the oculus: bed, two uprights, crown, ram, flywheel; die lamp on the bed
  add(scene, new THREE.Mesh(box(3.2, 1.0, 2.2), mats.iron), true).position.set(0, 0.5, PZ);
  add(scene, instanced(box(0.5, 5, 0.6), mats.steel, [[-1.3, 3.5, PZ], [1.3, 3.5, PZ]]), true);
  add(scene, new THREE.Mesh(box(3.2, 0.8, 1.2), mats.iron), true).position.set(0, 6.4, PZ);
  add(scene, new THREE.Mesh(box(1.0, 1.4, 0.9), mats.brass), true).position.set(0, 3.6, PZ);
  const wheel = add(scene, new THREE.Mesh(cyl(1.4, 1.4, 0.3, 24), mats.iron), true);
  wheel.position.set(0, PRESS.top_y - 0.35, PZ - 1.0);
  wheel.rotation.x = Math.PI / 2;
  add(scene, new THREE.Mesh(box(1.2, 0.12, 1.0), mats.glow)).position.set(0, 1.06, PZ);
  // the back wall: vault door (closed) and the ledger board above it (art slot, NO DATA until Killian wires it)
  const vd = add(scene, new THREE.Mesh(cyl(2.2, 2.2, 0.5, 32), mats.vault), true);
  vd.position.set(0, 2.6, -Z + 0.25);
  vd.rotation.x = Math.PI / 2;
  add(scene, new THREE.Mesh(box(8, 2.4, 0.1), mats.board)).position.set(0, 6.6, -Z + 0.05);
  add(scene, instanced(box(0.5, 0.3, 0.5), mats.glow, [[-6.5, H - 0.4, -6], [6.5, H - 0.4, -6]]));
  // the oculus shaft: a light volume from the roof opening to the press, always in the scene (not a solid)
  const shaft = new THREE.Mesh(box(2 * O * 0.9, H - PRESS.top_y, 2 * O * 0.9), mats.shaft);
  shaft.position.set(0, (H + PRESS.top_y) / 2, PZ);
  shaft.userData.solid = false;
  scene.add(shaft);
  // decor (hidden on low): roof ribs, the back gallery with balusters, coin stacks on the tables, forecourt lamp posts
  add(decor, instanced(box(1, 1, 1), mats.stone, [-15, -9, -3, 3, 9, 15].map((z) => [0, H - 0.3, z, [2 * X, 0.6, 0.5]])));
  add(decor, new THREE.Mesh(box(2 * X, 0.3, 2), mats.stone)).position.set(0, 5, -Z + 1);
  add(decor, instanced(box(0.08, 1.0, 0.08), mats.brass, Array.from({ length: 48 }, (_, i) => [-X + 0.25 + i * (2 * X - 0.5) / 47, 5.65, -Z + 1.95])));
  const coins = [];
  for (const [tx, tz] of [[-3.5, 2.5], [3.5, 2.5], [-3.5, 9], [3.5, 9]]) {
    for (let i = 0; i < 60; i++) {
      const hgt = 0.05 + ((i * 7) % 9) * 0.03;
      coins.push([tx - 0.45 + (i % 4) * 0.3, 0.9 + hgt / 2, tz - 2.2 + Math.floor(i / 4) * 0.3, [1, hgt / 0.1, 1]]);
    }
  }
  add(decor, instanced(cyl(0.1, 0.1, 0.1, 10), mats.brass, coins));
  add(decor, instanced(cyl(0.08, 0.1, 4, 8), mats.iron, [24, 32, 40, 48, 56].flatMap((z) => [[-6, 2, z], [6, 2, z]])));
  // lights: fill, two hall lamps (no shadow), the sun through the oculus onto the press (the shadow caster)
  scene.add(new THREE.HemisphereLight(0xd8e0ff, 0x302820, 0.6));
  const lamps = [-6.5, 6.5].map((x) => { const l = new THREE.PointLight(0xffd8a0, 0, 30); l.position.set(x, H - 1, -6); scene.add(l); return l; });
  const sun = new THREE.SpotLight(0xfff4d6, 2.0, 30, Math.PI / 12, 0.3);
  sun.position.set(0, H + 6, PZ);
  sun.target.position.set(0, 1, PZ);
  scene.add(sun, sun.target);
  parts = { leaves, shaft, sun, lamps, mats };
  return {
    light: sun,
    lit: (on) => { mats.glow.emissive.setHex(on ? 0xff9a3c : 0x000000); lamps.forEach((l) => { l.intensity = on ? 1.2 : 0; }); },
  };
}

const DEF = {
  slug: SLUG, budget: BUDGET, quality: QUALITY, slots: { board: 'board', floor: 'floor', walls: 'walls' },
  atlasSlots: ['board'], path: PATH, look: LOOK_END, flySeconds: FLY_IN_SECONDS, background: 0x9db4cc, far: 600, build,
};

export function createMint(THREE, opts) {
  parts = null;
  const p = core.createPlace(THREE, DEF, opts);
  const { leaves, shaft, sun, mats } = parts;
  parts = null;
  const base = p.fly;
  let door = -1, noon = false;
  function setDoor(u) {
    door = Math.min(1, Math.max(0, u));
    for (const { pivot, s } of leaves) pivot.rotation.y = s * door * Math.PI / 2;
    return door;
  }
  setDoor(doorOpenAt(base.progress() * FLY_IN_SECONDS));
  // The fly handle D9/D16/D18 know, with the doors following the fly-in clock.
  const fly = {
    ...base,
    update(dt) { const r = base.update(dt); setDoor(doorOpenAt(base.progress() * FLY_IN_SECONDS)); return r; },
    skip() { const r = base.skip(); setDoor(1); return r; },
  };
  // World clock in: {hour (0..24 local), dayPart ('dawn'|'day'|'dusk'|'night'), hoursPastDawn}. Returns the D17 row 6
  // event once on entering the noon gate (it re-arms when the gate closes), else null. The shaft and the sun follow
  // the gate; nothing is added to or removed from the scene.
  function clock(c) {
    const now = noonGate(c, p.camera.position), fired = now && !noon;
    noon = now;
    mats.shaft.opacity = now ? 0.3 : 0.05;
    sun.intensity = now ? 6 : 2;
    return fired ? { id: DISCOVERY['id'], n: DISCOVERY.n, position: CHIME_POS.slice(), hour: Number(c.hour), hoursPastDawn: c.hoursPastDawn } : null;
  }
  // D18 world_sound hooks. engine: the createWorldSound handle. Call update(dt, clock) once per frame after fly.update.
  // Door: door('mint', 'open') once when the leaves start to move (none on reduced motion or a skip). Fly-in: D18's
  // attachFly with the door at the opening. Chime: discovery('coinfall-chime') on the noon event.
  function attachSound(engine, o) {
    const THREE = (o && o.THREE) || null;
    const a = engine.attachFly(fly, p.camera, { door: DOOR_POS, THREE });
    let opened = door > 0 || fly.done(), prevDoor = door;
    const log = [];
    return {
      update(dt, c) {
        const out = { fly: a.update(dt), door: null, discovery: null };
        if (!opened && door > 0 && prevDoor === 0 && !fly.done()) { out.door = engine.door(SLUG, 'open', DOOR_POS); log.push('door'); }
        if (door > 0 || fly.done()) opened = true;
        prevDoor = door;
        const ev = c ? clock(c) : null;
        if (ev) { out.discovery = engine.discovery(ev['id'], ev.position, { hour: ev.hour, hoursPastDawn: ev.hoursPastDawn }); log.push('chime'); }
        return out;
      },
      detach: () => a.detach(),
      log: () => log.slice(),
    };
  }
  return {
    ...p, fly, clock, attachSound,
    state: () => ({ ...p.state(), door, noon }),
    shaft: () => ({ opacity: mats.shaft.opacity, sun: sun.intensity, visible: shaft.visible }),
  };
}
export const create = createMint;
