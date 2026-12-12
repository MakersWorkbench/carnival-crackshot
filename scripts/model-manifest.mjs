// Writes models/manifest.json: the byte size of every model and shared texture, and which shared
// textures each model uses. The loading screen reads it so its count knows every byte it will
// download before the first response arrives, and so it can fetch a model's shared textures at the
// same time as the model instead of after it.
//
//   node scripts/model-manifest.mjs
//
// npm run build runs it first, so a build can never ship a stale manifest. Run it by hand after
// changing a model if you want the dev server's count to be exact (a stale entry only makes the
// count less even; the loader checks each download against the server's own length).
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const models = join(root, "models"), sharedDir = join(models, "shared");

function glbJson(file) {
    const b = readFileSync(file);
    if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a GLB`);
    return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8"));
}

const manifest = { models: {}, shared: {} };
for (const name of readdirSync(models).filter(n => n.endsWith(".glb")).sort()) {
    const file = join(models, name);
    const shared = [...new Set((glbJson(file).images || []).map(i => i.extras?.crackshotShared).filter(Boolean))].sort();
    manifest.models[name.replace(/\.glb$/, "")] = { size: statSync(file).size, shared };
}
for (const name of readdirSync(sharedDir).filter(n => n.endsWith(".ktx2")).sort())
    manifest.shared[name.replace(/\.ktx2$/, "")] = statSync(join(sharedDir, name)).size;

const missing = Object.entries(manifest.models).flatMap(([m, e]) => e.shared.filter(h => !(h in manifest.shared)).map(h => `${m} -> ${h}`));
if (missing.length) throw new Error(`Shared textures missing from models/shared:\n${missing.join("\n")}`);
writeFileSync(join(models, "manifest.json"), JSON.stringify(manifest) + "\n");
const mb = n => (n / 1e6).toFixed(1);
console.log(`manifest: ${Object.keys(manifest.models).length} models ${mb(Object.values(manifest.models).reduce((s, e) => s + e.size, 0))} MB, ` +
    `${Object.keys(manifest.shared).length} shared textures ${mb(Object.values(manifest.shared).reduce((s, n) => s + n, 0))} MB`);
