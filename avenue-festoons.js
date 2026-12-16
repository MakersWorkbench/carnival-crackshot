// The avenue's festoon masts, lamp strings and bunting (2026-12-07).
// Every booth has a prize case or stand between it and the next, and a mast stands just behind each one, so the
// masts no longer crowd the walk. The lamp strings zigzag across the avenue from mast to mast, north row to south
// row and back, and the bunting hangs a little lower on the same links. The baked masts and strings were cut out
// of midway.glb (scripts/strip-festoons.mjs); these reuse the midway's own materials by name, one mesh each.
// The look follows midway_avenue.py's mast(), bulb_string() and bunting().
import { Entity, Mesh, MeshInstance, SEMANTIC_TANGENT, calculateTangents } from "playcanvas";

export const MAST_H = 8.4;
// Behind the north-row cases (booths face south, so "behind" is smaller z): the Sky Pop stands either side of
// Balloon Darts (x -24 +-6), the gallery's prize cases (+-5.72), the Spilled Milk cases (24 +-5.92).
const NORTH = [[-30.05,.9],[-18.1,.9],[-6.0,.3],[5.95,.3],[18.0,2.2],[29.9,2.2]].map(([x,z])=>[x-5,z]);
// Behind the south-row cases and stands (booths face north): Timber Creek | Dead Ringers | Fishy | Hoopin' ||
// Ski Slopes | Basket Case | Bottling Co. | east end. Hoopin' and Ski Slopes stand either side of the carousel walk.
const SOUTH = [[-36.25,19.25],[-24.1,19.25],[-11.6,20.1],[-2.9,19.3],[2.3,19.3],[10.7,19.3],[24.15,19.25],[36.25,19.25]];
const [N,S] = [NORTH,SOUTH];
// West to east. The one south-to-south link is a short garland over the carousel walk.
const firstLinks = [[S[0],N[0]],[N[0],S[1]],[S[1],N[1]],[N[1],S[2]],[S[2],N[2]],[N[2],S[3]],[S[3],S[4]],
    [S[4],N[3]],[N[3],S[5]],[S[5],N[4]],[N[4],S[6]],[S[6],N[5]],[N[5],S[7]]];
// Midway 2: each row has different booth centres. Anchor in the gaps at the booth line,
// behind the walk-up area; keep the central passage between the two midways open.
const secondNorth = [-35.35,-25.05,-14.75,-4.5,14.075,24.875,35.5].map(x=>[x,41.5]);
// On Point is a double-width booth (about x 6.6..26.9), not a single booth centred at 16.75.
const secondSouth = [-34.75,-24.45,-14.15,-3.85,6.5,27.0,37].map(x=>[x,58.65]);
const frogSide = [3.5,41.5];
const secondLinks = secondNorth.flatMap((p,i)=>i<secondNorth.length-1?[[p,secondSouth[i]],[secondSouth[i],secondNorth[i+1]]]:[[p,secondSouth[i]]]);
// Add the crossing at Frog Bog's passage-side edge and connect it to the opposite row.
secondLinks.splice(7, 2, [secondSouth[3],frogSide],[frogSide,secondSouth[4]],[secondSouth[4],secondNorth[4]]);
const LINKS = [...firstLinks.map(([a,b])=>[a,b,(a[1]<10)!==(b[1]<10)]),...secondLinks.map(([a,b])=>[a,b,true])];
export const festoonMasts = [...NORTH,...SOUTH,...secondNorth,...secondSouth,frogSide];
// Stadium Walk, the passage between the midways (stadium-passage.js): its painted canvases stand at x -2.54 and 1.94
// from z 19 to 41.52, 5.24 m tall. Short iron posts rise out of the canvas tops; one lamp string zigzags across the
// walk from post to post and the bunting zigzags the other way, so the two cross over the middle of the walk.
const PASS_X = [-2.54,1.94], PASS_Z = [19.75,23.05,26.35,29.65,32.95,36.25,39.55], PASS_TOP = 6.25;
export const passagePosts = PASS_X.flatMap(x=>PASS_Z.map(z=>[x,z]));
const zigzag = flip => PASS_Z.slice(1).map((z,i)=>[[PASS_X[(i+flip)%2],PASS_Z[i]],[PASS_X[(i+1+flip)%2],z]]);
const PASS_LAMP = PASS_TOP-.2, PASS_BUNT = PASS_TOP-.42, PASS_LAMP_SAG = .6, PASS_BUNT_SAG = .75;
// Mid-avenue crossing points, for the warm glow lights under the strings.
export const festoonCrossings = LINKS.filter(([, ,cross])=>cross).map(([a,b])=>[(a[0]+b[0])/2,(a[1]+b[1])/2]);

