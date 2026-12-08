// Take the festoon masts, lamp strings and bunting out of the shipped midway.glb (2026-12-07).
// Every booth now has a prize case between it and the next, and the masts stand behind those cases; the masts,
// strings and bunting are built at runtime from one layout (avenue-festoons.js), so the baked set goes.
//
// midway.glb is one merged mesh per material, so pieces are found by position:
//  - Mast triangles: all three vertices within 0.34 m of a mast axis (0.85 m above y 7.4, where the flag flies),
//    on the mast materials only. Mast spots are where the masts stand now, after move-ring-masts.mjs moved some.
//  - The walnut outrigger arms move-ring-masts.mjs added (their own nodes) go whole.
//  - Strings and bunting: every vertex of a connected piece of a lamp or bunting material lies on one of the
//    festoon curves (midway_avenue.py, as re-hung by rehang-festoons.mjs and clear-critter-site.mjs).
//
//   node scripts/strip-festoons.mjs [--dry]
//
// Safe to rerun: the file's extras record it. First run: 32.7 MB -> 24.0 MB.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {compactPrimitive,prune} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/midway.glb', doc=await io.read(path), dry=process.argv.includes('--dry');
const root=doc.getRoot();
if(root.getExtras().festoonsStripped&&!dry){console.log('Festoons already stripped.');process.exit(0);}

const NZ=4.15, SZ=17.35;
const CROSS=[-36.6,-30.2,-17.5,-5.8,5.8,17.5,30.2,36.6];
const SOUTH_MASTS=[...new Set([...CROSS,-11.65,11.65,23.8])].sort((a,b)=>a-b);
const NORTH_MASTS=[-45.2,...CROSS.slice(1)];
// Where the masts stand now (move-ring-masts.mjs: 30.2->35.6, -30.2->-24.6, -17.5->-23.1, 17.5->23.1, -5.8->-4.02).
const MOVED={30.2:35.6,'-30.2':-24.6,'-17.5':-23.1,17.5:23.1,'-5.8':-4.02};
const MASTS=[...NORTH_MASTS.map(x=>[x,NZ]),...SOUTH_MASTS.map(x=>[MOVED[x]??x,SZ])];
const SPOTS=[...MASTS,...CROSS.map(x=>[x,SZ]),...NORTH_MASTS.map(x=>[x,NZ])];
let ends=0;
const MAST_MATS=new Set(['Oiled walnut','Blackened iron','Tarnished brass','Brushed honey brass','Oxide red enamel','Petrol blue paint','Avenue mustard enamel','Aged ivory canvas','Bale twine','Tungsten bulb','Cherry festoon','Teal festoon lamp']);

const curves=[];
const add=(kind,p,q,sag)=>curves.push({kind,p,q,sag});
for(let k=0;k<CROSS.length;k++)add('lamp',[NORTH_MASTS[k],6.95,NZ],[CROSS[k],7.25,SZ],1.25);
for(let i=0;i+1<SOUTH_MASTS.length;i++){const a=SOUTH_MASTS[i],b=SOUTH_MASTS[i+1];add('lamp',[a,7.15,SZ],[b,7.15,SZ],Math.min(.55,.026*(b-a)));}
add('lamp',[-45.2,7.15,NZ],[-30.2,7.15,NZ],.3);
add('lamp',[-30.2,6.85,NZ],[-17.5,6.85,NZ],.55);
add('lamp',[30.2,6.85,NZ],[36.6,6.85,NZ],.55);
for(let k=0;k+1<CROSS.length;k++){
 add('flag',[NORTH_MASTS[k],5.85,NZ],[CROSS[k+1],7.2,SZ],1);
 add('flag',[CROSS[k],7.2,SZ],[NORTH_MASTS[k+1],5.85,NZ],1);
}
const yAt=(p,q,sag,t)=>p[1]+(q[1]-p[1])*t-sag*4*t*(1-t);
const LAMP_MATS=new Set(['Blackened iron','Tarnished brass','Tungsten bulb','Cherry festoon','Teal festoon lamp']);
const FLAG_MATS=new Set(['Bale twine','Oxide red enamel','Aged ivory canvas','Petrol blue paint','Avenue mustard enamel','Avenue plum enamel']);
const RANGE={lamp:[-.3,.1],flag:[-.6,.12]}, PERP=.35, TPAD=.04;
const onCurve=(kind,[x,y,z])=>curves.some(c=>{
 if(c.kind!==kind)return false;
 const dx=c.q[0]-c.p[0], dz=c.q[2]-c.p[2], L2=dx*dx+dz*dz, t=((x-c.p[0])*dx+(z-c.p[2])*dz)/L2;
 if(t<-TPAD||t>1+TPAD)return false;
 const tc=Math.min(1,Math.max(0,t)), perp=Math.hypot(x-(c.p[0]+dx*tc),z-(c.p[2]+dz*tc)), dy=y-yAt(c.p,c.q,c.sag,tc);
 return perp<=PERP&&dy>=RANGE[kind][0]&&dy<=RANGE[kind][1];
});

