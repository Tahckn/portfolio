import {
  CanvasTexture, Color, DoubleSide, MeshStandardNodeMaterial, NoColorSpace, RepeatWrapping, type ColorRepresentation, type Material,
} from 'three/webgpu';
import {
  attribute, float, materialColor, mix, normalGeometry, normalView, positionGeometry, positionViewDirection, saturate, texture, triplanarTexture, uniform,
} from 'three/tsl';
import { rng } from './math';

/** How much light the fuzzy rim of every felt surface picks up. Driven by the time of day. */
export const uRim = uniform(new Color('#8fa3c4'));

/** Thousands of short curved strokes: reads as pressed wool on every surface. */
function drawFibers(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const rand = rng(11);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const x = rand() * size, y = rand() * size, a = rand() * 6.283, l = 8 + rand() * 26;
    const bend = (rand() - 0.5) * 18;
    const v = rand() < 0.5 ? 255 : 0;
    g.strokeStyle = `rgba(${v},${v},${v},${0.05 + rand() * 0.13})`;
    g.lineWidth = 0.6 + rand() * 1.1;
    for (const ox of [-size, 0, size])
      for (const oy of [-size, 0, size]) {
        const px = x + ox, py = y + oy;
        if (px < -40 || py < -40 || px > size + 40 || py > size + 40) continue;
        g.beginPath();
        g.moveTo(px, py);
        g.quadraticCurveTo(
          px + Math.cos(a) * l * 0.5 + Math.sin(a) * bend, py + Math.sin(a) * l * 0.5 - Math.cos(a) * bend,
          px + Math.cos(a) * l, py + Math.sin(a) * l,
        );
        g.stroke();
      }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = NoColorSpace;
  t.anisotropy = 4;
  return t;
}

let fibers: CanvasTexture | null = null;
export const fiberTexture = () => (fibers ??= drawFibers());

/* TSL node types are too deep to spell out; shader graph inputs stay untyped on purpose. */
export type Node = any; // eslint-disable-line

export const fiberAt = (scale: number, position: Node = positionGeometry, normal: Node = normalGeometry): Node =>
  triplanarTexture(texture(fiberTexture()), null, null, float(scale), position, normal).r;

export const rim = (power = 3): Node => saturate(normalView.dot(positionViewDirection)).oneMinus().pow(power);

export interface FeltOptions {
  scale?: number;
  contrast?: number;
  fuzz?: number;
  double?: boolean;
  roughness?: number;
  /** Replaces the flat colour; still gets fibres and rim on top. */
  colorNode?: Node;
}

export function felt(color: ColorRepresentation, o: FeltOptions = {}) {
  const { scale = 2.2, fuzz = 0.5, roughness = 0.78 } = o;
  const contrast = (o.contrast ?? 0.7) * 0.42;
  const m = new MeshStandardNodeMaterial({ color, roughness, metalness: 0 });
  if (o.double) m.side = DoubleSide;
  const base: Node = o.colorNode ?? materialColor;
  const wool = mix(float(1 - contrast / 2), float(1 + contrast / 2), fiberAt(scale));
  m.colorNode = base.mul(wool);
  m.emissiveNode = base.mul(uRim).mul(rim(3.2)).mul(fuzz * 0.3);
  if (!o.colorNode) recipes.set(m, { color, scale, contrast: o.contrast ?? 0.7, fuzz, roughness, double: !!o.double, key: `${scale} ${o.contrast} ${fuzz} ${roughness} ${!!o.double}` });
  return m;
}

/** How a plain felt was made, so static pieces can be merged across colours. */
export interface Recipe { color: ColorRepresentation; scale: number; contrast: number; fuzz: number; roughness: number; double: boolean; key: string }
const recipes = new WeakMap<Material, Recipe>();
export const feltRecipe = (m: Material) => recipes.get(m);
export const tintedFelt = (r: Recipe) => felt('#ffffff', { ...r, colorNode: attribute('tinted', 'vec3') });
