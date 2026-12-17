import { BUFFER_STATIC } from "playcanvas";

// Frees memory the midway holds but never uses again. Run it once, after every booth has
// loaded and merged (booth.js calls it when the loading screen reaches 100%).
//
// 1. Merged-away meshes. batchStatic copies a booth's still parts into one mesh per material
//    and turns the originals' render components off, so the originals' buffers just sit in
//    VRAM and RAM. A mesh is destroyed only if every mesh instance that holds it (its
//    refCount, which counts detached clone prototypes too) is one of those turned-off renders
//    or the GLB render asset it came from.
//    The mesh instance keeps its node and bounding box, which is all hit tests read.
// 2. CPU copies of mesh data. Once a static buffer is on the GPU, its RAM copy is only re-read
//    by batchStatic and critter-gallery's surface() at load, and by the engine if the WebGL
//    context is lost. Dynamic buffers (the water jets) are rewritten every frame and stay.
// 3. CPU copies of model textures. The engine's own release frees the decoded pixels
//    (typed arrays and ImageBitmaps) once uploaded. Canvas textures the game redraws keep
//    their canvas: the engine never releases those.
//
// Without those copies the engine cannot rebuild buffers after a lost WebGL context, so a
// lost context reloads the page instead (handled below).
export function trimMemory(app) {
    const device = app.graphicsDevice;
    const off = new Map(), on = new Set(), textures = new Set();
    for (const r of app.root.findComponents("render")) {
        for (const mi of r.meshInstances) {
            const mesh = mi.mesh;
            if (!mesh) continue;
            if (r.enabled) on.add(mesh);
            else off.set(mesh, (off.get(mesh) || 0) + 1);
            const m = mi.material;
            if (m) for (const key in m) if (key.endsWith("Map") && m[key]?.setReleaseSourceAfterUpload) textures.add(m[key]);
        }
    }

    // A GLB's render assets hold one reference to each of their meshes too. Every model is
    // instantiated during loading, so those references never draw anything after this point.
    const held = new Map();
    for (const a of app.assets.list()) {
        if (a.type === "render") for (const mesh of a.resource?.meshes || []) if (mesh) held.set(mesh, (held.get(mesh) || 0) + 1);
    }

    let meshes = 0, freed = 0, dropped = 0;
    for (const [mesh, count] of off) {
        if (on.has(mesh) || count + (held.get(mesh) || 0) !== mesh.refCount || !mesh.vertexBuffer) continue;
        freed += size(mesh);
        mesh.destroy();
        meshes++;
    }
    for (const mesh of on) {
        const vb = mesh.vertexBuffer;
        if (!vb || vb.usage !== BUFFER_STATIC || mesh.indexBuffer.some(ib => ib && ib.usage !== BUFFER_STATIC)) continue;
        dropped += size(mesh);
        mesh._geometryData = null;
        vb.storage = EMPTY;
        for (const ib of mesh.indexBuffer) if (ib) ib.storage = EMPTY;
    }
    let pixels = 0;
    for (const t of textures) {
        for (const level of t._levels || []) if (ArrayBuffer.isView(level)) pixels += level.byteLength;
        t.setReleaseSourceAfterUpload();
    }

    // 4. Painted canvases nothing redraws. The picture is on the GPU already; the canvas is a
    //    second full copy. Emptying it frees that copy and leaves the texture as drawn. Canvases
    //    the game repaints are registered with liveCanvas() where they are made and stay.
    //    Should an unregistered one ever be uploaded again, its upload is skipped, so the
    //    texture keeps the picture it has rather than going blank.
    let canvases = 0;
    for (const t of device.textures) {
        const c = t._levels?.[0];
        if (!(c instanceof HTMLCanvasElement) || live.has(c) || t._needsUpload || t._needsMipmapsUpload || !c.width) continue;
        canvases += c.width * c.height * 4;
        c.width = c.height = 0;
        t.upload = skipped;
    }

    // The CPU copies are gone, so the engine cannot restore the GPU ones: start over instead.
    device.on("devicelost", () => location.reload());
    return {meshes, freedMB: freed / 1048576, droppedMB: dropped / 1048576, texturesMB: pixels / 1048576, canvasesMB: canvases / 1048576};
}

// Texture sources freed while the booths are still loading, so their decoded pixels do not
// all pile up until the end. Only typed arrays and ImageBitmaps are ever released; canvases
// are left alone. Safe to call any number of times.
export function releaseTextureSources(app) {
    for (const t of app.graphicsDevice.textures) if (!t.releaseSourceAfterUpload && t._levels?.some?.(l => ArrayBuffer.isView(l) || (typeof ImageBitmap !== "undefined" && l instanceof ImageBitmap))) t.setReleaseSourceAfterUpload();
}

// Canvases the game paints again after loading (scoreboards, timers, damage, live screens).
const live = new WeakSet();
export function liveCanvas(c) { if (c) live.add(c); return c; }
function skipped() { console.warn("Skipped re-upload of a freed canvas:", this.name); }

// A zero-length stand-in, so the engine's destroy() and vram bookkeeping still find a byteLength.
const EMPTY = new ArrayBuffer(0);
const size = mesh => (mesh.vertexBuffer?.storage?.byteLength || 0) +
    mesh.indexBuffer.reduce((n, ib) => n + (ib?.storage?.byteLength || 0), 0);
