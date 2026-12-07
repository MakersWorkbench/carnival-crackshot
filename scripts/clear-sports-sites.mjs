// Apply the Sports Midway layout to the already-batched midway export.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/midway.glb', doc=await io.read(path);
let removed=0,moved=0;
for(const node of doc.getRoot().listNodes()){
    const m=node.getWorldMatrix();
    for(const prim of node.getMesh()?.listPrimitives()??[]){
        const indices=prim.getIndices(), arr=indices?.getArray();
        if(!arr)continue;
        const pos=prim.getAttribute('POSITION'), inside=new Uint8Array(pos.getCount()),v=[];
        // Some materials share position buffers. Keep edits local to this primitive.
        let changed;
        for(let i=0;i<inside.length;i++){
            pos.getElement(i,v);
            const axis=k=>m[k]*v[0]+m[k+4]*v[1]+m[k+8]*v[2]+m[k+12];
            const x=axis(0), y=axis(1), z=axis(2);
            inside[i]=Math.abs(Math.abs(x)-8.65)<3.16 && z>17.29 && z<22.14 && y>-.02 && y<5.7;
            if(Math.hypot(x,z-22.2)<3.52 && y>=.005 && y<5.65){
                changed??=pos.clone();
                for(let k=0;k<3;k++)v[k]+=9.8*m[4*k+2];
                changed.setElement(i,v);moved++;
            }
        }
        if(changed)prim.setAttribute('POSITION',changed);
        const keep=[];
        for(let i=0;i<arr.length;i+=3){
            if(inside[arr[i]]&&inside[arr[i+1]]&&inside[arr[i+2]])removed++;
            else keep.push(arr[i],arr[i+1],arr[i+2]);
        }
        if(!keep.length)prim.dispose();
        else if(keep.length!==arr.length)prim.setIndices(indices.clone().setArray(new arr.constructor(keep)));
    }
}
if(removed||moved)await io.write(path,doc);
console.log({removed,moved});

