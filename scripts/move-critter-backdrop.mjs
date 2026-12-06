// Move the existing big top behind Woodland Hideaway in the batched shipping model.
// The same placement lives in build_midway.py for subsequent Blender exports.
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptDecoder, MeshoptEncoder} from "meshoptimizer";
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    "meshopt.decoder":MeshoptDecoder, "meshopt.encoder":MeshoptEncoder
});
const path="models/midway.glb", doc=await io.read(path);
const materials=new Set(["Aged ivory canvas","Oxide red enamel","Tarnished brass"]);
let count=0;
for(const node of doc.getRoot().listNodes()) {
    if(!["Midway skyline surfaces","Gallery and boardwalk surfaces","Side attractions surfaces"].includes(node.getName())) continue;
    const m=node.getWorldMatrix();
    for(const prim of node.getMesh().listPrimitives()) {
        if(!materials.has(prim.getMaterial()?.getName())) continue;
        const pos=prim.getAttribute("POSITION"), v=[];
        for(let i=0;i<pos.getCount();i++) {
            pos.getElement(i,v);
            const axis=k=>m[k]*v[0]+m[k+4]*v[1]+m[k+8]*v[2]+m[k+12];
            if(Math.hypot(axis(0)-25,axis(2)-32)>5.52 || axis(1)<-.01 || axis(1)>10.9) continue;
            // The batched scene nodes have rigid transforms. Map the world displacement
            // back through the rotation before editing their local vertices.
            for(let k=0;k<3;k++) v[k]+=17*m[k*4+2];
            pos.setElement(i,v);count++;
        }
    }
}
if(count) await io.write(path,doc);
console.log("Relocated big-top vertices:",count);

