// Basket Case moved to the south-row bay at x 17.65 (2026-12-07, swapped with Critter Crack Shot).
// That bay is 11.8 m wide, so the side prize hutch west of the barn (local x -8.9…-5.3, z 1.3…3.4)
// would push into Bottle Wrangler. This removes the hutch from the shipped model and keeps the barn,
// including the bushel of plush on the barn's corner beam (x -5.6…-5.0, above y 4.75).
// The original model is in git history (game/models/basket-case.glb before this date).
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/basket-case.glb', doc=await io.read(path);
let removed=0;
for(const node of doc.getRoot().listNodes()){
 if(/^Prize award/.test(node.getName()))continue;
 const matrix=node.getWorldMatrix();
 for(const prim of node.getMesh()?.listPrimitives()??[]){
  const pos=prim.getAttribute('POSITION'), indices=prim.getIndices(), arr=indices?.getArray();
  if(!arr) continue;
  const inside=new Uint8Array(pos.getCount()),v=[];
  for(let i=0;i<inside.length;i++){
   pos.getElement(i,v);
   const axis=k=>matrix[k]*v[0]+matrix[k+4]*v[1]+matrix[k+8]*v[2]+matrix[k+12];
   const x=axis(0),y=axis(1),z=axis(2);
   inside[i]=z>1.25&&z<3.45&&(x<-5.62||x<-5.3&&y<4.75);
  }
  const keep=[];
  for(let i=0;i<arr.length;i+=3){if(inside[arr[i]]&&inside[arr[i+1]]&&inside[arr[i+2]])removed++;else keep.push(arr[i],arr[i+1],arr[i+2]);}
  if(keep.length===0)prim.dispose();else if(keep.length!==arr.length)prim.setIndices(indices.clone().setArray(new arr.constructor(keep)));
 }
}
if(removed){await io.write(path,doc);console.log('Removed triangles:',removed);}else console.log('Nothing to remove (already stripped?)');
