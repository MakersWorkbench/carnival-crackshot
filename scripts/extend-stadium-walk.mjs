// Shift the existing rear fairground away from the new promenade in the batched delivery mesh.
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptEncoder,MeshoptDecoder} from "meshoptimizer";
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const path="models/midway.glb", doc=await io.read(path), root=doc.getRoot();
if(root.getExtras().stadiumWalk)process.exit(0);
for(const node of root.listNodes()){
    const matrix=node.getWorldMatrix();
    for(const prim of node.getMesh()?.listPrimitives()??[]){
        if(prim.getMaterial()?.getName().includes("Trampled fairground grass"))continue;
        const positions=prim.getAttribute("POSITION");
        const used=new Set(prim.getIndices().getArray());
        let copy;
        for(const index of used){
            const p=positions.getElement(index,[]);
            const z=matrix[2]*p[0]+matrix[6]*p[1]+matrix[10]*p[2]+matrix[14];
            // Tall trees have low branches before the edge of their lot. Other rear
            // attractions (including the relocated carousel) start beyond z=27.
            if(z<(node.getName().startsWith("Fairground perimeter")?22:27))continue;
            copy??=positions.clone();
            for(let axis=0;axis<3;axis++)p[axis]+=30*matrix[axis*4+2];
            copy.setElement(index,p);
        }
        if(copy)prim.setAttribute("POSITION",copy);
    }
}
root.setExtras({...root.getExtras(),stadiumWalk:true});
await io.write(path,doc);
