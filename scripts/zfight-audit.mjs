// Finds z-fighting in Blender-exported models: pairs of flat, axis-aligned faces that
// face the same way, lie within 2 mm of the same plane and overlap by a real area.
// Those flicker in the game (the depth buffer can't tell which is in front).
//
//   node scripts/zfight-audit.mjs models/arcade-*.glb
//
// Prints one line per pair of nodes/materials with the overlap area and where it is.
// Faces at an angle are not checked; the Blender builds are almost all boxes.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

const TOL = .002, MIN_AREA = 2e-5;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const clip = (poly, a, b) => {   // keep the part of poly left of edge a→b
    const out = [], side = p => (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0]);
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i+1) % poly.length], sp = side(p), sq = side(q);
        if (sp >= 0) out.push(p);
        if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0]-p[0])*t, p[1] + (q[1]-p[1])*t]); }
    }
    return out;
};
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i+1) % p.length]; s += a[0]*b[1] - b[0]*a[1]; } return s / 2; };
const ccw = t => area(t) < 0 ? [t[0], t[2], t[1]] : t;
const overlap = (t, u) => { let p = ccw(t); const q = ccw(u); for (let i = 0; i < 3 && p.length; i++) p = clip(p, q[i], q[(i+1)%3]); return p.length > 2 ? Math.abs(area(p)) : 0; };

for (const file of process.argv.slice(2)) {
    const doc = await io.read(file);
    const faces = [];   // {axis, sign, d, tri2d, min, max, who}
    for (const node of doc.getRoot().listNodes()) {
        const mesh = node.getMesh(); if (!mesh) continue;
        const m = node.getWorldMatrix();
        mesh.listPrimitives().forEach((prim, pi) => {
            const pos = prim.getAttribute('POSITION'), idx = prim.getIndices();
            const who = `${node.getName() || mesh.getName()}[${prim.getMaterial()?.getName() || pi}]`;
            const n = idx ? idx.getCount() : pos.getCount(), v = [], el = [];
            const P = i => { pos.getElement(i, el); const [x, y, z] = el; return [m[0]*x+m[4]*y+m[8]*z+m[12], m[1]*x+m[5]*y+m[9]*z+m[13], m[2]*x+m[6]*y+m[10]*z+m[14]]; };
            for (let i = 0; i + 2 < n; i += 3) {
                const [a, b, c] = [0, 1, 2].map(k => P(idx ? idx.getScalar(i + k) : i + k));
                const e1 = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], e2 = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
                const nn = [e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]];
                const len = Math.hypot(...nn); if (len < 1e-9) continue;
                const axis = nn.findIndex(x => Math.abs(x) / len > .9999); if (axis < 0) continue;
                const [u, w] = [0, 1, 2].filter(k => k !== axis), tri = [a, b, c].map(p => [p[u], p[w]]);
                faces.push({ axis, sign: Math.sign(nn[axis]), d: (a[axis] + b[axis] + c[axis]) / 3, tri, who,
                    min: [Math.min(...tri.map(p => p[0])), Math.min(...tri.map(p => p[1]))],
                    max: [Math.max(...tri.map(p => p[0])), Math.max(...tri.map(p => p[1]))] });
            }
        });
    }
    const buckets = new Map(), key = (f, k) => `${f.axis}${f.sign}:${k}`;
    for (const f of faces) { const k = key(f, Math.round(f.d / TOL)); (buckets.get(k) || buckets.set(k, []).get(k)).push(f); }
    const pairs = new Map();
    for (const f of faces) {
        const k0 = Math.round(f.d / TOL);
        for (const k of [k0, k0 + 1]) for (const g of buckets.get(key(f, k)) || []) {
            if (g === f || g.who === f.who || (k === k0 && g.who < f.who)) continue;   // each pair once, other objects only
            if (Math.abs(g.d - f.d) > TOL) continue;
            if (g.min[0] >= f.max[0] || f.min[0] >= g.max[0] || g.min[1] >= f.max[1] || f.min[1] >= g.max[1]) continue;
            const a = overlap(f.tri, g.tri); if (a < MIN_AREA) continue;
            const id = [f.who, g.who].sort().join('  vs  ');
            const r = pairs.get(id) || pairs.set(id, { area: 0, at: f, gap: Math.abs(g.d - f.d) }).get(id); r.area += a;
        }
    }
    console.log(`\n${file}: ${faces.length} flat faces, ${pairs.size} fighting pairs`);
    for (const [id, r] of [...pairs].sort((a, b) => b[1].area - a[1].area)) {
        const f = r.at, c = [0, 0, 0], [u, w] = [0, 1, 2].filter(k => k !== f.axis);
        c[f.axis] = f.d; c[u] = (f.min[0] + f.max[0]) / 2; c[w] = (f.min[1] + f.max[1]) / 2;
        console.log(`  ${(r.area * 1e4).toFixed(1).padStart(7)} cm²  ${'xyz'[f.axis]}${f.sign > 0 ? '+' : '-'} gap ${(r.gap * 1000).toFixed(2)} mm  at (${c.map(x => x.toFixed(3)).join(', ')})  ${id}`);
    }
}
