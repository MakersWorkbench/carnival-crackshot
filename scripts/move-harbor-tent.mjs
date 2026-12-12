// Run after harbor-clearance. Move the entire six-metre big top including its mast.
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptEncoder,MeshoptDecoder} from "meshoptimizer";
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const doc=await io.read("models/midway.glb"), root=doc.getRoot();
if(root.getExtras().tentCleared)process.exit();
let count=0;
for(const node of root.listNodes()){
    const m=node.getWorldMatrix(),scale=m[2]**2+m[6]**2+m[10]**2;
    for(const p of node.getMesh()?.listPrimitives()??[]){
        if(!["Aged ivory canvas","Oxide red enamel","Tarnished brass"].includes(p.getMaterial().getName()))continue;
        const a=p.getAttribute("POSITION").clone(),v=[];
        let moved=0;
        for(let i=0;i<a.getCount();i++){
            a.getElement(i,v);
            const [x,z]=[0,2].map(k=>m[k]*v[0]+m[4+k]*v[1]+m[8+k]*v[2]+m[12+k]);
            if(Math.hypot(x+19,z-68.8)>6.1)continue;
            a.setElement(i,v.map((q,j)=>q+24*m[4*j+2]/scale));
            moved++;
        }
        if(moved)p.setAttribute("POSITION",a);
        else a.dispose();
        count+=moved;
    }
}
if(count!==493)throw Error("Unexpected tent geometry "+count);
root.setExtras({...root.getExtras(),tentCleared:true});
await io.write("models/midway-tent.glb",doc);
