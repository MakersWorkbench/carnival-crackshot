// Remove the six hay-bale seats from the centre of the avenue in the already-batched midway export
// (2026-12-07). The source builder (Assets/Booth/midway_avenue.py) no longer places them either.
// Only straw and twine triangles within reach of each bale spot go; bunting twine elsewhere stays.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/midway.glb', doc=await io.read(path);
const HAY=[[-33.6,9.6],[-20.2,10.4],[-9.5,11.6],[10.5,9.8],[21.0,11.2],[33.8,10.2]];
const mats=/^(Baled straw|Bale twine|Loose straw (gold|pale|weathered))$/;
let removed=0;
for(const node of doc.getRoot().listNodes()){
    const m=node.getWorldMatrix();
    for(const prim of node.getMesh()?.listPrimitives()??[]){
        if(!mats.test(prim.getMaterial()?.getName()??''))continue;
        const indices=prim.getIndices(), arr=indices?.getArray();
        if(!arr)continue;
        const pos=prim.getAttribute('POSITION'), inside=new Uint8Array(pos.getCount()),v=[];
        for(let i=0;i<inside.length;i++){
            pos.getElement(i,v);
            const axis=k=>m[k]*v[0]+m[k+4]*v[1]+m[k+8]*v[2]+m[k+12];
            const x=axis(0), y=axis(1), z=axis(2);
            inside[i]=y<1.3 && HAY.some(([hx,hz])=>Math.abs(x-hx)<1.6&&z>hz-.9&&z<hz+1.9);
        }
        const keep=[];
        for(let i=0;i<arr.length;i+=3){
            if(inside[arr[i]]&&inside[arr[i+1]]&&inside[arr[i+2]])removed++;
            else keep.push(arr[i],arr[i+1],arr[i+2]);
        }
        if(!keep.length)prim.dispose();
        else if(keep.length!==arr.length)prim.setIndices(indices.clone().setArray(new arr.constructor(keep)));
    }
}
if(removed)await io.write(path,doc);
console.log({removed});
