// Run from game after stadium-widen. Move the grove behind the new cabins.
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptEncoder,MeshoptDecoder} from "meshoptimizer";
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const path="models/midway.glb",doc=await io.read(path),root=doc.getRoot();

if(root.getExtras().harbor)process.exit(0);
for(const node of root.listNodes()){
    const m=node.getWorldMatrix();
    for(const p of node.getMesh()?.listPrimitives()??[]){
        if(!/foliage|Tree bark/.test(p.getMaterial().getName()))continue;
        const a=p.getAttribute("POSITION").clone(),v=[];
        let moved=0;
        for(let i=0;i<a.getCount();i++){
            a.getElement(i,v);
            const [x,z]=[0,2].map(k=>m[k]*v[0]+m[4+k]*v[1]+m[8+k]*v[2]+m[12+k]);
            if(x>-26&&x<-2&&z>55&&z<87){
                a.setElement(i,v.map((q,j)=>q+33*m[4*j+2]));
                moved++;
            }
        }
        if(moved){console.log(p.getMaterial().getName(),moved);p.setAttribute("POSITION",a);}
        else a.dispose();
    }
}

root.setExtras({...root.getExtras(),harbor:true});
await io.write("models/harbor-midway.glb",doc);
