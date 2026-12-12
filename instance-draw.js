import { BUFFER_DYNAMIC, Entity, Mat4, MeshInstance, VertexBuffer, VertexFormat } from "playcanvas";

// Draws many copies of one mesh in a single call, for pieces the game moves one by one (ducks on
// the pond, duckpins). static-batch.js can't merge those, since they move. The entities stay
// exactly as they are, so the game keeps moving, hiding and scaling them and every hit, score and
// fall still reads them; only their render components stop drawing. Before each frame is drawn,
// the copies are rewritten from the entities that are enabled, at their current transforms.
//
// Pieces are grouped by material and mesh. With `sameShape`, pieces whose meshes are separate
// objects but the same geometry (each duckpin merged on its own by batchStatic) share the first
// one's mesh: same vertex and index counts, and the same local frame relative to their entity.
// Copies aren't culled one by one: the whole set draws whenever it is in the layer.
export function instanceRenders(app, name, host, entities, {sameShape = false} = {}) {
    const groups = new Map();
    for (const e of entities) {
        const r = e.render;
        if (!r || !r.enabled) continue;
        for (const mi of r.meshInstances) {
            const p = mi.mesh.primitive[0];
            const shape = sameShape ? `${mi.mesh.vertexBuffer.numVertices}/${p.count}/${p.base}` : mi.mesh.id;
            const key = `${mi.material.id}|${shape}|${r.castShadows}|${r.receiveShadows}|${r.layers.join(",")}`;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push({r, mi});
        }
    }
    const device = app.graphicsDevice, sets = [], hidden = new Set();
    for (const list of groups.values()) {
        if (list.length < 2) continue;
        const {r, mi} = list[0];
        const inst = new MeshInstance(mi.mesh, mi.material);
        const vb = new VertexBuffer(device, VertexFormat.getDefaultInstancingFormat(device), list.length, {usage: BUFFER_DYNAMIC});
        inst.setInstancing(vb);
        inst.instancingCount = 0;
        inst.cull = false;
        const e = new Entity(name + " " + mi.material.name);
        e.addComponent("render", {meshInstances: [inst], castShadows: r.castShadows, receiveShadows: r.receiveShadows, layers: r.layers.slice()});
        host.addChild(e);
        sets.push({inst, vb, data: new Float32Array(list.length * 16), pieces: list.map(({r, mi}) => ({entity: r.entity, node: mi.node}))});
        for (const x of list) hidden.add(x.r);
    }
    for (const r of hidden) r.enabled = false;

    const toHost = new Mat4(), m = new Mat4();
    const sync = () => {
        toHost.copy(host.getWorldTransform()).invert();
        for (const s of sets) {
            let n = 0;
            for (const {entity, node} of s.pieces) {
                if (!entity.enabled) continue;   // false when it or any parent is disabled
                m.mul2(toHost, node.getWorldTransform());
                s.data.set(m.data, n++ * 16);
            }
            s.vb.setData(s.data);
            s.inst.instancingCount = n;
        }
    };
    sync();
    app.on("prerender", sync);
    return {sets: sets.length, pieces: hidden.size, destroy() { app.off("prerender", sync); }};
}