const LAMP_TOP = MAST_H-.35, BUNT_TOP = MAST_H-1.05;
const catenary=(p,q,sag)=>t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t-sag*4*t*(1-t),p[2]+(q[2]-p[2])*t];
const spans=(p,q,spacing)=>Math.max(2,Math.round(Math.hypot(q[0]-p[0],q[2]-p[2])/spacing));
/** Every lamp on the strings: { x, y, z } at the centre of the glass, for the BB gun (midway-toys.js). Same sums as geometry(). */
export function festoonBulbs() {
    const out = [];
    const runs = [...LINKS.map(([a,b,cross])=>[a,b,LAMP_TOP,cross?1.25:.35]),...zigzag(0).map(([a,b])=>[a,b,PASS_LAMP,PASS_LAMP_SAG])];
    for(const [a,b,y,sag] of runs){
        const p=[a[0],y,a[1]], q=[b[0],y,b[1]], pt=catenary(p,q,sag), n=spans(p,q,.44);
        for(let i=1;i<n;i++){const c=pt(i/n);out.push({x:c[0],y:c[1]-.15,z:c[2]});}
    }
    return out;
}
const MATS = {
    wood:"Oiled walnut", iron:"Blackened iron", gold:"Brushed honey brass", patina:"Tarnished brass",
    lamp:"Tungsten bulb", cherry:"Cherry festoon", teal:"Teal festoon lamp", twine:"Bale twine",
    red:"Oxide red enamel", cream:"Aged ivory canvas", tealPaint:"Petrol blue paint", mustard:"Avenue mustard enamel", plum:"Avenue plum enamel"
};
// Masts and bunting cast shadows. The iron cable shares its material with the footings, so it goes with them.
const SHADOWS = new Set(["wood","iron","gold","patina","red","cream","tealPaint","mustard","plum","twine"]);

