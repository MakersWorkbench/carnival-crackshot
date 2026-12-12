// Cuts triangles from the finished booth models (models/*.glb) without a visible change.
//
//   node scripts/simplify-models.mjs a.glb ...           simplify these files
//   SIMPLIFY_MM=0.6 node scripts/simplify-models.mjs ...  error budget in millimetres (default 0.6)
//   SIMPLIFY_DRY=1 node scripts/simplify-models.mjs ...   report only, write nothing
//
// Run it after optimize-models.mjs and ktx2-models.mjs (and any patch scripts), on every Blender
// re-export, then run share-textures.mjs, which must always come last: this script re-embeds any
// shared textures it reads back. The Blender builders tessellate curves evenly, so flat runs of a lathe profile,
// straight lettering strokes and plush panels carry many more triangles than their shape needs.
// meshoptimizer collapses those edges, but only while no surface moves more than SIMPLIFY_MM in
// world space (about a fifth of a pixel at 4 m on a 1080p screen). Silhouettes, rims and lettering
// edges therefore keep their shape; open borders are locked so separate parts never crack apart.
// Only triangles go: the vertices that remain keep their UVs, normals and vertex colours, and materials,
// node names and extras stay as they were. Unused vertices are dropped and meshes reordered for the GPU.
// See-through (alphaMode BLEND) parts such as bottle glass and plush fuzz shells are left exactly as
// exported: their triangles draw without sorting, so any change to their order shows up as grain.
// Files already done carry asset.extras.crackshotSimplified and are skipped.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { compactPrimitive, prune, reorder } from '@gltf-transform/functions';
import { resolve } from 'node:path';

const MM = Number(process.env.SIMPLIFY_MM || 0.6);
const DRY = !!process.env.SIMPLIFY_DRY;
const MIN_TRIS = 64;          // leave tiny pieces alone
const NORMAL_WEIGHT = 0.5;    // keeps shading from creasing where a collapse would bend normals

await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const floats = (acc) => {
  const n = acc.getCount(), k = acc.getElementSize(), out = new Float32Array(n*k), el = [];
  for (let i = 0; i < n; i++) { acc.getElement(i, el); for (let c = 0; c < k; c++) out[i*k + c] = el[c]; }
  return out;
};
const worldScale = (node) => {
  const m = node.getWorldMatrix();
  return Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
};

for (const file of process.argv.slice(2).map(f => resolve(f))) {
  const doc = await io.read(file);
  const root = doc.getRoot(), asset = root.getAsset();
  if (asset.extras?.crackshotSimplified) { console.log(`${file}: already simplified, skipped`); continue; }
  // Largest world scale a mesh is drawn at: the local error budget must hold for its biggest copy.
  const scaleOf = new Map();
  for (const node of root.listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    scaleOf.set(mesh, Math.max(scaleOf.get(mesh) || 0, worldScale(node)));
  }
  let before = 0, after = 0;
  const byMat = new Map();
  for (const [mesh, scale] of scaleOf) {
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices(), pos = prim.getAttribute('POSITION');
      if (prim.getMode() !== 4 || !idx || !pos || prim.listTargets().length || prim.getAttribute('JOINTS_0')) continue;
      if (prim.getMaterial()?.getAlphaMode() === 'BLEND') continue;
      const tris = idx.getCount()/3; before += tris;
      if (tris < MIN_TRIS) { after += tris; continue; }
      const indices = Uint32Array.from(idx.getArray());
      const positions = floats(pos);
      const nrm = prim.getAttribute('NORMAL');
      const err = (MM/1000)/scale;
      const [out] = nrm
        ? MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, floats(nrm), 3, [NORMAL_WEIGHT, NORMAL_WEIGHT, NORMAL_WEIGHT], null, 0, err, ['ErrorAbsolute', 'LockBorder'])
        : MeshoptSimplifier.simplify(indices, positions, 3, 0, err, ['ErrorAbsolute', 'LockBorder']);
      after += out.length/3;
      const mat = prim.getMaterial()?.getName() || '(none)';
      const r = byMat.get(mat) || [0, 0]; r[0] += tris; r[1] += out.length/3; byMat.set(mat, r);
      if (!DRY && out.length < indices.length) {
        const max = out.reduce((a, b) => Math.max(a, b), 0);
        idx.setArray(max < 65536 ? Uint16Array.from(out) : out);
        compactPrimitive(prim);
      }
    }
  }
  console.log(`${file}: ${(before/1000).toFixed(0)}k -> ${(after/1000).toFixed(0)}k triangles (${(100*after/before).toFixed(0)}%) at ${MM} mm`);
  for (const [mat, [b, a]] of [...byMat].sort((x, y) => (y[1][0] - y[1][1]) - (x[1][0] - x[1][1])).slice(0, 6))
    console.log(`   ${(b/1000).toFixed(1).padStart(6)}k -> ${(a/1000).toFixed(1).padStart(6)}k  ${mat}`);
  if (DRY) continue;
  // Reorder opaque parts only: blended primitives are taken out of their meshes while it runs.
  const held = root.listMeshes().map(mesh => [mesh, mesh.listPrimitives()]);
  for (const [mesh, prims] of held) for (const p of prims)
    if (p.getMaterial()?.getAlphaMode() === 'BLEND') mesh.removePrimitive(p);
  await doc.transform(reorder({ encoder: MeshoptEncoder }));
  for (const [mesh, prims] of held) { for (const p of mesh.listPrimitives()) mesh.removePrimitive(p); for (const p of prims) mesh.addPrimitive(p); }
  await doc.transform(prune({ propertyTypes: ['Accessor'] }));
  asset.extras = { ...(asset.extras || {}), crackshotSimplified: { mm: MM } };
  await io.write(file, doc);
}
