// Moves textures that more than one booth model carries out of the models and into models/shared/,
// so the browser downloads each of them once instead of once per booth.
//
//   node scripts/share-textures.mjs            update every model the game loads
//   SHARE_DRY=1 node scripts/share-textures.mjs  report only, write nothing
//
// Run it LAST, after ring-trim, optimize-models, ktx2-models, simplify-models and any patch script, and
// again after any of those touches a model: gltf-transform scripts read models/shared/ back in and
// embed the pixels again, and this script takes them back out. It is safe to run any number of times.
//
// Only the bytes move: a texture is shared only when its KTX2 file is byte-for-byte identical in two
// or more models, so nothing is re-encoded and the picture cannot change. The GLB keeps its image
// entry, which now points at "shared/<hash>.ktx2" and records in extras whether the image is colour
// (sRGB), the way PlayCanvas would have decided from this model's materials. shared-textures.js
// loads each shared file once and hands it to every model that asks for it.
//
// The GLB is edited directly (JSON and binary chunk); meshes and their meshopt streams are copied
// byte for byte, only moved up to close the gaps the textures leave.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, unlinkSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const models = join(root, "models"), sharedDir = join(models, "shared");
const DRY = !!process.env.SHARE_DRY;

// The models the game actually loads: every models/<name>.glb named in a script at the top level.
const live = new Set();
for (const name of readdirSync(root)) {
    if (!/\.(m?js)$/.test(name)) continue;
    for (const m of readFileSync(join(root, name), "utf8").matchAll(/models\/([\w-]+\.glb)/g)) live.add(m[1]);
}