function geometry() {
    const parts = {};
    // Each helper call is one physical piece (k), which later gets its own texture offset.
    let piece = 0;
    const part = key => {piece++; return parts[key] ??= {p:[],n:[],k:[],i:[]};};
    const vert = (g,x,y,z,nx,ny,nz) => {g.p.push(x,y,z);g.n.push(nx,ny,nz);g.k.push(piece);return g.p.length/3-1;};
    // A capped tube from a to b, radius r0 at a and r1 at b.
    function rod(key,a,b,r0,r1=r0,sides=8) {
        const g=part(key), d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], len=Math.hypot(...d), w=d.map(v=>v/len);
        const h=Math.abs(w[1])<.9?[0,1,0]:[1,0,0];
        let u=[w[1]*h[2]-w[2]*h[1],w[2]*h[0]-w[0]*h[2],w[0]*h[1]-w[1]*h[0]]; const ul=Math.hypot(...u); u=u.map(v=>v/ul);
        const v=[w[1]*u[2]-w[2]*u[1],w[2]*u[0]-w[0]*u[2],w[0]*u[1]-w[1]*u[0]];
        const ring=[];
        for(let s=0;s<sides;s++){const t=s/sides*Math.PI*2,c=Math.cos(t),sn=Math.sin(t),nn=[u[0]*c+v[0]*sn,u[1]*c+v[1]*sn,u[2]*c+v[2]*sn];
            ring.push([vert(g,a[0]+nn[0]*r0,a[1]+nn[1]*r0,a[2]+nn[2]*r0,...nn),vert(g,b[0]+nn[0]*r1,b[1]+nn[1]*r1,b[2]+nn[2]*r1,...nn)]);}
        for(let s=0;s<sides;s++){const [a0,b0]=ring[s],[a1,b1]=ring[(s+1)%sides];g.i.push(a0,a1,b1,a0,b1,b0);}
        for(const [end,r,sg] of [[b,r1,1],[a,r0,-1]]){
            const c=vert(g,...end,...w.map(x=>x*sg)), rim=[];
            for(let s=0;s<sides;s++){const t=s/sides*Math.PI*2,nn=[u[0]*Math.cos(t)+v[0]*Math.sin(t),u[1]*Math.cos(t)+v[1]*Math.sin(t),u[2]*Math.cos(t)+v[2]*Math.sin(t)];
                rim.push(vert(g,end[0]+nn[0]*r,end[1]+nn[1]*r,end[2]+nn[2]*r,...w.map(x=>x*sg)));}
            for(let s=0;s<sides;s++){const p=rim[s],q=rim[(s+1)%sides];g.i.push(...(sg>0?[c,p,q]:[c,q,p]));}
        }
    }
    function box(key,x,y,z,sx,sy,sz) {
        const g=part(key);
        for(const [ax,sg] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){
            const n=[0,0,0];n[ax]=sg;const a1=(ax+1)%3,a2=(ax+2)%3,half=[sx/2,sy/2,sz/2],q=[];
            for(const [s1,s2] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const p=[x,y,z];p[ax]+=sg*half[ax];p[a1]+=s1*half[a1];p[a2]+=s2*half[a2];q.push(vert(g,...p,...n));}
            g.i.push(...(sg>0?[q[0],q[1],q[2],q[0],q[2],q[3]]:[q[0],q[2],q[1],q[0],q[3],q[2]]));
        }
    }
    // An egg: a sphere stretched by sy.
    function egg(key,x,y,z,r,sy=1,seg=10,rings=7) {
        const g=part(key), base=g.p.length/3;
        for(let j=0;j<=rings;j++){const th=j/rings*Math.PI,cy=Math.cos(th),sy0=Math.sin(th);
            for(let s=0;s<=seg;s++){const ph=s/seg*Math.PI*2,nx=sy0*Math.cos(ph),nz=sy0*Math.sin(ph);vert(g,x+nx*r,y+cy*r*sy,z+nz*r,nx,cy/sy,nz);}}
        for(let j=0;j<rings;j++)for(let s=0;s<seg;s++){const a=base+j*(seg+1)+s,b=a+seg+1;g.i.push(a,a+1,b,a+1,b+1,b);}
    }
    // A flat polygon fan, both faces.
    function face(key,pts) {
        const g=part(key),[a,b,c]=pts,e1=b.map((v,k)=>v-a[k]),e2=c.map((v,k)=>v-a[k]);
        let n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];const l=Math.hypot(...n);n=n.map(v=>v/l);
        for(const sg of [1,-1]){const ids=pts.map(p=>vert(g,...p,...n.map(v=>v*sg)));
            for(let k=1;k+1<ids.length;k++)g.i.push(...(sg>0?[ids[0],ids[k],ids[k+1]]:[ids[0],ids[k+1],ids[k]]));}
    }
    const flagColours=["red","tealPaint","mustard","cream"];
    festoonMasts.forEach(([x,z],k)=>{
        rod("wood",[x,0,z],[x,MAST_H,z],.13,.085,10);
        // Midway 2's booth gaps are narrower than Midway 1's prize-case spaces.
        const footing = z > 40 ? .26 : .4;
        box("iron",x,.16,z,footing,.32,footing);
        for(const y of [MAST_H-2.62,MAST_H-.48]) rod("gold",[x,y,z],[x,y+.08,z],.11,.11,10);
        egg("gold",x,MAST_H+.08,z,.11);
        rod("patina",[x,MAST_H+.15,z],[x,MAST_H+.95,z],.02,.02,6);
        const H=MAST_H;
        face(flagColours[k%4],[[x,H+.93,z],[x+.7,H+.82,z],[x+.45,H+.72,z],[x+.7,H+.6,z],[x,H+.55,z]]);
    });
    const pennantColours=["red","cream","tealPaint","mustard","plum","cream"];
    function lampString(a,b,y,sag){
        const p=[a[0],y,a[1]],q=[b[0],y,b[1]],pt=catenary(p,q,sag),n=spans(p,q,.44);
        for(let i=0;i<n;i++) rod("iron",pt(i/n),pt((i+1)/n),.016,.016,5);
        for(let i=1;i<n;i++){const c=pt(i/n);rod("patina",c,[c[0],c[1]-.1,c[2]],.034,.034,6);
            egg(i%4===0?"cherry":i%8===2?"teal":"lamp",c[0],c[1]-.15,c[2],.068,1.25,8,6);}
    }
    function bunting(a,b,y,sag){
        const p=[a[0],y,a[1]],q=[b[0],y,b[1]],pt=catenary(p,q,sag),n=spans(p,q,.46);
        for(let i=0;i<n;i++){const s=pt(i/n),e=pt((i+1)/n),m=pt((i+.5)/n);
            rod("twine",s,e,.011,.011,4);
            face(pennantColours[i%6],[s,e,[m[0],m[1]-.36,m[2]]]);}
    }
    for(const [a,b,cross] of LINKS){
        // Lamps: anchored just under the finials, a deep swag across the walk, a shallow one along the row.
        lampString(a,b,LAMP_TOP,cross?1.25:.35);
        // Bunting: lower and deeper, so the pennants hang clear under the lamps.
        bunting(a,b,BUNT_TOP,cross?1.6:.45);
    }
    // Stadium Walk: the posts start inside the canvas (0.08 m thick) so no end cap sits on its top face.
    passagePosts.forEach(([x,z])=>{rod("iron",[x,5,z],[x,PASS_TOP,z],.035,.028,8);egg("gold",x,PASS_TOP+.04,z,.06);});
    for(const [a,b] of zigzag(0)) lampString(a,b,PASS_LAMP,PASS_LAMP_SAG);
    for(const [a,b] of zigzag(1)) bunting(a,b,PASS_BUNT,PASS_BUNT_SAG);
    return parts;
}

