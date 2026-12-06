import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/midway.glb', doc=await io.read(path);
const critterSite=process.argv.includes("--critter");
const fishSite=process.argv.includes("--fish");
let removed=0;
for(const node of doc.getRoot().listNodes()){
 const matrix=node.getWorldMatrix();
 for(const prim of node.getMesh()?.listPrimitives()??[]){
  const pos=prim.getAttribute('POSITION'), indices=prim.getIndices(), arr=indices?.getArray();
  if(!arr) continue;
  const inside=new Uint8Array(pos.getCount()),v=[];
  for(let i=0;i<inside.length;i++){
   pos.getElement(i,v);
   const axis=k=>matrix[k]*v[0]+matrix[k+4]*v[1]+matrix[k+8]*v[2]+matrix[k+12];
   inside[i]=(critterSite ? axis(0)>11.75 && axis(0)<23.55 : fishSite ? axis(0)>-23.55 && axis(0)<-11.75 : Math.abs(axis(0))>23.9&&Math.abs(axis(0))<36.35)&&axis(2)>17.36&&axis(2)<22.1&&axis(1)>-.02&&axis(1)<5.7;
  }
  const keep=[];
  for(let i=0;i<arr.length;i+=3){if(inside[arr[i]]&&inside[arr[i+1]]&&inside[arr[i+2]])removed++;else keep.push(arr[i],arr[i+1],arr[i+2]);}
  if(keep.length===0)prim.dispose();else if(keep.length!==arr.length)prim.setIndices(indices.clone().setArray(new arr.constructor(keep)));
 }
}
if(removed){await io.write(path,doc);console.log('Removed triangles:',removed);}

