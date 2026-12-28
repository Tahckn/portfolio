import {
  AdditiveBlending, BoxGeometry, BufferAttribute, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, DoubleSide, SphereGeometry, type Scene,
} from 'three/webgpu';
import {
  attribute, cameraPosition, cos, exp, float, fract, hash, instanceIndex, max, mix, mod, mx_noise_float, normalGeometry, normalWorld, normalWorldGeometry,
  positionGeometry, positionLocal, positionWorld, screenSize, screenUV, sin, step, time, uniform, uv, varying, vec2, vec3,
} from 'three/tsl';
import { smoothstep } from './ease';
import type { Node } from './felt';
import { AVENUE, avenueX, GROUND, ofZone, place, uCalm, uEvening, uRoll } from './grid';
import { rng } from './math';
import { uDawn, uDay, uGlow, uMoon, uNight, uSkyLow, uSkyTop, uTouch, uWind } from './sky';

/** Night air: the further something is, the more it dissolves into the glow above the city. */
const air = (z: Node, near = -24, far = -92): Node => smoothstep(float(near), float(far), z);

function erciyes() {
  const g = new PlaneGeometry(190, 70, 260, 100);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as BufferAttribute;
  const cone = (x: number, z: number, cx: number, cz: number, h: number, r: number, seed: number) => {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz * 1.15);
    const a = Math.atan2(dz, dx);
    const ridge = Math.abs(Math.sin(a * 4.5 + seed + Math.sin(d * 0.12) * 0.7)) * 0.6 + Math.abs(Math.sin(a * 11 + seed * 2 + d * 0.05)) * 0.4;
    return h * Math.exp(-(Math.sqrt(d * d + 7) - 2.6) / r) - ridge * 2.8 * Math.min(d / 7, 1) * Math.exp(-d / (r * 1.5));
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const h = Math.max(
      cone(x, z, 0, 0, 28.5, 27, 0.4), cone(x, z, 7.5, 1, 25, 17, 2.1), cone(x, z, -5.5, 1, 23, 16, 5.2), cone(x, z, -19, 3, 15.5, 16, 4.2), cone(x, z, 30, 5, 10.5, 16, 1.1), cone(x, z, -42, 6, 8, 18, 3.3),
    );
    p.setY(i, h + Math.sin(x * 1.3 + z * 0.7) * 0.18 + Math.sin(x * 0.5 - z * 1.1) * 0.26 + Math.sin(x * 2.9 + z * 2.3) * 0.09);
  }
  g.computeVertexNormals();
  const m = new MeshBasicNodeMaterial();
  const h: Node = positionGeometry.y;
  const rough: Node = mx_noise_float(positionGeometry.mul(0.32)).mul(3.4).add(mx_noise_float(positionGeometry.mul(1.1)).mul(1.4));
  const snow = smoothstep(float(-0.6), float(0.9), h.add(rough).add((normalWorld as Node).y.sub(0.62).mul(9)).sub(3));
  // Moonlight from the upper left, painted straight in: the mountain is far too distant for the room's lights.
  const n: Node = normalWorld;
  const moon = n.dot(vec3(-0.62, 0.52, 0.58)).clamp(0, 1);
  const rock = vec3(0.012, 0.021, 0.03).mul(moon.mul(2.2).add(0.6));
  const ice = mix(vec3(0.02, 0.042, 0.07), vec3(0.34, 0.46, 0.58), moon.pow(1.7));
  const haze = smoothstep(float(15), float(-2), h);
  // The summit catches the sun long before the streets do.
  const sun = n.dot(vec3(0.62, 0.4, 0.5)).clamp(0, 1).pow(1.3).mul(smoothstep(float(7), float(21), h)).mul(uDawn);
  const face = mix(rock, ice, snow).add(vec3(0.95, 0.36, 0.16).mul(sun).mul(snow.mul(0.8).add(0.2)));
  m.colorNode = mix(face.add(vec3(0.3, 0.36, 0.46).mul(snow.mul(0.8).add(0.2)).mul(uDay).mul(moon.mul(0.6).add(0.4))), uSkyLow, haze.mul(0.92));
  const mesh = new Mesh(g, m);
  mesh.position.set(6, GROUND + 1.6, -92);
  return mesh;
}

