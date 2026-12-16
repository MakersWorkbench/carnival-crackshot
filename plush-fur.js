// Plush fur for every prize in the park.
//
// Each fabric mesh on a plush prize gets two extra "shells": the same mesh drawn again, pushed out
// along its normals by a few millimetres, with a strand mask cut into it. The inner shell keeps
// most of each strand and the outer shell only the tips, so the strands taper and the outline
// of every plush reads soft from the counter.
//
// The mask is laid on in the prize's own space (triplanar), not through its UVs, so it works on
// the procedural Midway Two prizes and on every booth GLB alike, and it rides along when a prize
// sways. Shells cast no shadows and are hidden beyond FUR_RANGE.
//
// This replaces the older Blender fuzz shells, which used a blotchy mask (the "patchy" look on Too
// Tired). Those are hidden so every booth shares one fur.
import {
    Color, Entity, MeshInstance, Texture, ADDRESS_REPEAT, FILTER_LINEAR, FILTER_LINEAR_MIPMAP_LINEAR,
    PIXELFORMAT_RGBA8, BLEND_NONE, SHADERLANGUAGE_GLSL
} from "playcanvas";

const FABRIC = /velour|velvet|plush|fleece|minky|\bfur\b|felt/i;
// Parts of a plush that are not cloth, or cloth that is not a prize.
const NOT_FUR = /fuzz$|hang tag|seam|eye|bead|cheek|lips|button|rope|wicker|cloud|plush star|(?<!plush )balloon|dartboard|curtain|bed felt|banner|pennant|lining|booth velvet|oxblood|charcoal felt|duckpin felt|kernel|comb|beak|horn|black$|trophy gold|barrel|axe head|axe handle|grip$|straw$|cherry$|log ends|bomb fin|string|#222226/i;
// Plush is cloth: every plush material is made fully matte, fur or not (no gloss, no specular,
// no sky reflection). Only hard bits stay as they were: button and bead eyes, and the booth's own
// cloth (curtains, banners, table felt), which is not a prize.
const NOT_PLUSH = /button|bead|curtain|bed felt|booth velvet|oxblood|charcoal felt|duckpin felt|banner|pennant|lining|dartboard/i;
const PLUSH_PART = /\box (horn|hoof)$/i;   // the big Axe Marks plush oxen: horns and hooves are cloth too
const isPlush = m => m && (FABRIC.test(m.name || "") || PLUSH_PART.test(m.name || "")) && !NOT_PLUSH.test(m.name || "");
const matted = new WeakSet();
export function matte(m) {
    if (!m || matted.has(m)) return;
    matted.add(m);
    m.useMetalness = false;
    m.metalnessMap = null;
    m.specular = new Color(0, 0, 0);
    m.specularMap = null;
    m.specularityFactorMap = null;
    m.specularVertexColor = false;
    m.gloss = m.glossInvert ? 1 : 0;   // glTF materials store roughness here
    m.glossMap = null;
    m.enableGGXSpecular = false;
    m.clearCoat = 0;
    m.useSheen = false;
    m.update();
}
export const FUR_RANGE = 11;
const SHELLS = [{ offset: .0024, level: .3, tint: .86 }, { offset: .0048, level: .6, tint: 1.1 }];
const TILE = .07; // metres covered by one repeat of the strand mask

function strandTexture(device) {
    const N = 256, data = new Uint8Array(N * N * 4);
    let s = 7349;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const h = new Float32Array(N * N);
    for (let i = 0; i < 2600; i++) {
        const cx = rnd() * N, cy = rnd() * N, r = 2.2 + rnd() * 1.8, top = .5 + rnd() * .5;
        const R = Math.ceil(r);
        for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
            const d2 = (x + (cx % 1)) ** 2 + (y + (cy % 1)) ** 2;
            if (d2 > r * r) continue;
            const v = top * (1 - d2 / (r * r));
            const px = ((Math.floor(cx) + x) % N + N) % N, py = ((Math.floor(cy) + y) % N + N) % N;
            if (v > h[py * N + px]) h[py * N + px] = v;
        }
    }
    for (let i = 0; i < N * N; i++) { const v = Math.round(h[i] * 255); data.set([255, 255, 255, v], i * 4); }
    const tex = new Texture(device, {
        name: "plush fur strands", width: N, height: N, format: PIXELFORMAT_RGBA8, mipmaps: true,
        addressU: ADDRESS_REPEAT, addressV: ADDRESS_REPEAT, minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR
    });
    tex.lock().set(data); tex.unlock();
    return tex;
}

