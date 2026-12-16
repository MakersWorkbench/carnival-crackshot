// 2026-12-15: the straw walks lay on the trampled grass at the same height in places (both at y -0.079 in
// front of the Ticket Arcade on Midway 2), so the grass flickered through the straw. Every "Straw-strewn walk"
// primitive is raised so its lowest point is CLEAR above the grass; the straw keeps its own bumps and stays
// under the walnut boards (tops at -0.016).
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptEncoder,MeshoptDecoder} from "meshoptimizer";
import {dedup} from "@gltf-transform/functions";
import {PropertyType} from "@gltf-transform/core";
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const path="models/midway.glb", doc=await io.read(path), root=doc.getRoot();
if(root.getExtras().strawLifted){console.log("Already lifted");process.exit(0);}
const CLEAR=.02;
const worldY=(m,v)=>m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13];
// The grass height.
let grass=-1e9;
for(const n of root.listNodes())for(const p of n.getMesh()?.listPrimitives()??[]){
    if(p.getMaterial()?.getName()!=="Trampled fairground grass")continue;
    const pos=p.getAttribute("POSITION"),m=n.getWorldMatrix(),v=[0,0,0];
    for(let i=0;i<pos.getCount();i++){pos.getElement(i,v);grass=Math.max(grass,worldY(m,v));}
}
const floor=grass+CLEAR, shifted=new Set();
for(const n of root.listNodes())for(const p of n.getMesh()?.listPrimitives()??[]){
    if(p.getMaterial()?.getName()!=="Straw-strewn walk")continue;
    const m=n.getWorldMatrix(), src=p.getAttribute("POSITION"), v=[0,0,0];
    let low=1e9;for(const i of new Set(p.getIndices().getArray())){src.getElement(i,v);low=Math.min(low,worldY(m,v));}
    const dy=floor-low;
    console.log(n.getName(),"lowest",low.toFixed(3),"grass",grass.toFixed(3),dy>0?"raise "+(dy*100).toFixed(1)+" cm":"clear");
    if(dy<=0)continue;
    // World +y in the node's frame (rotation + translation only).
    const users=src.listParents().filter(q=>q.propertyType==="Primitive").length;
    if(users>1)throw new Error(n.getName()+": straw vertices are shared with "+(users-1)+" other primitive(s)");
    if(shifted.has(src)){console.log("  shares vertices already raised");continue;}
    const d=[m[1]*dy,m[5]*dy,m[9]*dy], pos=src;shifted.add(src);
    for(let i=0;i<pos.getCount();i++){pos.getElement(i,v);pos.setElement(i,[v[0]+d[0],v[1]+d[1],v[2]+d[2]]);}
    // Keep the accessor bounds right (the engine culls with them).
    if(pos.getMin)p.setAttribute("POSITION",pos);
}
root.setExtras({...root.getExtras(),strawLifted:true});
// The export stores repeated pictures once; without this the rewrite writes each copy out again (+3 MB).
await doc.transform(dedup({propertyTypes:[PropertyType.TEXTURE]}));
await io.write(path,doc);
console.log("Lifted the straw walks.");
