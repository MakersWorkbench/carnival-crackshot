// Bring the Mallard Lake gallery's two prize cases forward in the shipped midway.glb (2026-12-08).
// The cases (hero_detail.py, x +-5.72) stood about .7 m behind the counters either side of them, tucked into the gap.
// Now their fronts line up with the counter fronts (z 2.21) and each sits in the middle of its gap, which is
// not quite centred on +-5.72. The wicker drum and milk tins in front of each case move with it.
//
// midway.glb is one merged mesh per material, so pieces are found by position: a connected piece moves when
// every one of its vertices lies inside a case's region (so floors, pillars and counters, which run past it, stay).
//
//   node scripts/nudge-gallery-cases.mjs [--dry]
//
// Safe to rerun: the file's extras record it. Rerun after any Blender re-export of midway.glb.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/midway.glb', doc=await io.read(path), dry=process.argv.includes('--dry');
const root=doc.getRoot();
if(root.getExtras().galleryCasesNudged&&!dry){console.log('Gallery cases already moved.');process.exit(0);}

const DZ=.7;
// Gap centres measured between the counter ends: Lobster Derby -6.94 to gallery -5.05, gallery 5.05 to Paper Punch 6.84.
const CASES=[{x0:-5.72,to:-5.995,side:-1},{x0:5.72,to:5.945,side:1}];
const regions=CASES.flatMap(({x0,to,side})=>{
 const d=[to-x0,0,DZ];
 return [
  {name:`case ${x0}`,d,x:[x0-.86,x0+.86],y:[1.0,4.75],z:[.7,1.75]},
  {name:`drum and tins ${x0}`,d,x:[x0+side*.15-.62,x0+side*.15+.62],y:[-.05,1.95],z:[1.9,3.2]},
 ];
});
const inside=(r,x,y,z)=>x>=r.x[0]&&x<=r.x[1]&&y>=r.y[0]&&y<=r.y[1]&&z>=r.z[0]&&z<=r.z[1];

const report=[], seen=new Set();
for(const node of root.listNodes()){
 const mesh=node.getMesh(); if(!mesh)continue;
 const m=node.getWorldMatrix();
 // Rigid transforms only (one node turns Blender's z-up into y-up): world = R*local + t, so a world move d is R^T*d locally.
 if([0,4,8].some(k=>Math.abs(Math.hypot(m[k],m[k+1],m[k+2])-1)>1e-4)){console.log('skip scaled node',node.getName());continue;}
 const W=(P,i)=>[0,1,2].map(r=>m[r]*P[i*3]+m[4+r]*P[i*3+1]+m[8+r]*P[i*3+2]+m[12+r]);
 const toLocal=d=>[0,1,2].map(c=>m[c*4]*d[0]+m[c*4+1]*d[1]+m[c*4+2]*d[2]);
 for(const prim of mesh.listPrimitives()){
  const mat=prim.getMaterial()?.getName()??'';
  const pos=prim.getAttribute('POSITION'), idx=prim.getIndices(); if(!pos||!idx||seen.has(pos))continue;
  seen.add(pos);   // an accessor shared by two primitives moves once
  const n=pos.getCount(), arr=idx.getArray(), P=pos.getArray();
  const par=Int32Array.from({length:n},(_,i)=>i), f=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i;};
  for(let t=0;t<arr.length;t+=3){const a=f(arr[t]);par[f(arr[t+1])]=a;par[f(arr[t+2])]=a;}
  // A piece's region: the one region holding all of its vertices, or none.
  const reg=new Map();
  for(let i=0;i<n;i++){
   const r=f(i), cur=reg.get(r); if(cur===null)continue;
   const [x,y,z]=W(P,i);
   if(cur===undefined)reg.set(r,regions.find(g=>inside(g,x,y,z))??null);
   else if(!inside(cur,x,y,z))reg.set(r,null);
  }
  const moved=new Map();
  for(let i=0;i<n;i++){
   const g=reg.get(f(i)); if(!g)continue;
   const k=g.name+' / '+mat, b=moved.get(k)??{v:0,x0:1e9,x1:-1e9,y0:1e9,y1:-1e9,z0:1e9,z1:-1e9};
   const [x,y,z]=W(P,i); b.v++;
   b.x0=Math.min(b.x0,x);b.x1=Math.max(b.x1,x);b.y0=Math.min(b.y0,y);b.y1=Math.max(b.y1,y);b.z0=Math.min(b.z0,z);b.z1=Math.max(b.z1,z);moved.set(k,b);
   if(!dry){const l=toLocal(g.d);P[i*3]+=l[0];P[i*3+1]+=l[1];P[i*3+2]+=l[2];}
  }
  if(!dry&&moved.size)pos.setArray(P);
  for(const [k,b] of moved)report.push(`${k}: ${b.v} verts, x ${b.x0.toFixed(2)}..${b.x1.toFixed(2)} y ${b.y0.toFixed(2)}..${b.y1.toFixed(2)} z ${b.z0.toFixed(2)}..${b.z1.toFixed(2)}`);
 }
}
console.log(report.sort().join('\n'));
if(dry)process.exit(0);
root.setExtras({...root.getExtras(),galleryCasesNudged:true});
await io.write(path,doc);
console.log('Wrote',path);
