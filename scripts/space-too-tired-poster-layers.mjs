// Too Tired (BadYear Stadium): the midway bills on its long walls are built as layers 1-3 mm apart
// (paper, ink blocks, gilt rules, a three-tier medallion, extruded lettering), and gltfpack snaps the
// export to a ~1 mm grid, so layers touched or sat 1 mm apart and z-fought from mid-distance
// (2026-12-17). Double every layer's depth in front of its paper, so the visible faces are 4 mm or
// more apart. Assets/Booth/Too Tired/build.py poster() now builds the same doubled depths.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/too-tired.glb', doc=await io.read(path), root=doc.getRoot();
if(root.getExtras()?.posterLayersSpaced&&root.getExtras()?.posterPaperLifted){console.log('already spaced');process.exit(0);}

const xf=(m,v)=>[0,1,2].map(k=>m[k]*v[0]+m[k+4]*v[1]+m[k+8]*v[2]+m[k+12]);
function invert(m){   // 4x4 column-major affine inverse
    const [a,b,c,,d,e,f,,g,h,i,,x,y,z]=m, A=e*i-f*h, B=-(d*i-f*g), C=d*h-e*g, det=a*A+b*B+c*C;
    const r=[A/det,(c*h-b*i)/det,(b*f-c*e)/det,0, B/det,(a*i-c*g)/det,(c*d-a*f)/det,0, C/det,(b*g-a*h)/det,(a*e-b*d)/det,0];
    r.push(-(r[0]*x+r[4]*y+r[8]*z),-(r[1]*x+r[5]*y+r[9]*z),-(r[2]*x+r[6]*y+r[10]*z),1);return r;
}

// 1. The papers: every quad in the "Poster paper stock" material, with its plane and facing.
const papers=[];
for(const node of root.listNodes()){
    const m=node.getWorldMatrix();
    for(const prim of node.getMesh()?.listPrimitives()??[]){
        if(prim.getMaterial()?.getName()!=='Poster paper stock')continue;
        const pos=prim.getAttribute('POSITION'),nor=prim.getAttribute('NORMAL'),v=[],n=[],pts=[];
        for(let i=0;i<pos.getCount();i++){pos.getElement(i,v);nor.getElement(i,n);pts.push([xf(m,v),[m[0]*n[0]+m[4]*n[1]+m[8]*n[2],m[1]*n[0]+m[5]*n[1]+m[9]*n[2],m[2]*n[0]+m[6]*n[1]+m[10]*n[2]]]);}
        // group the vertices into papers: by wall plane, then along the wall wherever there is a gap (bills are .86 m wide, 1.5 m apart)
        const walls=[];
        for(const [p,nn] of pts){
            let w=walls.find(q=>Math.abs(q.x-p[0])<.05);
            if(!w){w={x:p[0],n:Math.sign(nn[0]),pts:[]};walls.push(w);}
            w.pts.push(p);
        }
        for(const w of walls){
            // each bill's paper has vertices only along its two side edges: pair the edges in order
            const edges=[...new Set(w.pts.map(p=>Math.round(p[2]*1000)))].sort((a,b)=>a-b);
            if(edges.length%2)throw new Error('odd paper edge count on wall x='+w.x);
            for(let k=0;k<edges.length;k+=2){
                const lo=edges[k]/1000-.001,hi=edges[k+1]/1000+.001;
                papers.push({n:w.n,pts:w.pts.filter(p=>p[2]>=lo&&p[2]<=hi)});
            }
        }
    }
}
for(const g of papers){
    const zs=g.pts.map(p=>p[2]),ys=g.pts.map(p=>p[1]);
    g.z0=Math.min(...zs);g.z1=Math.max(...zs);g.y0=Math.min(...ys);g.y1=Math.max(...ys);
    g.x=g.pts.reduce((s,p)=>s+p[0],0)/g.pts.length;
}
console.log('papers',papers.map(g=>({x:+g.x.toFixed(3),n:g.n,z:[+g.z0.toFixed(2),+g.z1.toFixed(2)],y:[+g.y0.toFixed(2),+g.y1.toFixed(2)]})));
if(papers.length!==12)throw new Error('expected 12 posters, found '+papers.length);