// The midway's surfacing, as build_midway.py bakes it: every face takes a box-projected UV (2.4 m per texture
// repeat, projected along its dominant axis in Blender space, offset per piece) and a grime vertex colour that is
// darker and browner near the ground. Without these the textured walnut and brass read as flat, pale tubes.
const TILE = 2.4, GLOWS = new Set(["lamp","cherry","teal"]);
function grime(x,y,z) {
    const bx=x, by=-z, bz=y, rise=Math.min(1,Math.max(0,bz/1.5))**.75;
    const wash=Math.sin(bx*.37+1.3)*Math.sin(by*.29+.7)*.5+Math.sin(bx*.113-by*.087+2.1)*.3+Math.sin(bx*1.31+by*.97+bz*1.7)*.2;
    const g=(.5+.5*rise)*(.9+.1*wash);
    return [g,g*(.88+.12*rise),g*(.78+.22*rise),1];
}
function surface(key,g) {
    const out={p:[],n:[],uv:[],c:[],i:[]};
    if(GLOWS.has(key)) {   // lamps carry no grime or texture
        const count=g.p.length/3;
        return {p:g.p,n:g.n,i:g.i,uv:new Array(count*2).fill(0),c:new Array(count*4).fill(1)};
    }
    // A fixed seed per part keeps the offsets steady from load to load.
    let seed=[...key].reduce((s,ch)=>s*31+ch.charCodeAt(0)|0,911)>>>0;
    const rand=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296, shifts=new Map();
    const shift=k=>{if(!shifts.has(k))shifts.set(k,[rand(),rand()]);return shifts.get(k);};
    const P=k=>[g.p[3*k],g.p[3*k+1],g.p[3*k+2]];
    for(let t=0;t<g.i.length;t+=3){
        const ids=[g.i[t],g.i[t+1],g.i[t+2]], [a,b,c]=ids.map(P);
        const e1=b.map((v,j)=>v-a[j]), e2=c.map((v,j)=>v-a[j]);
        // Face normal in Blender axes (x, -z, y), then the projection plane it picks.
        const n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
        const bn=[Math.abs(n[0]),Math.abs(n[2]),Math.abs(n[1])], axis=bn.indexOf(Math.max(...bn));
        const [su,sv]=shift(g.k[ids[0]]);
        for(const id of ids){
            const [x,y,z]=P(id), bx=x, by=-z, bz=y;
            const [u,v]=axis===0?[by,bz]:axis===1?[bx,bz]:[bx,by];
            out.i.push(out.p.length/3);
            out.p.push(x,y,z); out.n.push(g.n[3*id],g.n[3*id+1],g.n[3*id+2]);
            out.uv.push(u/TILE+su,1-(v/TILE+sv));   // glTF flips V
            out.c.push(...grime(x,y,z));
        }
    }
    return out;
}

// Builds the set under `parent`, using the materials found on the midway's mesh instances.
export function hangFestoons(device, parent, midway) {
    const found = {};
    for(const renderer of midway.findComponents("render")) for(const mi of renderer.meshInstances) {
        const key = Object.keys(MATS).find(k=>!found[k]&&mi.material.name.startsWith(MATS[k]));
        if(key) found[key] = mi.material;
    }
    const meshInstances = [], shadowCasters = [];
    for(const [key,raw] of Object.entries(geometry())) {
        if(!found[key]) {console.warn("Avenue festoons: no midway material", MATS[key]); continue;}
        const g = surface(key,raw), mesh = new Mesh(device);
        mesh.setPositions(g.p); mesh.setNormals(g.n); mesh.setUvs(0,g.uv); mesh.setColors(g.c);
        if(found[key].normalMap) mesh.setVertexStream(SEMANTIC_TANGENT,calculateTangents(g.p,g.n,g.uv,g.i),4);
        mesh.setIndices(g.i); mesh.update();
        (SHADOWS.has(key)?shadowCasters:meshInstances).push(new MeshInstance(mesh, found[key]));
    }
    // Masts, cable and bunting cast shadows; the hundreds of lamps do not.
    for(const [name,list,cast] of [["Avenue festoon masts and bunting",shadowCasters,true],["Avenue festoon lamps",meshInstances,false]]) {
        const entity = new Entity(name);
        entity.addComponent("render",{meshInstances:list,castShadows:cast,receiveShadows:true});
        parent.addChild(entity);
    }
}
