// Moves the two festoon masts that stood dead centre in front of the ring booths (x = +-30.2, z = 17.35) so the
// player can stand centred on each game. The mast, its footing, bands, finial and flag are translated to a new x;
// the strings that ran to the old mast top now hang from a short walnut outrigger arm.
//
//   node scripts/move-ring-masts.mjs [--dry]
//
// midway.glb is one merged mesh per material, so mast pieces are found by position: every triangle whose three
// vertices lie within 0.3 m of the old mast axis, with a vertex moved only when all of its triangles are such
// triangles (cable ends touch the mast axis but their rod sides reach further, so they stay put).
// Safe to rerun: the file's extras record the move.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/midway.glb', doc=await io.read(path), dry=process.argv.includes('--dry');
const root=doc.getRoot();
const critterSite=process.argv.includes("--critter");
const fishSite=process.argv.includes("--fish");
const sportsSite=process.argv.includes("--sports");
const marker=sportsSite?"sportsMastMoved":critterSite?"critterMastMoved":fishSite?"fishMastMoved":"ringMastsMoved";
if(root.getExtras()[marker]&&!dry){console.log('Masts already moved.');process.exit(0);}
const Z=17.35, MOVES=sportsSite?[{x:-5.8,to:-4.02}]:critterSite?[{x:17.5,to:23.1}]:fishSite?[{x:-17.5,to:-23.1}]:[{x:30.2,to:35.6},{x:-30.2,to:-24.6}], RADIUS=.34, TOP=8.6;
const stats=[];
for(const node of root.listNodes()){
 const mesh=node.getMesh(); if(!mesh)continue;
 const m=node.getWorldMatrix();
 const len=(a,b,c)=>Math.hypot(a,b,c);
 if(Math.abs(len(m[0],m[1],m[2])-1)>1e-4||Math.abs(len(m[4],m[5],m[6])-1)>1e-4||Math.abs(len(m[8],m[9],m[10])-1)>1e-4){console.log('skip scaled node',node.getName());continue;}
 for(const prim of mesh.listPrimitives()){
  const pos=prim.getAttribute('POSITION'), idx=prim.getIndices(); if(!pos||!idx)continue;
  const arr=idx.getArray(), v=[0,0,0], n=pos.getCount();
  const wx=new Float32Array(n),wy=new Float32Array(n),wz=new Float32Array(n);
  for(let i=0;i<n;i++){pos.getElement(i,v);wx[i]=m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12];wy[i]=m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13];wz[i]=m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14];}
  for(const mv of MOVES){
   const near=new Uint8Array(n);
   for(let i=0;i<n;i++)near[i]=wy[i]>-.05&&wy[i]<TOP&&Math.hypot(wx[i]-mv.x,wz[i]-Z)<(wy[i]>7.4?.85:RADIUS)?1:0;
   const total=new Uint16Array(n),good=new Uint16Array(n);
   for(let t=0;t<arr.length;t+=3){
    const a=arr[t],b=arr[t+1],c=arr[t+2], ok=near[a]&&near[b]&&near[c]?1:0;
    for(const i of [a,b,c]){total[i]++;good[i]+=ok;}
   }
   const mat=prim.getMaterial()?.getName();
   if(mat==='Bale twine'){continue;}
   if(mat==='Blackened iron')for(let i=0;i<n;i++)if(wy[i]>.5)near[i]=0;
   let moved=0,ymin=1e9,ymax=-1e9,rmax=0;const dx=mv.to-mv.x;
   for(let i=0;i<n;i++){
    if(near[i]&&total[i]>0&&good[i]===total[i]){pos.getElement(i,v);v[0]+=m[0]*dx;v[1]+=m[4]*dx;v[2]+=m[8]*dx;pos.setElement(i,v);moved++;ymin=Math.min(ymin,wy[i]);ymax=Math.max(ymax,wy[i]);rmax=Math.max(rmax,Math.hypot(wx[i]-mv.x,wz[i]-Z));}
   }
   if(moved)stats.push(`${node.getName()} / ${prim.getMaterial()?.getName()}: ${moved} vertices at x=${mv.x} y ${ymin.toFixed(2)}..${ymax.toFixed(2)} r<=${rmax.toFixed(2)}`);
  }
 }
}
console.log(stats.join('\n')||'nothing found');
if(dry)process.exit(0);

// Outrigger arm so the festoon strings keep their original anchor point. Since the 2026-12-07 re-hang the
// south strings and bunting tie on near the mast tops, so the arm sits at 7.22 and needs no drop hanger.
const mats=new Map(root.listMaterials().map(m=>[m.getName(),m]));
const wood=mats.get('Oiled walnut');
function boxMesh(name,material,cx,cy,cz,w,h,d){
 const P=[],N=[],U=[],I=[];
 const faces=[[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[0,0,1],[1,0,0]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[0,1,0],[1,0,0]]];
 const half=[w/2,h/2,d/2];
 for(const [nrm,u,vv] of faces){
  const base=P.length/3;
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   for(let k=0;k<3;k++)P.push([cx,cy,cz][k]+nrm[k]*half[k]+u[k]*a*half[k]+vv[k]*b*half[k]);
   N.push(...nrm);U.push(a*.5+.5,b*.5+.5);
  }
  I.push(base,base+1,base+2,base,base+2,base+3);
 }
 const flip=[];for(let i=0;i<I.length;i+=3){flip.push(I[i],I[i+2],I[i+1]);}
 const buf=root.listBuffers()[0];
 const mk=(arr,type,Ctor)=>doc.createAccessor().setType(type).setArray(new Ctor(arr)).setBuffer(buf);
 const prim=doc.createPrimitive().setMaterial(material)
  .setAttribute('POSITION',mk(P,'VEC3',Float32Array)).setAttribute('NORMAL',mk(N,'VEC3',Float32Array)).setAttribute('TEXCOORD_0',mk(U,'VEC2',Float32Array))
  .setIndices(mk(flip,'SCALAR',Uint16Array));
 const mesh=doc.createMesh(name).addPrimitive(prim);
 return doc.createNode(name).setMesh(mesh);
}
const scene=root.listScenes()[0];
for(const mv of MOVES){
 const mid=(mv.x+mv.to)/2, len=Math.abs(mv.x-mv.to);
 scene.addChild(boxMesh('Mast outrigger arm',wood,mid,7.22,Z,len,.16,.16));
}
root.setExtras({...root.getExtras(),[marker]:true});
await io.write(path,doc);
console.log('written');
