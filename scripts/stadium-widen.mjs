// 2026-12-09: the back row moved +2.2 m (WALK_SHIFT), so the Stadium Walk floor follows it and the straw is widened
// for a future coin game in the middle. Near deck +2.2 m, far deck +4.8 m, straw stretched between them with its
// texel density kept, and every dressing piece behind the far deck (carousel, big top, trees) pushed back 4.8 m.
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptEncoder,MeshoptDecoder} from "meshoptimizer";
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
export const NEAR=2.2, FAR=4.8;
const dry=process.argv.includes("--dry");
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const path="models/midway.glb",doc=await io.read(path),root=doc.getRoot();
if(root.getExtras().stadiumWiden){console.log("Already widened");process.exit(0);}
const nodes=root.listNodes();
const world=(m,v)=>[0,1,2].map(k=>m[k]*v[0]+m[4+k]*v[1]+m[8+k]*v[2]+m[12+k]);
// Local offset that moves a vertex by dz in world z (the nodes carry only rotation + translation).
function localDelta(m,dz){
    const a=[[m[0],m[4],m[8]],[m[1],m[5],m[9]],[m[2],m[6],m[10]]];
    // Orthonormal rotation: inverse is the transpose.
    return [a[2][0]*dz,a[2][1]*dz,a[2][2]*dz];
}
function own(prim,name){const acc=prim.getAttribute(name);if(!acc)return null;const copy=acc.clone();prim.setAttribute(name,copy);return copy;}

// ---- floor
const walk=nodes.find(n=>n.getName()==="Stadium Walk"), wm=walk.getWorldMatrix();
const nearD=localDelta(wm,NEAR), farD=localDelta(wm,FAR);
let straw;
for(const prim of walk.getMesh().listPrimitives()){
    const pos=own(prim,"POSITION"), v=[0,0,0];
    if(prim.getMaterial().getName()==="Straw-strewn walk"){straw=prim;continue;}
    for(let i=0;i<pos.getCount();i++){
        pos.getElement(i,v);const d=world(wm,v)[2]<46.5?nearD:farD;
        pos.setElement(i,[v[0]+d[0],v[1]+d[1],v[2]+d[2]]);
    }
}
{
    const pos=straw.getAttribute("POSITION"), uv=own(straw,"TEXCOORD_0"), v=[0,0,0], idx=straw.getIndices().getArray();
    // Fit world xz -> uv from the first triangle and check the straw is planar-mapped before re-deriving UVs.
    const P=i=>{pos.getElement(i,v);const w=world(wm,v);return [w[0],w[2]];};
    const [A,B,C]=[idx[0],idx[1],idx[2]].map(P), [ua,ub,uc]=[idx[0],idx[1],idx[2]].map(i=>uv.getElement(i,[]));
    const det=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);
    const map=([x,z])=>{const s=((x-A[0])*(C[1]-A[1])-(z-A[1])*(C[0]-A[0]))/det,t=((B[0]-A[0])*(z-A[1])-(B[1]-A[1])*(x-A[0]))/det;return ua.map((u,k)=>u+s*(ub[k]-u)+t*(uc[k]-u));};
    let err=0;const used=new Set(idx);for(const i of used){const m=map(P(i)),u=uv.getElement(i,[]);err=Math.max(err,Math.abs(m[0]-u[0]),Math.abs(m[1]-u[1]));}
    const planar=err<1e-3;
    let z0=1e9,z1=-1e9;for(const i of used){const z=P(i)[1];z0=Math.min(z0,z);z1=Math.max(z1,z);}
    const n0=z0+NEAR, n1=z1+FAR, s=(n1-n0)/(z1-z0);
    console.log("Straw",z0.toFixed(2),z1.toFixed(2),"->",n0.toFixed(2),n1.toFixed(2),"scale",s.toFixed(3),"planar UVs",planar,"err",err.toExponential(2));
    for(let i=0;i<pos.getCount();i++){
        pos.getElement(i,v);const w=world(wm,v), nz=n0+(w[2]-z0)*s, d=localDelta(wm,nz-w[2]);
        const old=uv.getElement(i,[]);
        if(planar) uv.setElement(i,map([w[0],nz]));
        else{const m0=map([w[0],w[2]]),m1=map([w[0],nz]);uv.setElement(i,old.map((u,k)=>u+m1[k]-m0[k]));}
        pos.setElement(i,[v[0]+d[0],v[1]+d[1],v[2]+d[2]]);
    }
    if(!planar) console.log("UVs offset by the affine density instead");
    straw.setAttribute("POSITION",pos);
}