const VS_DECL = `
uniform float uFurOffset;
varying vec3 vFurPos;
varying vec3 vFurNrm;
`;
const VS_END = `
    vFurPos = mat3(dModelMatrix) * vertex_position.xyz;
    vFurNrm = mat3(dModelMatrix) * vertex_normal;
    vPositionW += normalize(vNormalW) * uFurOffset;
    gl_Position = matrix_viewProjection * vec4(vPositionW, 1.0);
`;
const PS_DECL = `
varying vec3 vFurPos;
varying vec3 vFurNrm;
uniform sampler2D uFurTex;
uniform float uFurTile;
`;
// Strand height from the mask, sharpened against mip blur so strands stay crisp at a distance
// instead of dissolving; the material's alphaTest then keeps only strands taller than its shell.
const OPACITY = `
uniform float material_alphaDitherScale;
void getOpacity() {
    vec3 w = pow(abs(normalize(vFurNrm)), vec3(6.0));
    w /= (w.x + w.y + w.z);
    vec3 p = vFurPos / uFurTile;
    float a = texture2D(uFurTex, p.yz).a * w.x + texture2D(uFurTex, p.xz).a * w.y + texture2D(uFurTex, p.xy + 0.37).a * w.z;
    vec2 g = vec2(length(dFdx(p)), length(dFdy(p))) * 256.0;
    float blur = clamp(log2(max(max(g.x, g.y), 1.0)), 0.0, 4.0);
    dAlpha = a * (1.0 + blur * 0.22);
}
`;

