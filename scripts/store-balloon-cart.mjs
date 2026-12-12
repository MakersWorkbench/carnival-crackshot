// The balloon cart is merged by material into midway.glb. Retain its Blender source for re-use.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {compactPrimitive} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const file='models/midway.glb',doc=await io.read(file),root=doc.getRoot();
if(root.getExtras().cartStored)process.exit(0);
let removed=0;
for(const node of root.listNodes()){
    const m=node.getWorldMatrix();
    for(const p of node.getMesh()?.listPrimitives()??[]){
        const a=p.getAttribute("POSITION"),v=[],inside=new Uint8Array(a.getCount());
        for(let i=0;i<inside.length;i++){
            a.getElement(i,v);
            const axis=k=>m[k]*v[0]+m[k+4]*v[1]+m[k+8]*v[2]+m[k+12];
            inside[i]=Math.abs(axis(0)+26.5)<1.3&&Math.abs(axis(2)-12.5)<1.3&&axis(1)>-.04&&axis(1)<4.25;
        }
        const idx=p.getIndices(),arr=idx.getArray(),keep=[];
        for(let j=0;j<arr.length;j+=3){
            if(inside[arr[j]]&&inside[arr[j+1]]&&inside[arr[j+2]])continue;
            keep.push(arr[j],arr[j+1],arr[j+2]);
        }
        if(keep.length===arr.length)continue;
        console.log(node.getName(),p.getMaterial().getName(),(arr.length-keep.length)/3);
        removed+=arr.length-keep.length;
        if(!keep.length)node.getMesh().removePrimitive(p);
        else {p.setIndices(idx.clone().setArray(new arr.constructor(keep)));compactPrimitive(p);}
    }
}
if(removed&&process.argv.includes("--apply")){
    root.setExtras({...root.getExtras(),cartStored:true});
    await io.write(file,doc);
}