// The outrigger arms.
let arms=0;
for(const node of root.listNodes())if(/^Mast outrigger/.test(node.getName())){
 const mesh=node.getMesh(); node.dispose(); if(mesh&&!mesh.listParents().some(p=>p.propertyType==='Node'))mesh.dispose(); arms++;
}

const stats=[], left=new Map();
for(const node of root.listNodes()){
 const mesh=node.getMesh(); if(!mesh)continue;
 const m=node.getWorldMatrix();
 if([0,4,8].some(k=>Math.abs(Math.hypot(m[k],m[k+1],m[k+2])-1)>1e-4)){console.log('skip scaled node',node.getName());continue;}
 for(const prim of mesh.listPrimitives()){
  const mat=prim.getMaterial()?.getName()??'';
  const kind=LAMP_MATS.has(mat)?'lamp':FLAG_MATS.has(mat)?'flag':null;
  if(!kind&&!MAST_MATS.has(mat))continue;
  const pos=prim.getAttribute('POSITION'), idx=prim.getIndices(); if(!pos||!idx)continue;
  const n=pos.getCount(), arr=idx.getArray(), v=[0,0,0], W=new Float64Array(n*3);
  for(let i=0;i<n;i++){
   pos.getElement(i,v);
   W[i*3]=m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12]; W[i*3+1]=m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13]; W[i*3+2]=m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14];
  }
  const drop=new Uint8Array(arr.length/3);
  // Mast triangles.
  let mastTris=0;
  if(MAST_MATS.has(mat)){
   const near=new Uint8Array(n);
   for(let i=0;i<n;i++){const x=W[i*3],y=W[i*3+1],z=W[i*3+2];
    near[i]=y>-.05&&y<8.6&&MASTS.some(([mx,mz])=>Math.hypot(x-mx,z-mz)<(y>7.4?.85:.34))?1:0;}
   const hy={};
   for(let t=0;t<arr.length;t+=3)if(near[arr[t]]&&near[arr[t+1]]&&near[arr[t+2]]){drop[t/3]=1;mastTris++;if(dry){const k=Math.floor(W[arr[t]*3+1]*2)/2;hy[k]=(hy[k]??0)+1;}}
   if(dry&&mastTris)console.log("  mast tris by height",mat,JSON.stringify(hy));
  }
  // String and bunting pieces.
  let pieces=0, pieceTris=0;
  if(kind){
   const par=Int32Array.from({length:n},(_,i)=>i), f=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i;};
   for(let t=0;t<arr.length;t+=3){const a=f(arr[t]);par[f(arr[t+1])]=a;par[f(arr[t+2])]=a;}
   const ok=new Map();
   for(let i=0;i<n;i++){const r=f(i); if(ok.get(r)===false)continue; ok.set(r,W[i*3+1]>4.3&&onCurve(kind,[W[i*3],W[i*3+1],W[i*3+2]]));}
   // String-end fittings left by the re-hangs: whole pieces high up, close to a mast spot (old or current), clear of
   // the entrance arches at x -46 and 39.
   const box=new Map();
   for(let i=0;i<n;i++){const r=f(i),x=W[i*3],y=W[i*3+1],z=W[i*3+2],b=box.get(r)??{x0:1e9,x1:-1e9,y0:1e9,y1:-1e9,sx:0,sz:0,k:0};
    b.x0=Math.min(b.x0,x);b.x1=Math.max(b.x1,x);b.y0=Math.min(b.y0,y);b.y1=Math.max(b.y1,y);b.sx+=x;b.sz+=z;b.k++;box.set(r,b);}
   for(const [r,b] of box)if(!ok.get(r)&&b.y0>6.4&&b.y1<9.2&&b.x0>-45.75&&b.x1<38.4&&SPOTS.some(([mx,mz])=>Math.hypot(b.sx/b.k-mx,b.sz/b.k-mz)<1)){ok.set(r,true);ends++;}
   const counted=new Set();
   for(let t=0;t<arr.length;t+=3){const r=f(arr[t]); if(ok.get(r)){if(!drop[t/3])pieceTris++; drop[t/3]=1; if(!counted.has(r)){counted.add(r);pieces++;}}}
   // Anything of these materials still hanging over the avenue: report it.
   for(let t=0;t<arr.length;t+=3){
    if(drop[t/3])continue;
    const ys=[0,1,2].map(k=>W[arr[t+k]*3+1]), zs=[0,1,2].map(k=>W[arr[t+k]*3+2]), xs=[0,1,2].map(k=>W[arr[t+k]*3]);
    if(Math.min(...ys)>4.3&&Math.min(...zs)>NZ-.5&&Math.max(...zs)<SZ+.5&&Math.max(...xs)<38.4&&Math.min(...xs)>-45.75){
     const b=left.get(mat)??{n:0,x0:1e9,x1:-1e9,y0:1e9,y1:-1e9,z0:1e9,z1:-1e9}; b.n++;
     b.x0=Math.min(b.x0,...xs);b.x1=Math.max(b.x1,...xs);b.y0=Math.min(b.y0,...ys);b.y1=Math.max(b.y1,...ys);b.z0=Math.min(b.z0,...zs);b.z1=Math.max(b.z1,...zs);left.set(mat,b);
    }
   }
  }
  const nDrop=drop.reduce((a,b)=>a+b,0);
  if(!nDrop)continue;
  stats.push(`${node.getName()} / ${mat}: ${mastTris} mast triangles, ${pieces} festoon pieces (${pieceTris} triangles)`);
  if(dry)continue;
  const keep=[]; for(let t=0;t<arr.length;t+=3)if(!drop[t/3])keep.push(arr[t],arr[t+1],arr[t+2]);
  const Ctor=n>65535?Uint32Array:Uint16Array;
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Ctor(keep)).setBuffer(idx.getBuffer()));
 }
}
console.log(`outrigger arms: ${arms}, string-end pieces by mast spots: ${ends}`);
console.log(stats.join('\n')||'nothing matched');
console.log('still over the avenue (y > 4.3) of those materials:');
for(const [mat,b] of left)console.log(`  ${mat}: ${b.n} triangles, x ${b.x0.toFixed(2)}..${b.x1.toFixed(2)} y ${b.y0.toFixed(2)}..${b.y1.toFixed(2)} z ${b.z0.toFixed(2)}..${b.z1.toFixed(2)}`);
if(dry)process.exit(0);
// Drop the vertices and the old index accessors the cut left behind (and materials nothing uses any more).
for(const mesh of root.listMeshes())for(const prim of mesh.listPrimitives())compactPrimitive(prim);
await doc.transform(prune());
root.setExtras({...root.getExtras(),festoonsStripped:true});
await io.write(path,doc);
console.log('written',path);