function moonDisc() {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  const d: Node = uv().sub(0.5).length().mul(2);
  const face = smoothstep(float(0.2), float(0.185), d).mul(mx_noise_float(vec3(uv().mul(9), 3)).mul(0.16).add(0.86));
  m.colorNode = vec3(0.78, 0.9, 1).mul(face.mul(1.25).add(exp(d.mul(-6)).mul(0.34))).mul(smoothstep(float(1), float(0.6), d)).mul(uMoon);
  const mesh = new Mesh(new PlaneGeometry(30, 30), m);
  mesh.position.set(-33, 35, -108);
  return mesh;
}

/* City ---------------------------------------------------------------------------- */
interface Block { x: number; z: number; w: number; h: number; d: number }

/**
 * Every building is one instanced box; storeys, windows, snow and signs of life are drawn in the shader.
 * `dream` is the same city as the nightmare sees it: nobody asleep anywhere, and no air to soften it.
 */
function city(blocks: Block[], dream = false) {
  const box = new BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  const g = new InstancedBufferGeometry();
  g.index = box.index;
  g.setAttribute('position', box.attributes.position as BufferAttribute);
  g.setAttribute('normal', box.attributes.normal as BufferAttribute);
  g.instanceCount = blocks.length;
  const spot = new Float32Array(blocks.length * 3), size = new Float32Array(blocks.length * 3), zone = new Float32Array(blocks.length * 2);
  const rand = rng(blocks.length + 5);
  blocks.forEach((b, i) => {
    const p = place(b.x, b.z);
    spot.set([b.x, b.z, rand()], i * 3); size.set([b.w, b.h, b.d], i * 3); zone.set([p.zone, p.rank], i * 2);
  });
  g.setAttribute('spot', new InstancedBufferAttribute(spot, 3));
  g.setAttribute('size', new InstancedBufferAttribute(size, 3));
  g.setAttribute('zone', new InstancedBufferAttribute(zone, 2));

  const at: Node = attribute('spot', 'vec3'), dim: Node = attribute('size', 'vec3'), where: Node = attribute('zone', 'vec2');
  const m = new MeshBasicNodeMaterial();
  m.positionNode = positionGeometry.mul(dim).add(vec3(at.x, GROUND, at.y));

  const id: Node = varying(at.z), size3: Node = varying(dim);
  // Settling runs through a district street by street.
  const calm: Node = dream ? float(0) : varying(smoothstep(where.y.mul(0.7), where.y.mul(0.7).add(0.3), ofZone(uCalm, where.x)));
  const p: Node = positionGeometry.mul(size3);
  const n: Node = normalGeometry;
  const roof = step(0.5, n.y);
  const across = mix(p.x, p.z, step(0.5, n.x.abs()));
  const grid = vec2(across.add(50).div(0.36), p.y.div(0.46));
  const cell = grid.floor(), f = fract(grid);
  const key = cell.x.mul(7.13).add(cell.y.mul(31.7)).add(id.mul(911)).add(n.x.mul(3.1)).add(n.z.mul(5.3)).add(400);
  const r1 = hash(key), r2 = hash(key.add(77)), r3 = hash(key.add(191));
  const pane = step(0.2, f.x).mul(step(f.x, 0.8)).mul(step(0.24, f.y)).mul(step(f.y, 0.8)).mul(roof.oneMinus()).mul(step(0.8, size3.x));
  // Asleep: a few warm lamps, perfectly still. Awake: too many, too white, on and off and on again.
  const warm = mix(vec3(1, 0.5, 0.17), vec3(1, 0.72, 0.4), r2);
  const harsh = mix(vec3(0.62, 0.82, 1), vec3(1, 0.2, 0.12), step(0.86, r3));
  const restless = step(0.38, hash(key.add(time.mul(r2.mul(1.5).add(0.5)).floor().mul(13))));
  // Nobody needs a lamp once it is light outside.
  const dark = (uDay as Node).mul(0.94).oneMinus();
  const share = mix(float(0.42), (uEvening as Node).mul(0.2).add(0.085), calm).mul(id.mul(0.8).add(0.6));
  // Wherever the visitor points, people switch their lights on, one window at a time.
  const touch: Node = uTouch, reach = screenUV.sub(touch.xy).mul(vec2(screenSize.x.div(screenSize.y), 1)).length();
  const near = dream ? float(0) : smoothstep(float(0.2), float(0.03), reach).mul(touch.z);
  const light = mix(harsh.mul(restless).mul(r2.mul(0.9).add(0.55)), warm.mul(r2.mul(1.1).add(0.55)), calm).mul(step(r1, share)).add(warm.mul(1.15).mul(step(share, r1)).mul(step(r1, share.add(near.mul(0.8))))).mul(dream ? 1 : dark);

  const z: Node = positionWorld.z;
  const street = exp(p.y.mul(-0.55)).mul(0.17).mul(calm.mul(0.8).add(0.2));
  const facade = mix(vec3(0.008, 0.014, 0.018), vec3(0.02, 0.027, 0.032), id).mul(n.x.abs().mul(0.5).add(0.8)).add(mix(vec3(0.5, 0.2, 0.2), vec3(1, 0.42, 0.14), calm).mul(street).mul(id.mul(0.8).add(0.35)));
  const day = vec3(0.62, 0.7, 0.82).mul((uDay as Node).mul(0.36)).mul(n.x.abs().mul(0.35).add(0.75)).mul(id.mul(0.4).add(0.7));
  const top = vec3(0.17, 0.24, 0.32).mul(0.85).add(day.mul(1.5));
  const col = mix(facade.add(day.mul(0.55)), dream ? top.mul(0.22) : top, roof).add(light.mul(pane).mul(uGlow));
  m.colorNode = dream ? col.mul(smoothstep(float(62), float(12), positionWorld.sub(cameraPosition).length())) : mix(col, uSkyLow, air(z).mul(0.8));
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

/** Streets far below: sodium light, and slow beads of traffic. */
function streets() {
  const g = new PlaneGeometry(190, 86, 1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new MeshBasicNodeMaterial();
  const q: Node = positionWorld.xz;
  const road = (v: Node, every: number, wide: number): Node => smoothstep(float(wide), float(0), fract(v.div(every)).sub(0.5).abs().mul(every));
  const a = road(q.x, 9.5, 0.7), b = road(q.y, 7.6, 0.8);
  const flow = (v: Node, dir: number, seed: Node): Node => smoothstep(float(0.93), float(1), sin(v.mul(1.4).add(time.mul(dir)).add(seed.mul(9))).mul(0.5).add(0.5));
  const cars = b.mul(flow(q.x, 2.1, q.y.div(7.6).floor())).add(a.mul(flow(q.y, -1.7, q.x.div(9.5).floor())));
  const calm: Node = uCalm;
  const on = calm.x.add(calm.y).add(calm.z).add(calm.w).mul(0.25);
  const col = vec3(0.007, 0.012, 0.016).add(vec3(1, 0.4, 0.12).mul(max(a, b)).mul(0.16).mul(on.mul(0.8).add(0.3))).add(vec3(1, 0.75, 0.5).mul(cars).mul(0.7)).mul(uGlow);
  m.colorNode = mix(col, uSkyLow, air(positionWorld.z).mul(0.86));
  const mesh = new Mesh(g, m);
  mesh.position.set(0, GROUND + 0.02, -46);
  return mesh;
}

/** The avenue: bumper to bumper in front of a single gate, then open and moving. */
function avenue() {
  const rows = 40, long = AVENUE.near - AVENUE.far;
  const g = new PlaneGeometry(1, 1, 1, rows);
  const p = g.attributes.position as BufferAttribute, st = g.attributes.uv as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const z = AVENUE.near - st.getY(i) * long;
    p.setXYZ(i, avenueX(z) + (st.getX(i) - 0.5) * 2 * AVENUE.half, GROUND + 0.06, z);
  }
  const m = new MeshBasicNodeMaterial({ side: DoubleSide });
  const u: Node = uv(), s: Node = u.y.mul(long), live: Node = (uCalm as Node).x;
  const lane = u.x.mul(4).floor(), across = fract(u.x.mul(4)).sub(0.5).abs();
  // The two left lanes come towards the window, the two right ones drive away.
  const away = step(1.5, lane), dir = away.mul(-2).add(1);
  const bead = (every: number, roll: Node, wide: number): Node => {
    const v = s.div(every).add(roll.mul(dir).div(every)).add(hash(lane.add(3)).mul(5));
    const seen = step(hash(v.floor().add(lane.mul(37)).add(500)), 0.84);
    return smoothstep(float(wide), float(0), fract(v).sub(0.5).abs().mul(every)).mul(smoothstep(float(0.34), float(0.1), across)).mul(seen);
  };
  const gate = AVENUE.near - AVENUE.gate;
  const clear = smoothstep(float(0.7), float(1.8), s.sub(gate).abs());
  const queue = bead(1.15, sin(time.mul(0.5)).mul(0.05), 0.34).mul(clear);
  const moving = bead(3.1, uRoll, 0.62);
  const red = vec3(1, 0.09, 0.05), white = vec3(1, 0.78, 0.5);
  const jam = red.mul(1.5).mul(queue);
  const flow = mix(white.mul(1.9), red.mul(1.7), away).mul(moving);
  const bar = smoothstep(float(0.34), float(0.1), s.sub(gate).abs()).mul(vec3(1, 0.05, 0.04)).mul(sin(time.mul(4)).mul(0.35).add(1.5));
  const edge = smoothstep(float(0.485), float(0.5), u.x.sub(0.5).abs()).mul(0.5);
  const surface = vec3(0.012, 0.016, 0.02).add(vec3(1, 0.42, 0.13).mul(live.mul(0.11).add(0.008))).add(vec3(1, 0.5, 0.2).mul(edge).mul(live));
  const col = surface.add(jam.add(bar).mul(live.oneMinus())).add(flow.mul(live)).mul(uGlow);
  m.colorNode = mix(col, uSkyLow, air(positionWorld.z).mul(0.7));
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

/** Lamps along the avenue. They hold still when everything else flickers, and shine once the street is at peace. */
function lamps() {
  const src = new SphereGeometry(0.085, 8, 6), g = new InstancedBufferGeometry(), spots: number[] = [];
  g.index = src.index;
  g.setAttribute('position', src.attributes.position!);
  for (let z = -14; z > -72; z -= 2.7) for (const s of [-1, 1]) spots.push(avenueX(z) + s * (AVENUE.half + 0.25), GROUND + 1.15, z);
  g.setAttribute('spot', new InstancedBufferAttribute(new Float32Array(spots), 3));
  g.instanceCount = spots.length / 3;
  const m = new MeshBasicNodeMaterial(), at: Node = attribute('spot', 'vec3');
  m.positionNode = positionGeometry.mul(at.z.div(-26).max(1)).add(at);
  m.colorNode = vec3(1, 0.58, 0.24).mul((uCalm as Node).x.mul(2.1).add(0.35)).mul(uGlow).mul((uDay as Node).mul(1.6).min(1).oneMinus());
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

/** A sleeping house with one light on. It belongs to whoever is reading. */
function visitor() {
  const w = 3.3, h = 7, d = 2.4, cols = 5, rows = 11;
  const uYours = uniform(0), uTease = uniform(0);
  const mine = { c: 1, r: 9 };
  const m = new MeshBasicNodeMaterial();
  const p: Node = positionGeometry, n: Node = normalGeometry;
  const grid: Node = vec2(p.x.div(w).add(0.5).mul(cols), p.y.div(h).add(0.5).mul(rows));
  const cell: Node = grid.floor(), f: Node = fract(grid);
  const pane = step(0.2, f.x).mul(step(f.x, 0.8)).mul(step(0.2, f.y)).mul(step(f.y, 0.82)).mul(step(0.5, n.z));
  const bar = step(0.035, f.x.sub(0.5).abs()).mul(step(0.03, f.y.sub(0.56).abs()));
  const yours = step(cell.x.sub(mine.c).abs(), 0.1).mul(step(cell.y.sub(mine.r).abs(), 0.1));
  const breath = sin(time.mul(1.7)).mul(0.5).add(0.5);
  // Awake and a little too bright; when somebody comes, it softens.
  const awake = vec3(1, 0.86, 0.66).mul(breath.mul(0.25).add(1.35).add(uTease.mul(0.5)));
  const lit = mix(awake, vec3(1, 0.5, 0.18).mul(1.15), uYours);
  const asleep = vec3(0.028, 0.042, 0.055);
  const spill = p.sub(vec3(((mine.c + 0.5) / cols - 0.5) * w, ((mine.r + 0.5) / rows - 0.5) * h, d / 2)).length();
  const glow = exp(spill.mul(-2.1)).mul(step(0.5, n.z)).mul(0.13);
  const face = vec3(0.018, 0.025, 0.031).mul(n.x.abs().mul(0.5).add(0.85)).add(vec3(1, 0.6, 0.3).mul(glow));
  m.colorNode = mix(face, vec3(0.17, 0.24, 0.32).mul(0.8), step(0.5, n.y)).add(mix(asleep, lit, yours).mul(pane).mul(bar.mul(0.75).add(0.25)));
  const group = new Group();
  group.add(new Mesh(new BoxGeometry(w, h, d), m));
  const tank = new Mesh(new BoxGeometry(0.7, 0.55, 0.7), new MeshBasicNodeMaterial({ color: '#0d1418' }));
  tank.position.set(0.8, h / 2 + 0.27, -0.3);
  const hit = new Mesh(new PlaneGeometry((w / cols) * 1.5, (h / rows) * 1.5), new MeshBasicNodeMaterial());
  hit.position.set(((mine.c + 0.5) / cols - 0.5) * w, ((mine.r + 0.5) / rows - 0.5) * h, d / 2 + 0.02);
  hit.visible = false;
  group.add(tank, hit);
  return { group, hit, uYours, uTease, top: h / 2 };
}

/** Sheets of drifting mist between the rows of the city. */
function mist(z: number, y: number, h: number, strength: number, seed: number) {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const u: Node = uv();
  const n = mx_noise_float(vec3(u.x.mul(7).add(time.mul(uWind.mul(0.05).add(0.012))), u.y.mul(1.7), seed)).mul(0.5).add(0.5);
  m.colorNode = uSkyLow.mul(1.25);
  m.opacityNode = smoothstep(float(0.22), float(0.85), n).mul(smoothstep(float(0), float(0.3), u.y)).mul(smoothstep(float(1), float(0.35), u.y)).mul(strength);
  const mesh = new Mesh(new PlaneGeometry(170, h), m);
  mesh.position.set(0, y, z);
  mesh.renderOrder = -1;
  return mesh;
}

/** Snow. It leans and hurries when the wind picks up. */
function snowfall(count: number, box: [number, number, number], center: [number, number, number], amount: Node) {
  const g = new InstancedBufferGeometry();
  const flake = new IcosahedronGeometry(1, 1);
  g.setAttribute('position', flake.attributes.position!);
  g.setAttribute('normal', flake.attributes.normal!);
  g.instanceCount = count;
  const id: Node = float(instanceIndex);
  const r = (k: number): Node => hash(id.mul(1.37).add(k * 131.7));
  const [bx, by, bz] = box;
  const fall = r(4).mul(0.25).add(0.375).add(uWind.mul(0.7));
  const t = time.add(r(9).mul(60));
  const x = mod(r(1).mul(bx).sub(t.mul(uWind.mul(3.2).add(0.1))).add(sin(t.mul(r(5).add(0.6))).mul(0.4)), bx).sub(bx / 2);
  const y = mod(r(2).mul(by).sub(t.mul(fall)), by).sub(by / 2);
  const z = mod(r(3).mul(bz).add(cos(t.mul(r(6).add(0.5))).mul(0.4)), bz).sub(bz / 2);
  const size = r(7).mul(0.9).add(0.55).mul(0.016).mul(step(r(8), amount));
  const m = new MeshBasicNodeMaterial();
  const here: Node = vec3(x.add(center[0]), y.add(center[1]), z.add(center[2]));
  m.positionNode = positionLocal.mul(size).mul(smoothstep(float(0.8), float(4.2), here.sub(cameraPosition).length())).add(here);
  const pick: Node = varying(r(10));
  m.colorNode = mix(vec3(0.35, 0.46, 0.58), vec3(0.16, 0.25, 0.38), pick).mul(uNight.mul(0.25).add(0.6));
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

export interface Quality { blocks: number; flakes: number; mist: number }
const SPAN = 116;

export function buildLandscape(scene: Scene, q: Quality) {
  const group = new Group();
  const uFlakes = uniform(1);
  const dir: Node = normalWorldGeometry;
  const up = smoothstep(float(-0.02), float(0.42), dir.y);
  const speck = hash(dir.mul(190).floor().dot(vec3(1, 57, 113)).add(40000)) as Node;
  const star = step(0.9972, speck).mul(sin(time.mul(speck.mul(4000).fract().mul(2).add(0.6))).mul(0.35).add(0.65)).mul(smoothstep(float(0.1), float(0.5), dir.y)).mul(uNight).mul(0.85);
  scene.backgroundNode = mix(uSkyLow, uSkyTop, up).add(vec3(0.75, 0.88, 1).mul(star));

  const rand = rng(42);
  const blocks: Block[] = [];
  for (let i = 0; i < q.blocks; i++) {
    const t = Math.pow(rand(), 0.72), z = -13 - t * 62;
    const tower = rand() < 0.16;
    const b = { x: (rand() - 0.5) * SPAN, z, w: 1.6 + rand() * 2.6, d: 1.6 + rand() * 2.2, h: (tower ? 5.2 : 2.2) + rand() * (tower ? 4.2 : 2.8) - (z > -20 ? 1.4 : 0) };
    // Nothing stands on the avenue.
    if (z > AVENUE.far && Math.abs(b.x - avenueX(z)) < AVENUE.half + b.w / 2 + 0.35) continue;
    blocks.push(b);
  }
  // Water tanks and stair heads break up the roofline.
  for (const b of [...blocks]) if (rand() < 0.35) blocks.push({ x: b.x + (rand() - 0.5) * b.w * 0.5, z: b.z, w: 0.5, d: 0.5, h: b.h + 0.35 + rand() * 0.6 });
  const last = visitor();
  group.add(
    erciyes(), moonDisc(), streets(), avenue(), lamps(), city(blocks), last.group,
    snowfall(q.flakes, [26, 11, 15], [0, 2.2, -10.8], uFlakes),
  );
  for (let i = 0; i < q.mist; i++) group.add(mist(-20 - i * 17, GROUND + 3.2 + i * 1.1, 9 + i * 3, 0.5, i * 7.3));
  // The same city, hung upside down over the nightmare.
  const dream = city(blocks, true);
  dream.rotation.z = Math.PI;
  dream.visible = false;
  scene.add(group, dream);
  return { group, dream, uFlakes, visitor: last };
}
