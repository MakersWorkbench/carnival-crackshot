import { BLEND_NONE, Entity, Mat3, Mat4, Mesh, MeshInstance, PRIMITIVE_TRIANGLES, Vec3,
    TYPE_INT8, TYPE_UINT8, TYPE_INT16, TYPE_UINT16 } from "playcanvas";

// Merges the parts of a loaded booth model that never move into one mesh per material,
// instead of one draw per Blender object. Each booth GLB is hundreds of objects, and those
// draws were what made the midway choppy (3,450 draws in the worst view before, ~1,450 after).
//
// Not the engine batcher: it keeps the source vertex type, and our GLBs are gltfpack-quantized
// (16-bit positions, dequantized by a tiny node scale), so it wrote world-space positions into
// 16-bit integers and wrecked the geometry. Here every stream is decoded to float first.
//
// `keep(entity)` returns true for a subtree the game moves, scales, hides or clones: those stay
// as they are. Hidden subtrees and blended (glass) parts stay single too, so glass still sorts
// one piece at a time. The originals keep their entities (and any hit-test data) but stop
// drawing. Material changes (emissive flashes) still show, since the merged mesh shares them.
// Plush fur shells (plush-fur.js) are never merged: the merged mesh gets shells of its own.
const NORM = {[TYPE_INT8]: 127, [TYPE_UINT8]: 255, [TYPE_INT16]: 32767, [TYPE_UINT16]: 65535};
const mergeable = mi => mi.material.blendType === BLEND_NONE && !mi.material.__fur && !mi.skinInstance && !mi.morphInstance &&
    mi.mesh.primitive[0].type === PRIMITIVE_TRIANGLES && Object.keys(mi.parameters).length === 0 &&
    mi.mesh.vertexBuffer.storage.byteLength > 0;   // memory-trim.js drops the CPU copy once loading ends

export function batchStatic(app, name, roots, keep = () => false) {
    if (!roots.length) return {parts: 0, draws: 0};
    const host = roots[0].parent;
    const toHost = new Mat4().copy(host.getWorldTransform()).invert();
    const parts = [];
    const walk = e => {
        if (!e.enabled || keep(e)) return;
        const r = e.render;
        if (r && r.enabled && r.meshInstances.length && r.meshInstances.every(mergeable)) parts.push(r);
        for (const c of e.children) walk(c);
    };
    for (const root of roots) walk(root);

    // One bucket per material + vertex layout + shadow flags + layers.
    const buckets = new Map();
    for (const r of parts) for (const mi of r.meshInstances) {
        const els = mi.mesh.vertexBuffer.format.elements;
        const key = [mi.material.id, els.map(e => e.name + e.numComponents).join(","), r.castShadows, r.receiveShadows, r.layers.join(",")].join("|");
        if (!buckets.has(key)) buckets.set(key, {r, els, list: []});
        buckets.get(key).list.push(mi);
    }

    const m = new Mat4(), nm = new Mat3(), v = new Vec3();
    let made = 0;
    for (const {r, els, list} of buckets.values()) {
        let nv = 0, ni = 0;
        for (const mi of list) {
            const p = mi.mesh.primitive[0];
            nv += mi.mesh.vertexBuffer.numVertices;
            ni += p.indexed ? p.count : mi.mesh.vertexBuffer.numVertices;
        }
        const streams = els.map(el => ({el, data: new Float32Array(nv * el.numComponents)}));
        const indices = new Uint32Array(ni);
        let vo = 0, io = 0;
        for (const mi of list) {
            const mesh = mi.mesh, count = mesh.vertexBuffer.numVertices, p = mesh.primitive[0];
            m.mul2(toHost, mi.node.getWorldTransform());
            nm.invertMat4(m).transpose();
            const d = m.data, flip = d[0] * (d[5] * d[10] - d[6] * d[9]) - d[4] * (d[1] * d[10] - d[2] * d[9]) + d[8] * (d[1] * d[6] - d[2] * d[5]) < 0;
            for (const {el, data} of streams) {
                const n = el.numComponents, raw = new Float32Array(count * n), k = NORM[el.dataType];
                mesh.getVertexStream(el.name, raw);
                for (let i = 0; i < count; i++) {
                    const o = (vo + i) * n;
                    for (let c = 0; c < n; c++) {
                        let x = raw[i * n + c];
                        if (el.normalize && k) x = Math.max(x / k, -1);
                        data[o + c] = x;
                    }
                    if (el.name === "POSITION") {
                        m.transformPoint(v.set(data[o], data[o + 1], data[o + 2]), v);
                        data[o] = v.x; data[o + 1] = v.y; data[o + 2] = v.z;
                    } else if (el.name === "NORMAL" || el.name === "TANGENT") {
                        v.set(data[o], data[o + 1], data[o + 2]);
                        if (el.name === "NORMAL") nm.transformVector(v, v); else m.transformVector(v, v);
                        v.normalize();
                        data[o] = v.x; data[o + 1] = v.y; data[o + 2] = v.z;
                        if (el.name === "TANGENT" && n === 4 && flip) data[o + 3] = -data[o + 3];
                    }
                }
            }
            if (p.indexed) {
                // Typed, not a plain array: a plain array costs 2-4x the memory and all of it is garbage.
                const all = new Uint32Array(Math.max(mesh._geometryData?.indices ? mesh._geometryData.indexCount : 0, mesh.indexBuffer[0]?.numIndices || 0));
                mesh.getIndices(all);
                const base = p.base, bv = (p.baseVertex || 0) + vo;
                for (let i = 0; i < p.count; i += 3) {
                    indices[io + i] = all[base + i] + bv;
                    indices[io + i + 1] = all[base + i + (flip ? 2 : 1)] + bv;
                    indices[io + i + 2] = all[base + i + (flip ? 1 : 2)] + bv;
                }
                io += p.count;
            } else {
                for (let i = 0; i < count; i += 3) {
                    indices[io + i] = vo + i;
                    indices[io + i + 1] = vo + i + (flip ? 2 : 1);
                    indices[io + i + 2] = vo + i + (flip ? 1 : 2);
                }
                io += count;
            }
            vo += count;
        }
        const mesh = new Mesh(app.graphicsDevice);
        for (const {el, data} of streams) mesh.setVertexStream(el.name, data, el.numComponents);
        mesh.setIndices(indices);
        mesh.update(PRIMITIVE_TRIANGLES);
        const e = new Entity(name + " " + list[0].material.name);
        e.addComponent("render", {meshInstances: [new MeshInstance(mesh, list[0].material)],
            castShadows: r.castShadows, receiveShadows: r.receiveShadows, layers: r.layers.slice()});
        host.addChild(e);
        made++;
    }
    for (const r of parts) r.enabled = false;
    return {parts: parts.length, draws: made};
}
