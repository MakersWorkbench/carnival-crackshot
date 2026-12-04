// Trims a freshly exported ring-toss booth glb (peg-rings.glb / bottle-rings.glb) before optimize-models.mjs:
//  - materials named "* fuzz" (the plush fibre shells) become alpha-masked cut-outs,
//  - normal and roughness maps are capped at 512x512 and colour maps at 1024x1024 (the long counter strip keeps its width),
// to bring each booth down to roughly 10 MB once KTX2 has run.
//   node scripts/ring-trim.mjs a.glb [b.glb ...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { resolve } from 'node:path';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const DATA_MAX = 512, COLOUR_MAX = 1024;
for (const file of process.argv.slice(2).map(f => resolve(f))) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  let masked = 0, scaled = 0;
  const kind = new Map();
  for (const m of root.listMaterials()) {
    if (m.getName().endsWith(' fuzz')) { m.setAlphaMode('MASK').setAlphaCutoff(.5).setDoubleSided(false); masked++; }
    const mark = (t, k) => { if (t && kind.get(t) !== 'colour') kind.set(t, k); };
    mark(m.getNormalTexture(), 'data'); mark(m.getMetallicRoughnessTexture(), 'data'); mark(m.getOcclusionTexture(), 'data');
    mark(m.getBaseColorTexture(), 'colour'); mark(m.getEmissiveTexture(), 'colour');
  }
  for (const t of root.listTextures()) {
    const cap = kind.get(t) === 'colour' ? COLOUR_MAX : DATA_MAX;
    const meta = await sharp(t.getImage()).metadata();
    const s = Math.min(1, cap / Math.min(meta.width, meta.height));
    if (s < 1) {
      const w = Math.max(4, Math.round(meta.width * s / 4) * 4), h = Math.max(4, Math.round(meta.height * s / 4) * 4);
      const out = await sharp(t.getImage()).resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).webp({ quality: 82, alphaQuality: 100 }).toBuffer();
      t.setImage(new Uint8Array(out)).setMimeType('image/webp'); scaled++;
    }
  }
  // Tangents are rebuilt by the engine from the UVs.
  let tangents = 0;
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const t = prim.getAttribute('TANGENT'); if (t) { prim.setAttribute('TANGENT', null); t.dispose(); tangents++; }
  }
  console.log(tangents + ' tangent sets dropped');
  await io.write(file, doc);
  console.log(`${file}: ${masked} fuzz materials masked, ${scaled} textures scaled`);
}
