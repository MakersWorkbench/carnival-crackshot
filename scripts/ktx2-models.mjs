// Converts the booth models' textures to KTX2 (Basis Universal, ETC1S), the
// last step after scripts/optimize-models.mjs.
//
//   node scripts/ktx2-models.mjs            convert every model in models/
//   node scripts/ktx2-models.mjs a.glb ...  convert only these files
//
// WebP is small to download but the GPU unpacks it to full RGBA, so the
// booths took ~2/3 GB of texture memory. KTX2 stays compressed on the GPU
// (the game transcodes it with the Basis decoder in public/basis/, see
// basisInitialize in booth.js), for about a third less memory per model and
// a slightly smaller download, with no visible loss in side-by-side captures.
//
// Needs the native gltfpack from the meshoptimizer GitHub releases (the npm
// package has no texture encoder): set GLTFPACK to its path. gltfpack cannot
// read WebP, so the textures are decoded to PNG first. Node, material and
// texture names are kept: the game looks nodes up by name, and the "#<hash>"
// texture tags let shared-textures.js keep one GPU copy across models.
//
// Models with no WebP textures left are skipped. Run optimize-models.mjs
// before this, never after (it re-encodes textures as WebP).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const gltfpack = process.env.GLTFPACK;
if (!gltfpack) {
  console.error('Set GLTFPACK to the native gltfpack executable (meshoptimizer GitHub releases).');
  process.exit(1);
}
const modelsDir = resolve(fileURLToPath(new URL('../models', import.meta.url)));
const files = process.argv.length > 2
  ? process.argv.slice(2).map(f => resolve(f))
  : readdirSync(modelsDir).filter(f => f.endsWith('.glb')).map(f => join(modelsDir, f));

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const mb = n => (n / 1048576).toFixed(1) + ' MB';
const work = mkdtempSync(join(tmpdir(), 'crackshot-ktx2-'));

try {
  for (const file of files) {
    const document = await io.read(file);
    const root = document.getRoot();
    const webp = root.listTextures().filter(t => t.getMimeType() === 'image/webp');
    if (!webp.length) { console.log(`${basename(file)}: no WebP textures, skipped`); continue; }
    for (const texture of webp) {
      const png = await sharp(Buffer.from(texture.getImage())).png().toBuffer();
      texture.setImage(new Uint8Array(png)).setMimeType('image/png');
      texture.setURI(texture.getURI().replace(/\.webp$/i, '.png'));
    }
    for (const ext of root.listExtensionsUsed()) {
      if (['EXT_texture_webp', 'EXT_meshopt_compression'].includes(ext.extensionName)) ext.dispose();
    }
    const png = join(work, 'in.glb'), out = join(work, 'out.glb');
    // "Art ..." materials carry no texture in the file: the game paints a canvas onto them at run time.
    // gltfpack drops UVs a material does not use, which left every painted face one flat corner colour; -kv keeps them.
    const keepUv = root.listMaterials().some(m => m.getName().startsWith('Art ')) ? ['-kv'] : [];
    await io.write(png, document);
    // -tc: KTX2/ETC1S textures; -kn -km -ke: keep node, material and extras;
    // -noq: no vertex quantization (unless GLTFPACK_QUANT is set: 14-bit positions, float UVs, 10-bit normals and colours, used for the ring booths);
    // GLTFPACK_QUANT=float keeps positions as floats with a 16-bit mantissa (about .06 mm at 5 m, so mm-thin poster and inlay layers keep their gaps;
    // the integer grid spans the whole file and snaps them together) and quantizes only normals and colours; -c: meshopt compression.
    const quant = process.env.GLTFPACK_QUANT === 'float' ? ['-vpf', '-vp', '16', '-vtf', '-vn', '10', '-vc', '8']
        : process.env.GLTFPACK_QUANT ? ['-vp', '14', '-vtf', '-vn', '10', '-vc', '8'] : ['-noq'];
    execFileSync(gltfpack, ['-i', png, '-o', out, '-tc', '-tj', '16', '-kn', '-km', '-ke', ...keepUv, ...quant, '-c'],
      { stdio: ['ignore', 'ignore', 'inherit'] });
    const before = statSync(file).size;
    // A served model can be held open (Windows refuses to replace it by rename); writing into it still works.
    try { renameSync(out, file); } catch (err) { if (err.code !== 'EPERM') throw err; copyFileSync(out, file); }
    console.log(`${basename(file)}: ${webp.length} textures to KTX2, ${mb(before)} -> ${mb(statSync(file).size)}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