function readGlb(file) {
    const b = readFileSync(file);
    if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a GLB`);
    const jsonLength = b.readUInt32LE(12);
    const json = JSON.parse(b.subarray(20, 20 + jsonLength).toString("utf8"));
    let bin = Buffer.alloc(0);
    const at = 20 + jsonLength;
    if (at < b.length && b.readUInt32LE(at + 4) === 0x004e4942) bin = b.subarray(at + 8, at + 8 + b.readUInt32LE(at));
    return { json, bin };
}
function writeGlb(file, json, bin) {
    let text = Buffer.from(JSON.stringify(json), "utf8");
    text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)]);
    const body = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
    const header = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
    header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
    header.writeUInt32LE(12 + 8 + text.length + (body.length ? 8 + body.length : 0), 8);
    jh.writeUInt32LE(text.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
    bh.writeUInt32LE(body.length, 0); bh.writeUInt32LE(0x004e4942, 4);
    writeFileSync(file, Buffer.concat(body.length ? [header, jh, text, bh, body] : [header, jh, text]));
}
const hashOf = bytes => createHash("sha256").update(bytes).digest("hex").slice(0, 16);
const sharedFile = hash => join(sharedDir, `${hash}.ktx2`);
const sharedUri = hash => `shared/${hash}.ktx2`;

// The images PlayCanvas decodes as sRGB: base colour, emissive and the colour textures of the
// material extensions it knows (glb-parser.js getGammaTextures).
function colourImages(json) {
    const set = new Set(), source = t => t.extensions?.KHR_texture_basisu?.source ?? t.extensions?.EXT_texture_webp?.source ?? t.source;
    const add = info => { if (info) set.add(source(json.textures[info.index])); };
    for (const m of json.materials ?? []) {
        add(m.pbrMetallicRoughness?.baseColorTexture); add(m.emissiveTexture);
        const x = m.extensions ?? {};
        add(x.KHR_materials_sheen?.sheenColorTexture); add(x.KHR_materials_specular?.specularColorTexture);
        add(x.KHR_materials_diffuse_transmission?.diffuseTransmissionColorTexture);
        add(x.KHR_materials_pbrSpecularGlossiness?.diffuseTexture); add(x.KHR_materials_pbrSpecularGlossiness?.specularGlossinessTexture);
    }
    return set;
}

// Pass 1: hash every KTX2 image of every live model; a hash found in two or more models is shared.
const files = [...live].filter(f => existsSync(join(models, f))).sort();
const seen = new Map();   // hash -> Set of model files
const loaded = new Map(); // model file -> {json, bin}
const sizes = new Map();  // hash -> bytes
for (const f of files) {
    const glb = readGlb(join(models, f)); loaded.set(f, glb);
    for (const image of glb.json.images ?? []) {
        let hash = null;
        if (image.uri?.startsWith("shared/")) hash = /shared\/(\w+)\.ktx2$/.exec(image.uri)?.[1];
        else if (image.bufferView !== undefined && image.mimeType === "image/ktx2") {
            const v = glb.json.bufferViews[image.bufferView];
            hash = hashOf(glb.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
            sizes.set(hash, v.byteLength);
        }
        if (hash) { if (!seen.has(hash)) seen.set(hash, new Set()); seen.get(hash).add(f); }
    }
}
const shared = new Set([...seen].filter(([hash, users]) => users.size > 1 || existsSync(sharedFile(hash))).map(([hash]) => hash));

// Pass 2: take the shared images out of each model.
if (!DRY) mkdirSync(sharedDir, { recursive: true });
let before = 0, after = 0, written = 0, writtenBytes = 0;
const added = new Set();  // hashes this run puts into shared/
for (const f of files) {
    const { json, bin } = loaded.get(f);
    before += bin.length;
    const gamma = colourImages(json), drop = new Set();
    for (const [i, image] of (json.images ?? []).entries()) {
        if (image.uri?.startsWith("shared/")) continue;
        if (image.bufferView === undefined || image.mimeType !== "image/ktx2") continue;
        const v = json.bufferViews[image.bufferView];
        const bytes = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
        const hash = hashOf(bytes);
        if (!shared.has(hash)) continue;
        if (!added.has(hash) && !existsSync(sharedFile(hash))) {
            added.add(hash); written++; writtenBytes += bytes.length;
            if (!DRY) writeFileSync(sharedFile(hash), bytes);
        }
        drop.add(image.bufferView);
        delete image.bufferView;
        image.uri = sharedUri(hash);
        image.extras = { ...(image.extras ?? {}), crackshotShared: hash, srgb: gamma.has(i) };
    }
    if (!drop.size) { after += bin.length; continue; }
    // Nothing else may point at a dropped view.
    for (const a of json.accessors ?? [])
        for (const v of [a.bufferView, a.sparse?.indices?.bufferView, a.sparse?.values?.bufferView])
            if (drop.has(v)) throw new Error(`${f}: an accessor reads image view ${v}`);
    // Close the gaps: every byte range of buffer 0 still in use (views and their meshopt streams)
    // is copied in order into a new binary chunk, each start kept on a 16-byte boundary.
    const views = json.bufferViews;
    const ranges = [];
    for (const [i, v] of views.entries()) {
        if (drop.has(i)) continue;
        if ((v.buffer ?? 0) === 0) ranges.push([v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength]);
        const m = v.extensions?.EXT_meshopt_compression;
        if (m && m.buffer === 0) ranges.push([m.byteOffset ?? 0, (m.byteOffset ?? 0) + m.byteLength]);
    }
    ranges.sort((a, b) => a[0] - b[0]);
    const spans = [];
    for (const r of ranges) {
        const last = spans.at(-1);
        if (last && r[0] < last[1]) last[1] = Math.max(last[1], r[1]); else spans.push([...r]);
    }
    const parts = []; let size = 0;
    for (const s of spans) {
        const pad = (16 - size % 16) % 16;
        if (pad) { parts.push(Buffer.alloc(pad)); size += pad; }
        s.push(size); parts.push(bin.subarray(s[0], s[1])); size += s[1] - s[0];
    }
    const moved = offset => { const s = spans.find(s => offset >= s[0] && offset < s[1]) ?? spans.find(s => offset === s[1]); return s[2] + offset - s[0]; };
    for (const [i, v] of views.entries()) {
        if (drop.has(i)) continue;
        if ((v.buffer ?? 0) === 0) v.byteOffset = moved(v.byteOffset ?? 0);
        const m = v.extensions?.EXT_meshopt_compression;
        if (m && m.buffer === 0) m.byteOffset = moved(m.byteOffset ?? 0);
    }
    // Drop the image views and renumber the rest.
    const index = new Map(); const kept = [];
    for (const [i, v] of views.entries()) if (!drop.has(i)) { index.set(i, kept.length); kept.push(v); }
    json.bufferViews = kept;
    for (const a of json.accessors ?? []) {
        if (a.bufferView !== undefined) a.bufferView = index.get(a.bufferView);
        if (a.sparse) { a.sparse.indices.bufferView = index.get(a.sparse.indices.bufferView); a.sparse.values.bufferView = index.get(a.sparse.values.bufferView); }
    }
    for (const image of json.images ?? []) if (image.bufferView !== undefined) image.bufferView = index.get(image.bufferView);
    const out = Buffer.concat(parts);
    json.buffers[0].byteLength = out.length;
    after += out.length;
    console.log(`${f.padEnd(22)} ${(bin.length / 1e6).toFixed(2)} -> ${(out.length / 1e6).toFixed(2)} MB  (${drop.size} textures shared)`);
    if (!DRY) writeGlb(join(models, f), json, out);
}
// A shared file no live model points at any more is removed.
if (!DRY && existsSync(sharedDir)) {
    const used = new Set();
    for (const f of files) for (const image of readGlb(join(models, f)).json.images ?? []) if (image.extras?.crackshotShared) used.add(image.extras.crackshotShared);
    for (const name of readdirSync(sharedDir)) if (!used.has(name.replace(/\.ktx2$/, ""))) { unlinkSync(join(sharedDir, name)); console.log(`removed unused shared/${name}`); }
}
let sharedBytes = 0;
for (const hash of shared) sharedBytes += existsSync(sharedFile(hash)) ? readFileSync(sharedFile(hash)).length : sizes.get(hash) ?? 0;
console.log(`models ${(before / 1e6).toFixed(1)} -> ${(after / 1e6).toFixed(1)} MB, shared textures ${(sharedBytes / 1e6).toFixed(1)} MB in ${shared.size} files (${written} new)`);
// Saved this run: what left the models, less the shared files this run had to add (files already in
// shared/ were paid for by an earlier run).
console.log(`download saved this run: ${((before - after - writtenBytes) / 1e6).toFixed(1)} MB`);
