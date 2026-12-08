// Critter Crack Shot moved to the north row's west end (root x -36.3, z 0, facing south) on 2026-12-07,
// swapped with Basket Case. Two things in the midway model were in its way:
//  1. A perimeter fir at (-33.4, -15.7), inside the booth's back half (the booth runs back to z -18.9).
//  2. The north-row festoon run between the masts at x -45.2 and -30.2 (z 4.15) hung at 6.85 with a .55 sag,
//     across the marquee (lamps to y 6.6-6.8, 0.2-0.4 m behind the string). It is re-hung the way the south
//     row was (scripts/rehang-festoons.mjs) when Critter stood there: ends at 7.15, sag .3.
// Each festoon piece (cable, socket, bulb) is matched to the run's curve and lifted by (new y - old y) at its t.
//
//   node scripts/clear-critter-site.mjs [--dry]
// Safe to rerun: the file's extras record it.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/midway.glb', doc=await io.read(path), dry=process.argv.includes('--dry');
const root=doc.getRoot();
if(root.getExtras().critterSiteCleared&&!dry){console.log('Critter site already cleared.');process.exit(0);}

const NZ=4.15, P=[-45.2,6.85,NZ], Q=[-30.2,6.85,NZ], SAG=.55, NP=[-45.2,7.15,NZ], NQ=[-30.2,7.15,NZ], NSAG=.3;
const yAt=(p,q,sag,t)=>p[1]+(q[1]-p[1])*t-sag*4*t*(1-t);
const LAMP_MATS=new Set(['Blackened iron','Tarnished brass','Tungsten bulb','Cherry festoon','Teal festoon lamp']);
const TREE_MATS=new Set(['Deep foliage','Pine needles','Tree bark']);
const TREE={x0:-35.2,x1:-31.6,z0:-17.4,z1:-13.9};
// Lamps hang .15+.068 under the cable; the cable is the top.
const onRun=([x,y,z])=>{
 const t=(x-P[0])/(Q[0]-P[0]); if(t<-.01||t>1.01||Math.abs(z-NZ)>.2)return null;
 const tc=Math.min(1,Math.max(0,t)), dy=y-yAt(P,Q,SAG,tc);
 return dy>=-.26&&dy<=.05?yAt(NP,NQ,NSAG,tc)-yAt(P,Q,SAG,tc):null;
};
let treeTris=0; const stats=[];
for(const node of root.listNodes()){
 const mesh=node.getMesh(); if(!mesh)continue;
 const m=node.getWorldMatrix();
 for(const prim of mesh.listPrimitives()){
  const mat=prim.getMaterial()?.getName()??'';
  const pos=prim.getAttribute('POSITION'), idx=prim.getIndices(); if(!pos||!idx)continue;
  const n=pos.getCount(), arr=idx.getArray(), v=[0,0,0], W=new Float64Array(n*3);
  for(let i=0;i<n;i++){
   pos.getElement(i,v);
   W[i*3]=m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12];W[i*3+1]=m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13];W[i*3+2]=m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14];
  }
  if(TREE_MATS.has(mat)){
   // By triangle centre: the lower boughs' cap triangles reach past the box (to x -35.7) from the trunk.
   const inBox=(i,j,k)=>{const x=(W[i*3]+W[j*3]+W[k*3])/3, z=(W[i*3+2]+W[j*3+2]+W[k*3+2])/3;return x>TREE.x0&&x<TREE.x1&&z>TREE.z0&&z<TREE.z1;};
   const keep=[];
   for(let t=0;t<arr.length;t+=3){if(inBox(arr[t],arr[t+1],arr[t+2]))treeTris++;else keep.push(arr[t],arr[t+1],arr[t+2]);}
   if(!dry&&keep.length!==arr.length){if(keep.length===0)prim.dispose();else prim.setIndices(idx.clone().setArray(new arr.constructor(keep)));}
   continue;
  }
  if(!LAMP_MATS.has(mat))continue;
  // Connected pieces: a piece moves only if every vertex lies on the run (a cable carried past a mast
  // moves the vertices that do, and keeps the rest).
  const par=Int32Array.from({length:n},(_,i)=>i), f=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i;};
  for(let t=0;t<arr.length;t+=3){const a=f(arr[t]);par[f(arr[t+1])]=a;par[f(arr[t+2])]=a;}
  const pieces=new Map(); for(let t=0;t<arr.length;t++){const r=f(arr[t]);if(!pieces.has(r))pieces.set(r,new Set());pieces.get(r).add(arr[t]);}
  let moved=0,nPieces=0;
  for(const set of pieces.values()){
   const ids=[...set], ds=ids.map(i=>onRun([W[i*3],W[i*3+1],W[i*3+2]]));
   const hits=ds.filter(d=>d!==null).length; if(!hits)continue;
   if(hits<ds.length&&mat!=='Blackened iron'&&mat!=='Cherry festoon')continue;   // only cables may straddle the run's end
   ids.forEach((i,k)=>{const d=ds[k];if(d===null||Math.abs(d)<1e-5)return;pos.getElement(i,v);v[0]+=m[1]*d;v[1]+=m[5]*d;v[2]+=m[9]*d;if(!dry)pos.setElement(i,v);moved++;});
   nPieces++;
  }
  if(moved)stats.push(`${node.getName()} / ${mat}: ${nPieces} pieces, ${moved} vertices`);
 }
}
console.log('tree triangles:',treeTris);console.log(stats.join('\n')||'no festoon matched');
if(dry){console.log('(dry run)');process.exit(0);}
if(!treeTris||!stats.length){console.log('Refusing: expected both the tree and the festoon run.');process.exit(1);}
root.setExtras({...root.getExtras(),critterSiteCleared:true});
await io.write(path,doc);console.log('written');