// The passage strip now runs up to the moved near deck.
{
    const turf=nodes.find(n=>n.getName()==="Stadium passage turf").getMesh().listPrimitives()[0];
    const pos=own(turf,"POSITION"),uv=own(turf,"TEXCOORD_0"),v=[0,0,0],u=[0,0],u0=[0,0];
    // Vertices 1 and 2 are the far edge (z 39.06); 0 and 3 the near edge (z 18.3).
    for(const [far,near] of [[1,0],[2,3]]){
        pos.getElement(far,v);const z=v[2],nz=z+NEAR+.15;
        uv.getElement(far,u);uv.getElement(near,u0);const f=(nz-18.3)/(z-18.3);
        uv.setElement(far,[u0[0]+(u[0]-u0[0])*f,u0[1]+(u[1]-u0[1])*f]);pos.setElement(far,[v[0],v[1],nz]);
    }
}

// ---- dressing behind the far deck
const moved=new Set(), report=[];
for(const n of nodes){
    const mesh=n.getMesh();if(!mesh||/^Stadium (Walk|passage turf)$/.test(n.getName())||n.getName()==="Twilight sky")continue;
    const m=n.getWorldMatrix(), d=localDelta(m,FAR);
    for(const prim of mesh.listPrimitives()){
        const pos=prim.getAttribute("POSITION"), idx=prim.getIndices()?.getArray();
        if(!idx||moved.has(pos))continue;
        const N=pos.getCount(), par=new Int32Array(N).map((_,i)=>i), f=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i];}return i;};
        for(let i=0;i<idx.length;i+=3){const a=f(idx[i]);par[f(idx[i+1])]=a;par[f(idx[i+2])]=a;}
        const comps=new Map(),v=[0,0,0];
        for(let i=0;i<N;i++){pos.getElement(i,v);const w=world(m,v),r=f(i);let c=comps.get(r);if(!c)comps.set(r,c={mn:[1e9,1e9],mx:[-1e9,-1e9],vs:[]});
            c.vs.push(i);c.mn[0]=Math.min(c.mn[0],w[0]);c.mx[0]=Math.max(c.mx[0],w[0]);c.mn[1]=Math.min(c.mn[1],w[2]);c.mx[1]=Math.max(c.mx[1],w[2]);}
        const pick=[...comps.values()].filter(c=>c.mn[1]>51.5&&c.mn[1]<69.5&&c.mx[1]<76&&(c.mn[0]+c.mx[0])/2>-48&&(c.mn[0]+c.mx[0])/2<40);
        if(!pick.length)continue;
        if(dry){report.push(`${n.getName().slice(0,24)} | ${prim.getMaterial()?.getName()} | ${pick.length} pieces, ${pick.reduce((s,c)=>s+c.vs.length,0)} verts`);continue;}
        moved.add(pos);
        for(const c of pick)for(const i of c.vs){pos.getElement(i,v);pos.setElement(i,[v[0]+d[0],v[1]+d[1],v[2]+d[2]]);}
        report.push(`${n.getName().slice(0,24)} | ${prim.getMaterial()?.getName()} | ${pick.length} pieces`);
    }
}
console.log(report.join("\n"));
if(dry)process.exit(0);
root.setExtras({...root.getExtras(),stadiumWiden:true});await io.write(path,doc);
console.log("Widened the Stadium Walk.");