const PAPER=.002;   // the paper was exported 2 mm in front of the poster origin (the board's face)
const paperOf=p=>papers.find(g=>p[2]>g.z0-.06&&p[2]<g.z1+.06&&p[1]>g.y0-.06&&p[1]<g.y1+.06&&Math.abs(p[0]-g.x)<.045);
let moved=0,cloned=0;const names=new Set();
// Moves every vertex that `pick(depth above the board face, node name)` accepts to `to(depth)`.
function pass(pick,to){
for(const node of root.listNodes()){
    let mesh=node.getMesh();
    if(!mesh)continue;
    const m=node.getWorldMatrix(),inv=invert(m);
    const hits=[];
    for(const prim of mesh.listPrimitives()){
        const pos=prim.getAttribute('POSITION'),v=[],mat=prim.getMaterial()?.getName();
        for(let i=0;i<pos.getCount();i++){
            pos.getElement(i,v);const p=xf(m,v),g=paperOf(p);if(!g)continue;
            const d=(p[0]-g.x)*g.n+PAPER;   // depth above the board face
            if(pick(d,node.getName(),mat))hits.push([prim,i,p,g,d]);
        }
    }
    if(!hits.length)continue;
    names.add(node.getName().replace(/\.\d+$/,'')+' / '+hits[0][0].getMaterial()?.getName());
    // a mesh shared with other nodes gets its own copy first, so each poster moves only its own layers
    if(mesh.listParents().filter(p=>p.propertyType==='Node').length>1){
        const copy=mesh.clone();
        for(const p of copy.listPrimitives()){const q=p.clone();copy.removePrimitive(p);copy.addPrimitive(q);}
        node.setMesh(copy);cloned++;
        const map=new Map(mesh.listPrimitives().map((p,k)=>[p,copy.listPrimitives()[k]]));
        for(const h of hits)h[0]=map.get(h[0]);
        mesh=copy;
    }
    const fresh=new Map();
    for(const [prim,i,p,g,d] of hits){
        if(!fresh.has(prim)){
            const old=prim.getAttribute('POSITION'),c=old.clone();prim.setAttribute('POSITION',c);fresh.set(prim,c);
            // the old copy is written to the file even when nothing uses it: drop it once it is unused
            if(old.listParents().every(p=>p.propertyType==='Root'))old.dispose();
        }
        const pos=fresh.get(prim),q=[g.x+(to(d)-PAPER)*g.n,p[1],p[2]],l=xf(inv,q);
        const arr=pos.getArray(),round=!pos.getNormalized()&&!(arr instanceof Float32Array);
        pos.setElement(i,round?l.map(Math.round):l);moved++;
    }
}
}
const ex=root.getExtras()||{};
// 2. Every layer in front of a paper (within its outline, up to 4 cm proud) moves to twice its depth
// above the paper. Tacks are round heads and stay as they are.
if(!ex.posterLayersSpaced)
    pass((d,name,mat)=>!/tacks/i.test(name)&&mat!=='Poster paper stock'&&d>PAPER+.0004&&d<.04,d=>PAPER+(d-PAPER)*2);
// 3. The whole bill (paper, layers, tacks) comes 4 mm further off its black board, so the paper is 6 mm proud.
// Tacks are moved whole (their back half is buried in the board); the board's face (depth 0) stays.
if(!ex.posterPaperLifted)
    pass((d,name)=>/backing/i.test(name)?false:/tacks/i.test(name)?d>-.006&&d<.03:d>.0005&&d<.05,d=>d+.004);
root.setExtras({...ex,posterLayersSpaced:true,posterPaperLifted:true});
if(moved)await io.write(path,doc);
console.log({moved,cloned,touched:[...names].sort()});
