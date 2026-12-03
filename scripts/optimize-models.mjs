// Shrinks the textures inside the Blender-exported booth models (models/*.glb).
//
//   node scripts/optimize-models.mjs            optimize every model in models/
//   node scripts/optimize-models.mjs a.glb ...  optimize only these files
//
// What it does, per model:
//  1. Blank textures become plain material values. A colour map that is one flat
//     colour becomes baseColorFactor, a flat roughness/metal map becomes the
//     roughness and metallic factors, a flat normal map is dropped.
//  2. Big textures are scaled down: colour maps to at most 2048x1024 worth of
//     pixels, normal and roughness maps to at most 1024x1024 worth, and soft,
//     low-detail maps (they compress to under 16 KB per megapixel) to 512x512.
//  3. Every texture name gets a "#<hash>" tag of its pixels. Textures that are
//     the same picture in more than one model share one copy of the bytes and
//     one tag, so the game can keep a single GPU copy (see shared-textures.js).
//
// Models already done carry asset.extras.crackshotOptimized and are not
// shrunk again, but still take part in step 3. Run it again after any
// Blender re-export.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = 1;
const COLOUR_MAX_PIXELS = 2048 * 1024;
const DATA_MAX_PIXELS = 1024 * 1024;
const SOFT_MAX_PIXELS = 512 * 512;
const SOFT_KB_PER_MEGAPIXEL = 16;
const WEBP_QUALITY = 86;

const modelsDir = resolve(fileURLToPath(new URL('../models', import.meta.url)));
const files = process.argv.length > 2
  ? process.argv.slice(2).map(f => resolve(f))
  : readdirSync(modelsDir).filter(f => f.endsWith('.glb')).map(f => join(modelsDir, f));

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const srgbToLinear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const mb = n => (n / 1048576).toFixed(1) + ' MB';

// Pixel statistics of a texture: per-channel mean and the 1st..99th percentile spread.
async function stats(texture) {
  const { data, info } = await sharp(texture.getImage()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = [];
  for (let c = 0; c < 4; c++) {
    const hist = new Uint32Array(256);
    let sum = 0;
    for (let i = c; i < data.length; i += 4) { hist[data[i]]++; sum += data[i]; }
    const n = data.length / 4, lo = n * 0.01, hi = n * 0.99;
    let acc = 0, p1 = 0, p99 = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc <= lo) p1 = v + 1; if (acc < hi) p99 = v + 1; }
    out.push({ mean: sum / n, spread: Math.max(0, p99 - p1) });
  }
  return { channels: out, width: info.width, height: info.height, data };
}

// Which material slots use each texture.
function slotsOf(document) {
  const uses = new Map();
  const add = (tex, slot, material) => {
    if (!tex) return;
    if (!uses.has(tex)) uses.set(tex, []);
    uses.get(tex).push({ slot, material });
  };
  for (const m of document.getRoot().listMaterials()) {
    add(m.getBaseColorTexture(), 'color', m);
    add(m.getMetallicRoughnessTexture(), 'mr', m);
    add(m.getNormalTexture(), 'normal', m);
    add(m.getOcclusionTexture(), 'occlusion', m);
    add(m.getEmissiveTexture(), 'emissive', m);
  }
  return uses;
}

// Material slots the script knows how to replace; anything else keeps its texture.
function onlyKnownParents(texture, known) {
  return texture.listParents().every(p => p.propertyType === 'Root' || known.has(p));
}

