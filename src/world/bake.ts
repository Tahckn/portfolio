import { BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, type Material, type Object3D } from 'three/webgpu';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { feltRecipe, tintedFelt } from './felt';

/**
 * Melts everything that never moves into a handful of meshes, one per kind of material.
 * Felt pieces that differ only in colour share a mesh and carry their colour per vertex.
 */
export function bake(root: Object3D, keep: Object3D[]) {
  root.updateMatrixWorld(true);
  const toRoot = new Matrix4().copy(root.matrixWorld).invert();
  const moving = new Set(keep);
  const piles = new Map<string, { material: Material; cast: boolean; receive: boolean; parts: BufferGeometry[] }>();
  const done: Mesh[] = [];
  const visit = (o: Object3D) => {
    if (moving.has(o)) return;
    if (o instanceof Mesh && o.visible && !Array.isArray(o.material) && !o.material.transparent) {
      const recipe = feltRecipe(o.material);
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      g.applyMatrix4(new Matrix4().multiplyMatrices(toRoot, o.matrixWorld));
      if (recipe) {
        const c = new Color(recipe.color), n = g.attributes.position!.count, tint = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) tint.set([c.r, c.g, c.b], i * 3);
        g.setAttribute('tinted', new BufferAttribute(tint, 3));
      }
      const key = `${recipe ? recipe.key : o.material.uuid}|${o.castShadow}|${o.receiveShadow}`;
      let pile = piles.get(key);
      if (!pile) piles.set(key, (pile = { material: recipe ? tintedFelt(recipe) : o.material, cast: o.castShadow, receive: o.receiveShadow, parts: [] }));
      pile.parts.push(g);
      done.push(o);
    }
    for (const child of [...o.children]) visit(child);
  };
  visit(root);
  for (const o of done) o.removeFromParent();
  for (const { material, cast, receive, parts } of piles.values()) {
    const mesh = new Mesh(mergeGeometries(parts)!, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    root.add(mesh);
  }
}
