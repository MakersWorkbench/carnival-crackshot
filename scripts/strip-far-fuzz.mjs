// Take the plush fuzz shells off prizes that sit well back from the counter (2026-12-12, Bottle Wrangler first).
// Every plush surface carries a cut-out "fuzz" shell a few millimetres proud of the velour (Assets/Booth/*/build.py).
// The velour itself already has a normal map and sheen, so from the counter the far shells add no visible
// fuzz, but they cost triangles and cut-out (alpha-tested) overdraw. Prizes near the counter keep theirs.
//
// Shells are merged across many prizes per node, so they are cut by connected piece: a piece stays when its centre
// is within KEEP_DEPTH metres behind the counter front. Each booth file lists its counter front (local z) and which
// way its local z points: +1 when the model is mounted turned 180 so +z faces the player (ring games, Fishy Business),
// -1 when it is mounted unturned and the player looks down +z from the open front (the Sports Row cabinets).
//
//   node scripts/strip-far-fuzz.mjs models/bottle-rings.glb [--dry] [--depth 2]
//
// Run it on the finished file (after optimize-models, ktx2-models and simplify-models), then run share-textures.mjs, then node scripts/model-manifest.mjs (the dev loader fails with Retry on any shared texture missing from models/manifest.json):
// gltf-transform reads models/shared/ back in and embeds those textures again. Safe to rerun: the file's extras record it.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {compactPrimitive,prune} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const args=process.argv.slice(2), path=args.find(a=>a.endsWith('.glb')), dry=args.includes('--dry');
const di=args.indexOf('--depth'), KEEP_DEPTH=di>=0?Number(args[di+1]):2;
const COUNTER_FRONT={
 'bottle-rings.glb':{front:3.86,facing:1}, 'peg-rings.glb':{front:3.86,facing:1}, 'fishbowl.glb':{front:3.89,facing:1},
 'ski-slopes.glb':{front:0,facing:-1}, 'hoopin.glb':{front:0,facing:-1},
};
const name=path.split(/[\\/]/).pop(), booth=COUNTER_FRONT[name];
if(!booth)throw new Error('No counter front recorded for '+name);
const {front,facing}=booth;
const doc=await io.read(path), root=doc.getRoot();
if(root.getExtras().farFuzzStripped&&!dry){console.log('Far fuzz already stripped.');process.exit(0);}

const isFuzz=node=>{for(let p=node;p;p=p.getParentNode())if(/fuzz/i.test(p.getName()))return true;return false;};
let kept=0, dropped=0, keptPieces=0, droppedPieces=0;
for(const node of root.listNodes()){
 const mesh=node.getMesh(); if(!mesh||!isFuzz(node))continue;
 const m=node.getWorldMatrix();
 for(const prim of mesh.listPrimitives()){
  const pos=prim.getAttribute('POSITION'), idx=prim.getIndices(); if(!pos||!idx)continue;
  const n=pos.getCount(), arr=idx.getArray(), v=[0,0,0], Z=new Float64Array(n);
  for(let i=0;i<n;i++){pos.getElement(i,v);Z[i]=m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14];}
  const par=Int32Array.from({length:n},(_,i)=>i), f=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i;};
  for(let t=0;t<arr.length;t+=3){const a=f(arr[t]);par[f(arr[t+1])]=a;par[f(arr[t+2])]=a;}
  const sum=new Map(), cnt=new Map();
  for(let i=0;i<n;i++){const r=f(i);sum.set(r,(sum.get(r)??0)+Z[i]);cnt.set(r,(cnt.get(r)??0)+1);}
  const keep=new Set(); for(const [r,s] of sum)if(facing*(front-s/cnt.get(r))<=KEEP_DEPTH)keep.add(r);
  keptPieces+=keep.size; droppedPieces+=sum.size-keep.size;
  const out=[]; for(let t=0;t<arr.length;t+=3){if(keep.has(f(arr[t]))){out.push(arr[t],arr[t+1],arr[t+2]);kept++;}else dropped++;}
  if(dry||out.length===arr.length)continue;
  const Ctor=n>65535?Uint32Array:Uint16Array;
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Ctor(out)).setBuffer(idx.getBuffer()));
 }
}
console.log(`${name}: keep fuzz within ${KEEP_DEPTH} m of the counter front. Kept ${kept} triangles (${keptPieces} pieces), dropped ${dropped} (${droppedPieces} pieces).`);
if(dry)process.exit(0);
// Primitives left with no triangles go, then unused vertices, accessors and materials.
for(const mesh of root.listMeshes())for(const prim of mesh.listPrimitives()){if(!prim.getIndices()?.getCount())prim.dispose();else compactPrimitive(prim);}
await doc.transform(prune());
root.setExtras({...root.getExtras(),farFuzzStripped:true});
await io.write(path,doc);
console.log('written',path);
