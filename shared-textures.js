import { Asset } from "playcanvas";

// One download and one GPU copy for textures that appear in more than one booth model.
//
// Download: scripts/share-textures.mjs moves every KTX2 image used by two or more models into
// models/shared/<hash>.ktx2 and leaves the image in each GLB as { uri, extras.crackshotShared,
// extras.srgb }. installSharedTextures() hooks the glTF parser so such an image is fetched once
// (Vite hashes the file into /assets, cached immutable) and each model still gets its own new
// texture asset, built from those bytes exactly as PlayCanvas builds an embedded one: same name
// pattern, same sRGB flag, its own sampler. Images that are not shared load as before.
const sharedUrls = new Map(Object.entries(import.meta.glob("./models/shared/*.ktx2", { query: "?url", import: "default", eager: true }))
    .map(([path, url]) => [path.split("/").pop().replace(/\.ktx2$/, ""), url]));
const sharedBytes = new Map();
let fetchBytes = url => fetch(url).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`); return r.arrayBuffer(); });
let sharedTextureId = 0;

// The loading screen passes its own counted, retrying download here.
export function useSharedFetch(fetcher) { fetchBytes = fetcher; }
export const sharedTextureUrl = hash => sharedUrls.get(hash);

function processAsync(app, gltfImage, callback) {
    const hash = gltfImage.extras?.crackshotShared;
    if (!hash) { callback(null, null); return; }
    const url = sharedUrls.get(hash);
    if (!url) { callback(new Error(`Shared texture ${hash} (${gltfImage.name}) is not in models/shared`)); return; }
    if (!sharedBytes.has(hash)) sharedBytes.set(hash, fetchBytes(url).catch(error => { sharedBytes.delete(hash); throw error; }));
    sharedBytes.get(hash).then(buffer => {
        const name = `${gltfImage.name || "gltf-texture"}-${sharedTextureId++}`;
        // A copy, because the KTX2 transcoder takes ownership of the buffer it is given.
        const asset = new Asset(name, "texture", { url: name, filename: `${name}.ktx2`, contents: buffer.slice(0) }, { srgb: !!gltfImage.extras.srgb });
        asset.once("load", loaded => callback(null, loaded));
        asset.once("error", error => callback(error));
        app.assets.add(asset);
        app.assets.load(asset);
    }, error => callback(error));
}

// Call once, right after the Application is created and before any model is added.
export function installSharedTextures(app) {
    const image = { processAsync: (gltfImage, callback) => processAsync(app, gltfImage, callback) };
    app.assets.on("add", asset => {
        if (asset.type === "container") asset.options = { ...asset.options, image: { ...asset.options?.image, ...image } };
    });
}

// GPU copies: textures that appear in more than one booth model.
// scripts/optimize-models.mjs tags each texture name with "#<hash>" of its
// pixels; PlayCanvas names the loaded texture "<name>-<n>". When a model brings
// a texture already loaded by another model, its materials are pointed at the
// first copy and the duplicate is destroyed before it is ever uploaded.
const slots = ["ao", "aoDetail", "diffuse", "diffuseDetail", "specular", "specularityFactor", "metalness",
    "anisotropy", "gloss", "clearCoat", "clearCoatGloss", "clearCoatNormal", "sheen", "sheenGloss",
    "diffuseTransmission", "diffuseTransmissionColor", "emissive", "normal", "normalDetail", "height",
    "opacity", "refraction", "thickness", "iridescence", "iridescenceThickness", "light"].map(name => name + "Map");
const loaded = new Map();

// Call from a container asset's "load" handler, before instantiating it.
// Returns how many textures were shared.
export function shareTextures(container) {
    const swap = new Map();
    for (const asset of container.textures) {
        const texture = asset.resource;
        const tag = /#([0-9a-f]{10})-\d+$/.exec(asset.name)?.[1];
        if (!texture || !tag) continue;
        const first = loaded.get(tag);
        // A destroyed texture has no device: that model was unloaded, so start over.
        if (first?.device && first !== texture) swap.set(texture, first);
        else loaded.set(tag, texture);
    }
    if (!swap.size) return 0;
    for (const asset of container.materials) {
        const material = asset.resource;
        let changed = false;
        for (const slot of slots) {
            const first = material?.[slot] && swap.get(material[slot]);
            if (first) { material[slot] = first; changed = true; }
        }
        if (changed) material.update();
    }
    for (const texture of swap.keys()) texture.destroy();
    return swap.size;
}
