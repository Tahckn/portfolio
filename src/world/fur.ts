import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardNodeMaterial, type ColorRepresentation } from 'three/webgpu';
import { attribute, float, mix, mx_cell_noise_float, normalLocal, positionGeometry, positionLocal, vec3 } from 'three/tsl';
import { smoothstep } from './ease';
import { rim, uRim, type Node } from './felt';

/** Repeats a mesh once per fur layer so all layers are a single draw call. */
export function stackShells(g: BufferGeometry, layers: number) {
  const n = g.attributes.position!.count;
  const out = new BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name] as BufferAttribute;
    const src = a.array as Float32Array;
    const arr = new (src.constructor as Float32ArrayConstructor)(src.length * layers);
    for (let l = 0; l < layers; l++) arr.set(src, l * src.length);
    out.setAttribute(name, new BufferAttribute(arr, a.itemSize));
  }
  const shell = new Float32Array(n * layers);
  for (let l = 0; l < layers; l++) shell.fill((l + 1) / layers, l * n, (l + 1) * n);
  out.setAttribute('shell', new BufferAttribute(shell, 1));
  const idx = g.index!.array;
  const index = new Uint32Array(idx.length * layers);
  for (let l = 0; l < layers; l++) for (let i = 0; i < idx.length; i++) index[l * idx.length + i] = idx[i]! + l * n;
  out.setIndex(new BufferAttribute(index, 1));
  return out;
}

/** True where a strand still exists at this shell height. `density` is strands per metre. */
export function strandMask(density: number, clumping = 0.35): Node {
  const shell: Node = attribute('shell', 'float');
  const cell: Node = positionGeometry.mul(density);
  const strand: Node = mx_cell_noise_float(cell).mul(0.75).add(0.25);
  const clump: Node = mx_cell_noise_float(positionGeometry.mul(density * 0.29)).mul(clumping).add(1 - clumping);
  const radius: Node = cell.fract().sub(0.5).length();
  return strand.mul(clump).mul(smoothstep(float(0.95), float(0.25), radius).mul(0.55).add(0.45)).greaterThan(shell.mul(0.82));
}

/** Short woollen nap for things that never deform: sweater, hair, plush. */
export function nap(g: BufferGeometry, color: ColorRepresentation, o: { length: number; density: number; layers: number; fuzz?: number; gravity?: number }) {
  const m = new MeshStandardNodeMaterial({ roughness: 1 });
  const c = new Color(color);
  const shell: Node = attribute('shell', 'float');
  const base: Node = vec3(c.r, c.g, c.b).mul(mx_cell_noise_float(positionGeometry.mul(o.density * 0.5)).mul(0.5).add(0.75));
  m.maskNode = strandMask(o.density);
  m.colorNode = base.mul(mix(float(0.45), float(1.2), shell.pow(0.8)));
  m.emissiveNode = base.add(0.035).mul(uRim).mul(rim(2)).mul(o.fuzz ?? 0.8).mul(shell);
  m.positionNode = positionLocal.add(normalLocal.normalize().mul(shell).mul(o.length)).add(vec3(0, shell.mul(shell).mul(-(o.gravity ?? 0.3) * o.length), 0));
  const mesh = new Mesh(stackShells(g, o.layers), m);
  mesh.receiveShadow = true;
  return mesh;
}
