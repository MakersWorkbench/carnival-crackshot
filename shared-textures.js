// One GPU copy for textures that appear in more than one booth model.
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