async function shrink(document, label) {
  const root = document.getRoot();
  const uses = slotsOf(document);
  let removed = 0, resized = 0;
  for (const texture of root.listTextures()) {
    const used = uses.get(texture) || [];
    const materials = new Set(used.map(u => u.material));
    const s = await stats(texture);
    const [r, g, b, a] = s.channels;
    const flat = tol => [r, g, b].every(ch => ch.spread <= tol) && a.spread <= tol;

    // 1. Blank textures become material values.
    if (used.length && onlyKnownParents(texture, materials)) {
      const kinds = new Set(used.map(u => u.slot));
      let replace = null;
      if (kinds.size === 1 && kinds.has('color') && flat(6)) {
        replace = m => {
          const f = m.getBaseColorFactor();
          m.setBaseColorFactor([f[0] * srgbToLinear(r.mean / 255), f[1] * srgbToLinear(g.mean / 255),
            f[2] * srgbToLinear(b.mean / 255), f[3] * (a.mean / 255)]);
          m.setBaseColorTexture(null);
        };
      } else if (kinds.size === 1 && kinds.has('mr') && g.spread <= 16 && b.spread <= 16) {
        replace = m => {
          m.setRoughnessFactor(m.getRoughnessFactor() * (g.mean / 255));
          m.setMetallicFactor(m.getMetallicFactor() * (b.mean / 255));
          m.setMetallicRoughnessTexture(null);
        };
      } else if (kinds.size === 1 && kinds.has('normal') && r.spread <= 10 && g.spread <= 10
        && Math.abs(r.mean - 128) < 6 && Math.abs(g.mean - 128) < 6 && b.mean > 240) {
        replace = m => m.setNormalTexture(null);
      } else if (kinds.size === 1 && kinds.has('occlusion') && r.spread <= 8 && r.mean > 245) {
        replace = m => m.setOcclusionTexture(null);
      }
      if (replace) {
        for (const m of materials) replace(m);
        texture.dispose();
        removed++;
        continue;
      }
    }

    // 2. Scale big textures down.
    const isColour = used.some(u => u.slot === 'color' || u.slot === 'emissive');
    const pixels = s.width * s.height;
    const soft = texture.getImage().byteLength / 1024 / (pixels / 1048576) < SOFT_KB_PER_MEGAPIXEL;
    const cap = soft ? SOFT_MAX_PIXELS : isColour ? COLOUR_MAX_PIXELS : DATA_MAX_PIXELS;
    if (pixels > cap) {
      const k = Math.sqrt(cap / pixels);
      const width = Math.max(4, Math.round(s.width * k / 4) * 4);
      const height = Math.max(4, Math.round(s.height * k / 4) * 4);
      const image = await sharp(texture.getImage()).resize(width, height, { fit: 'fill', kernel: 'lanczos3' })
        .webp({ quality: WEBP_QUALITY, alphaQuality: 100 }).toBuffer();
      texture.setImage(new Uint8Array(image)).setMimeType('image/webp');
      resized++;
    }
  }
  console.log(`${label}: ${removed} blank textures turned into material values, ${resized} scaled down`);
}

const tagOf = name => (name.match(/#([0-9a-f]{10})$/) || [])[1];
const baseName = name => name.replace(/#[0-9a-f]{10}$/, '');

// Load everything, shrink the models not done yet.
const models = [];
for (const file of files) {
  const document = await io.read(file);
  const asset = document.getRoot().getAsset();
  const done = asset.extras?.crackshotOptimized === VERSION;
  if (!done) {
    await shrink(document, basename(file));
    asset.extras = { ...(asset.extras || {}), crackshotOptimized: VERSION };
  }
  models.push({ file, document, changed: !done });
}

// 3. Share textures that are the same picture across models, and tag them all.
// Same base name and size, and pixels within a small average difference (the
// models were saved at different WebP qualities), counts as the same picture.
const groups = new Map();
for (const model of models) {
  for (const texture of model.document.getRoot().listTextures()) {
    const key = baseName(texture.getName());
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ model, texture });
  }
}
let sharedBytes = 0, sharedCount = 0;
for (const [name, list] of groups) {
  const pending = [...list];
  while (pending.length) {
    const lead = pending.shift();
    const leadStats = await stats(lead.texture);
    const twins = [];
    for (let i = pending.length - 1; i >= 0; i--) {
      const other = await stats(pending[i].texture);
      if (other.width !== leadStats.width || other.height !== leadStats.height) continue;
      let diff = 0;
      for (let p = 0; p < other.data.length; p++) diff += Math.abs(other.data[p] - leadStats.data[p]);
      if (diff / other.data.length < 3) twins.push(...pending.splice(i, 1));
    }
    // Use the largest file (the highest quality save) for everyone.
    const best = [lead, ...twins].sort((x, y) => y.texture.getImage().byteLength - x.texture.getImage().byteLength)[0];
    const bytes = best.texture.getImage();
    const tag = createHash('sha1').update(bytes).digest('hex').slice(0, 10);
    for (const t of [lead, ...twins]) {
      if (Buffer.compare(t.texture.getImage(), bytes) !== 0) {
        t.texture.setImage(bytes).setMimeType(best.texture.getMimeType());
        t.model.changed = true;
      }
      const tagged = `${name}#${tag}`;
      if (t.texture.getName() !== tagged) { t.texture.setName(tagged); t.model.changed = true; }
    }
    if (twins.length) { sharedCount += twins.length; sharedBytes += twins.length * leadStats.width * leadStats.height * 4 * 4 / 3; }
  }
}
console.log(`${sharedCount} textures are copies of one in another model; sharing them saves about ${mb(sharedBytes)} of GPU memory`);

for (const model of models) {
  if (!model.changed) { console.log(`${basename(model.file)}: unchanged`); continue; }
  await io.write(model.file, model.document);
  console.log(`${basename(model.file)}: written`);
}
