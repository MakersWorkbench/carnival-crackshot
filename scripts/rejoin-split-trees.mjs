// Run from game after harbor-clearance and row-four-clearance. Those scripts and extend-stadium-walk
// moved scenery by a z range, one vertex at a time, so a tree that straddled the range edge kept half
// its canopy (or trunk) behind and was drawn as a long slab. Put each piece back together, on the side
// where the tree's trunk stands.
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptEncoder,MeshoptDecoder} from "meshoptimizer";
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const path="models/midway.glb",doc=await io.read(path),root=doc.getRoot();
if(root.getExtras().treesRejoined)process.exit(0);

// The three moves, each as its own script wrote it (moved vertices sit inside the area, the rest outside).
const MOVES=[
    {name:"stadium walk",d:30,in:([x,,z])=>z>=22},
    {name:"harbor",d:33,in:([x,,z])=>x>-26&&x<-2&&z>55&&z<87},
    {name:"row four",d:14,in:([x,,z])=>x<-23&&z>55&&z<74},
];
const pieces=[];            // {prim,a,verts:[index],world:[[x,y,z]],bark}
for(const node of root.listNodes()){
    const m=node.getWorldMatrix();
    for(const prim of node.getMesh()?.listPrimitives()??[]){
        const name=prim.getMaterial()?.getName()??"";
        if(!/foliage|Tree bark/.test(name))continue;
        if(m[2]||m[6]||m[8]||m[9]||m[10]!==1)throw new Error(`${node.getName()}: z is not a plain world axis`);
        const a=prim.getAttribute("POSITION"),idx=prim.getIndices().getArray(),v=[];
        const par=new Int32Array(a.getCount()).map((_,i)=>i),find=x=>par[x]===x?x:(par[x]=find(par[x]));
        for(let t=0;t<idx.length;t+=3){par[find(idx[t+1])]=find(idx[t]);par[find(idx[t+2])]=find(idx[t]);}
        const comps=new Map();
        for(const i of new Set(idx)){const c=find(i);if(!comps.has(c))comps.set(c,[]);comps.get(c).push(i);}
        for(const verts of comps.values()){
            const world=verts.map(i=>{a.getElement(i,v);return [0,1,2].map(k=>m[k]*v[0]+m[4+k]*v[1]+m[8+k]*v[2]+m[12+k]);});
            pieces.push({prim,a,verts,world,bark:name==="Tree bark"});
        }
    }
}

// A piece is split when its vertices fall in two z clusters; the far cluster is the half that moved.
function split(p){
    const z=p.world.map(q=>q[2]).sort((a,b)=>a-b);
    let gap=0,cut=0;
    for(let i=1;i<z.length;i++)if(z[i]-z[i-1]>gap){gap=z[i]-z[i-1];cut=(z[i]+z[i-1])/2;}
    if(gap<6)return null;
    const lo=p.world.filter(q=>q[2]<cut),hi=p.world.filter(q=>q[2]>=cut);
    const mean=L=>L.reduce((s,q)=>s+q[2],0)/L.length;
    const fits=MOVES.filter(m=>hi.every(([x,y,z])=>m.in([x,y,z-m.d]))&&lo.every(q=>!m.in(q)));
    if(fits.length!==1)throw new Error(`${fits.length} moves explain the piece at x ${p.world[0][0].toFixed(1)} z ${z[0].toFixed(1)}..${z.at(-1).toFixed(1)}`);
    return {cut,d:fits[0].d,move:fits[0].name,lo,hi,loZ:mean(lo),hiZ:mean(hi)};
}
const plan=pieces.map(p=>({p,s:split(p)})).filter(e=>e.s);

// Trunks go to the side their foot (lowest vertex) is on.
const xz=L=>[L.reduce((s,q)=>s+q[0],0)/L.length,L.reduce((s,q)=>s+q[2],0)/L.length];
const trunks=[];
for(const p of pieces.filter(p=>p.bark)){
    const e=plan.find(e=>e.p===p);
    if(!e){trunks.push(xz(p.world));continue;}
    const foot=p.world.reduce((b,q)=>q[1]<b[1]?q:b);
    e.up=foot[2]>=e.s.cut;
    trunks.push(xz(e.up?e.s.hi:e.s.lo));
}
// Canopy goes to whichever side puts it over the nearest trunk.
const near=c=>Math.min(...trunks.map(t=>Math.hypot(t[0]-c[0],t[1]-c[1])));
for(const e of plan)if(!e.p.bark)e.up=near(xz(e.s.hi))<near(xz(e.s.lo));

const copies=new Map(),v=[];
for(const {p,s,up} of plan){
    const a=copies.get(p.prim)??p.a.clone();copies.set(p.prim,a);
    p.verts.forEach((i,k)=>{const z=p.world[k][2];
        if(up&&z<s.cut){a.getElement(i,v);v[2]+=s.d;a.setElement(i,v);}
        if(!up&&z>=s.cut){a.getElement(i,v);v[2]-=s.d;a.setElement(i,v);}});
    console.log(p.prim.getMaterial().getName().padEnd(16),"x",xz(p.world)[0].toFixed(1).padStart(6),s.move.padEnd(12),"kept at z",(up?s.hiZ:s.loZ).toFixed(1));
}
for(const [prim,a] of copies)prim.setAttribute("POSITION",a);
root.setExtras({...root.getExtras(),treesRejoined:true});
await io.write(path,doc);
console.log("rejoined",plan.length,"pieces");
