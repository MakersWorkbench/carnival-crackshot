// Shrinks a Blender-exported model without the native gltfpack: PNG textures become WebP and the
// geometry is meshopt-compressed (no vertex quantization, the same choice ktx2-models.mjs makes
// with -noq). Use it for models that have no native-gltfpack pass, such as udder-field.glb.
//
//   node scripts/compress-models.mjs models/udder-field.glb
//
// Run it after every Blender re-export of the file: the export writes raw PNG and float geometry
// again. Models already carrying EXT_meshopt_compression are skipped. The game already registers
// the meshopt decoder and loads EXT_texture_webp (see booth.js).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const files = process.argv.slice(2).map(f => resolve(f));
if (!files.length) { console.error('Usage: node scripts/compress-models.mjs models/<name>.glb ...'); process.exit(1); }
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const mb = n => (n / 1048576).toFixed(2) + ' MB';

for (const file of files) {
  const before = statSync(file).size;
  const document = await io.read(file);
  const root = document.getRoot();
  if (root.listExtensionsUsed().some(e => e.extensionName === 'EXT_meshopt_compression')) {
    console.log(`${basename(file)}: already meshopt-compressed, skipped`);
    continue;
  }
  // Textures: PNG -> WebP (quality 86, as optimize-models.mjs does).
  let converted = 0;
  for (const texture of root.listTextures()) {
    if (texture.getMimeType() !== 'image/png') continue;
    const webp = await sharp(Buffer.from(texture.getImage())).webp({ quality: 86 }).toBuffer();
    texture.setImage(webp).setMimeType('image/webp');
    converted++;
  }
  if (converted) document.createExtension(EXTTextureWebP).setRequired(true);
  await document.transform(
    dedup(),
    prune(),
    weld(),
    reorder({ encoder: MeshoptEncoder }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' })   // no quantize(): vertex positions stay float
  );
  await io.write(file, document);
  const after = statSync(file).size;
  console.log(`${basename(file)}: ${mb(before)} -> ${mb(after)} (${converted} textures to WebP)`);
}