export function installPlushFur(app) {
    const device = app.graphicsDevice;
    const tex = strandTexture(device);
    const furMats = new Map(); // base material -> [shell materials]
    const shells = [];          // { mi, owner } for distance culling
    const legacy = [];          // old Blender fuzz mesh instances, hidden
    const done = new WeakSet();

    const isFur = m => m && !m.__fur && FABRIC.test(m.name || "") && !NOT_FUR.test((m.name || "").trim());

    function shellMats(base) {
        let list = furMats.get(base);
        if (list) return list;
        list = SHELLS.map(({ offset, level, tint }) => {
            const m = base.clone();
            m.name = base.name + " fur shell";
            m.__fur = true;
            m.blendType = BLEND_NONE;
            m.depthWrite = true;
            m.opacity = 1;
            m.opacityMap = null;
            m.alphaToCoverage = false;
            m.alphaTest = level;
            if (m.diffuse) m.diffuse = new Color(Math.min(1, base.diffuse.r * tint), Math.min(1, base.diffuse.g * tint), Math.min(1, base.diffuse.b * tint));
            matted.delete(m); matte(m);
            const chunks = m.getShaderChunks(SHADERLANGUAGE_GLSL);
            chunks.set("litUserDeclarationVS", VS_DECL);
            chunks.set("litUserMainEndVS", VS_END);
            chunks.set("litUserDeclarationPS", PS_DECL);
            chunks.set("opacityPS", OPACITY);
            m.shaderChunksVersion = "2.24";
            m.setParameter("uFurOffset", offset);
            m.setParameter("uFurTex", tex);
            m.setParameter("uFurTile", TILE);
            m.update();
            return m;
        });
        furMats.set(base, list);
        return list;
    }

    // A booth merged by static-batch.js turns its parts off and draws one mesh per material
    // instead. That merged mesh gets its own shells here, so the shells of the parts it replaced
    // must stop drawing, or two strand patterns overlap (the "patchy" look). Parts that are
    // off are left for a later scan, in case the game turns them back on.
    //
    // Each mesh instance is looked at again whenever its material changes: booth models are
    // dressed (materials swapped and renamed) after they first appear, and a part first seen
    // with its stand-in material would otherwise stay bald.
    const seen = new WeakMap();   // mesh instance -> material it was last looked at with
    const holders = new WeakMap(); // render component -> its "plush fur" render component
    function dress(rc) {
        if (!rc.enabled || done.has(rc)) return;
        if (rc.entity.name === "plush fur") { done.add(rc); return; }
        const add = [];
        for (const mi of rc.meshInstances ?? []) {
            if (seen.get(mi) === mi.material) continue;
            seen.set(mi, mi.material);
            const name = mi.material?.name ?? "";
            if (/ fuzz$/.test(name)) { mi.visible = false; legacy.push(mi); continue; }
            if (isPlush(mi.material)) matte(mi.material);
            if (!isFur(mi.material) || mi.skinInstance || mi.morphInstance || !mi.mesh) continue;
            for (const m of shellMats(mi.material)) {
                const s = new MeshInstance(mi.mesh, m, mi.node);
                if (mi.instancingData) s.setInstancing(mi.instancingData.vertexBuffer);
                add.push(s);
            }
        }
        if (!add.length) return;
        let r = holders.get(rc);
        if (!r) {
            const holder = new Entity("plush fur");
            rc.entity.addChild(holder);
            r = holder.addComponent("render", { castShadows: false, receiveShadows: rc.receiveShadows, layers: rc.layers.slice() });
            holders.set(rc, r);
            done.add(r);
            r.meshInstances = add;
        } else r.meshInstances = [...r.meshInstances, ...add];
        for (const s of add) { s.castShadow = false; s.__owner = rc; shells.push(s); }
    }

    // One part that cannot be dressed must not stop the scan for every part after it.
    const failed = new WeakSet();
    const tryDress = rc => {
        if (!rc || failed.has(rc)) return;
        try { dress(rc); } catch (err) { failed.add(rc); console.warn("plush fur skipped", rc.entity.name, err); }
    };
    function scan() {
        for (const rc of app.root.findComponents("render")) tryDress(rc);
    }
    // The midway holds ~24,000 entities: walking all of them in one frame cost ~9 ms, a hitch
    // every 1.5 s. The rescan instead takes the render system's own list (no tree walk) and
    // dresses SLICE components a frame, starting over at most every 1.5 s.
    const SLICE = 250;
    let queue = [], qi = 0;
    function scanSlice() {
        if (qi >= queue.length) {
            if (timer < 1.5) return;
            timer = 0;
            queue = Object.values(app.systems.render.store);
            qi = 0;
        }
        const end = Math.min(queue.length, qi + SLICE);
        for (; qi < end; qi++) {
            const e = queue[qi].entity;
            if (e && !e._destroyed && e.root === app.root) tryDress(e.render);
        }
    }

    const camPos = () => {
        const cams = app.systems.camera.cameras;
        for (let i = cams.length - 1; i >= 0; i--) if (cams[i].enabled && cams[i].entity.enabled) return cams[i].entity.getPosition();
        return null;
    };

    let cursor = 0, timer = 0, enabled = true, warming = false;
    // Frustum culling alone cannot warm distance-hidden shells. Include the
    // final merged booths and draw their variants before walking is allowed.
    app.on("crackshot:warmFur", on => {
        warming = on;
        if (on) scan();
        for (const s of shells) s.visible = on && enabled && s.__owner.enabled;
        if (!on) updateRange(shells.length);
    });
    app.on("update", dt => {
        if (warming) return;
        timer += dt;
        scanSlice();
        updateRange(400);
    });
    function updateRange(limit) {
        const p = camPos();
        if (!p || !shells.length) return;
        const n = Math.min(shells.length, limit);
        for (let k = 0; k < n; k++) {
            cursor = (cursor + 1) % shells.length;
            const s = shells[cursor], b = s.aabb, c = b.center, e = b.halfExtents;
            const dx = Math.max(0, Math.abs(p.x - c.x) - e.x), dy = Math.max(0, Math.abs(p.y - c.y) - e.y), dz = Math.max(0, Math.abs(p.z - c.z) - e.z);
            s.visible = enabled && s.__owner.enabled && dx * dx + dy * dy + dz * dz < FUR_RANGE * FUR_RANGE;
        }
    }
    scan();

    // Debug handle: __plushFur.legacy(true) brings back the old Blender fuzz for comparison.
    window.__plushFur = {
        shells, furMats, scan, isPlush,
        legacy(on) { for (const mi of legacy) mi.visible = !!on; },
        fur(on) { enabled = !!on; for (const s of shells) s.visible = false; }
    };
}
