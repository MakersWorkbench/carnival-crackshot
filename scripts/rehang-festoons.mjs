// Re-hang the avenue festoons and bunting so nothing crosses the south-row booth names (2026-12-07).
// The south masts stand 0.2-0.4 m in front of the marquees, and the strings hung at sign height there:
// bunting ends at y 5.85 (pennant tips to 5.49), the south row strings swagging down to ~6.1 with bulbs below.
// Every festoon curve is known analytically (Assets/Booth/midway_avenue.py), so each cable, socket, bulb, twine
// and pennant vertex is matched to its curve and parameter t, then shifted by (new curve y - old curve y).
// South ends now sit near the mast tops (strings 7.15-7.25, bunting 7.2) and the south row swags far less.
// The outrigger arms on the moved masts rise to the new anchor height and their drop hangers go.
//
//   node scripts/rehang-festoons.mjs [--dry]
//
// Safe to rerun: the file's extras record it, and it refuses if the old south bunting is not where it was.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/midway.glb', doc=await io.read(path), dry=process.argv.includes('--dry');
const root=doc.getRoot();
if(root.getExtras().festoonsRehung&&!dry){console.log('Festoons already re-hung.');process.exit(0);}

// Layout from midway_avenue.py.
const NZ=4.15, SZ=17.35;
const CROSS=[-36.6,-30.2,-17.5,-5.8,5.8,17.5,30.2,36.6];
const SOUTH_MASTS=[...new Set([...CROSS,-11.65,11.65,23.8])].sort((a,b)=>a-b);
const NORTH_MASTS=[-45.2,...CROSS.slice(1)];
const NORTH_ROW_RUNS=[[-45.2,-30.2],[-30.2,-17.5],[30.2,36.6]];
// New heights (kept in step with midway_avenue.py).
const NEW={crossSouth:7.25, rowSouth:7.15, buntingSouth:7.2, rowSag:span=>Math.min(.55,.026*span)};
const curves=[];   // {kind,p:[x,y,z],q,sag, np, nq, nsag}
const add=(kind,p,q,sag,np=p,nq=q,nsag=sag)=>curves.push({kind,p,q,sag,np,nq,nsag});
for(let k=0;k<CROSS.length;k++)add('lamp',[NORTH_MASTS[k],6.95,NZ],[CROSS[k],6.95,SZ],1.25,[NORTH_MASTS[k],6.95,NZ],[CROSS[k],NEW.crossSouth,SZ],1.25);
for(let i=0;i+1<SOUTH_MASTS.length;i++){const a=SOUTH_MASTS[i],b=SOUTH_MASTS[i+1];add('lamp',[a,6.85,SZ],[b,6.85,SZ],.55,[a,NEW.rowSouth,SZ],[b,NEW.rowSouth,SZ],NEW.rowSag(b-a));}
for(const [a,b] of NORTH_ROW_RUNS)add('lamp',[a,6.85,NZ],[b,6.85,NZ],.55);
for(let k=0;k+1<CROSS.length;k++){
 add('flag',[NORTH_MASTS[k],5.85,NZ],[CROSS[k+1],5.85,SZ],1,[NORTH_MASTS[k],5.85,NZ],[CROSS[k+1],NEW.buntingSouth,SZ],1);
 add('flag',[CROSS[k],5.85,SZ],[NORTH_MASTS[k+1],5.85,NZ],1,[CROSS[k],NEW.buntingSouth,SZ],[NORTH_MASTS[k+1],5.85,NZ],1);
}
const yAt=(p,q,sag,t)=>p[1]+(q[1]-p[1])*t-sag*4*t*(1-t);
const LAMP_MATS=new Set(['Blackened iron','Tarnished brass','Tungsten bulb','Cherry festoon','Teal festoon lamp']);
const FLAG_MATS=new Set(['Bale twine','Oxide red enamel','Aged ivory canvas','Petrol blue paint','Avenue mustard enamel','Avenue plum enamel']);
// Hang below the curve point: bulbs reach .15+.068 under the cable, pennant tips .36 under the twine.
// Pieces are matched whole (each pennant, twine twist, bulb, socket or cable is a connected set of triangles):
// a piece belongs to the curve that every one of its vertices lies on, within these bounds.
const RANGE={lamp:[-.26,.05],flag:[-.42,.05]}, PERP=.2, TPAD=.03;
function fitPiece(kind,pts){
 let best=null;
 for(const c of curves){
  if(c.kind!==kind)continue;
  const dx=c.q[0]-c.p[0], dz=c.q[2]-c.p[2], L2=dx*dx+dz*dz;
  let worst=0, ok=true; const ts=[];
  for(const [x,y,z] of pts){
   const t=((x-c.p[0])*dx+(z-c.p[2])*dz)/L2;
   if(t<-TPAD||t>1+TPAD){ok=false;break;}
   const tc=Math.min(1,Math.max(0,t));
   const perp=Math.hypot(x-(c.p[0]+dx*t),z-(c.p[2]+dz*t));
   const dy=y-yAt(c.p,c.q,c.sag,tc);
   if(perp>PERP||dy<RANGE[kind][0]||dy>RANGE[kind][1]){ok=false;break;}
   worst=Math.max(worst,perp); ts.push(tc);
  }
  if(ok&&(!best||worst<best.worst))best={worst,c,ts};
 }
 return best;
}

function vertexDelta(kind,[x,y,z]){
 let best=null;
 for(const c of curves){
  if(c.kind!==kind)continue;
  const dx=c.q[0]-c.p[0], dz=c.q[2]-c.p[2], L2=dx*dx+dz*dz, t=((x-c.p[0])*dx+(z-c.p[2])*dz)/L2;
  if(t<-TPAD||t>1+TPAD)continue;
  const tc=Math.min(1,Math.max(0,t)), perp=Math.hypot(x-(c.p[0]+dx*tc),z-(c.p[2]+dz*tc)), dy=y-yAt(c.p,c.q,c.sag,tc);
  if(perp>PERP||dy<RANGE[kind][0]||dy>RANGE[kind][1])continue;
  if(!best||perp<best.perp)best={perp,d:yAt(c.np,c.nq,c.nsag,tc)-yAt(c.p,c.q,c.sag,tc)};
 }
 return best?best.d:null;
}

let guard=0;
const stats=[];
for(const node of root.listNodes()){
 const mesh=node.getMesh(); if(!mesh||/^Mast outrigger/.test(node.getName()))continue;
 const m=node.getWorldMatrix();
 if(Math.abs(Math.hypot(m[0],m[1],m[2])-1)>1e-4||Math.abs(Math.hypot(m[4],m[5],m[6])-1)>1e-4||Math.abs(Math.hypot(m[8],m[9],m[10])-1)>1e-4){console.log("skip scaled node",node.getName());continue;}
 for(const prim of mesh.listPrimitives()){
  const mat=prim.getMaterial()?.getName()??'';
  const kind=LAMP_MATS.has(mat)?'lamp':FLAG_MATS.has(mat)?'flag':null; if(!kind)continue;
  const pos=prim.getAttribute('POSITION'), idx=prim.getIndices(); if(!pos||!idx)continue;
  const n=pos.getCount(), arr=idx.getArray(), v=[0,0,0], W=new Float64Array(n*3);
  for(let i=0;i<n;i++){
   pos.getElement(i,v);
   const x=m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12], y=m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13], z=m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14];
   W[i*3]=x;W[i*3+1]=y;W[i*3+2]=z;
   if(mat==='Bale twine'&&Math.abs(z-SZ)<.05&&Math.abs(y-5.85)<.03&&CROSS.some(c=>Math.abs(x-c)<.05))guard++;
  }
  // Connected pieces (union-find over triangle indices).
  const par=Int32Array.from({length:n},(_,i)=>i), f=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i;};
  for(let t=0;t<arr.length;t+=3){const a=f(arr[t]);par[f(arr[t+1])]=a;par[f(arr[t+2])]=a;}
  const pieces=new Map(); for(let t=0;t<arr.length;t++){const r=f(arr[t]);if(!pieces.has(r))pieces.set(r,new Set());pieces.get(r).add(arr[t]);}
  let moved=0, dmax=0, nPieces=0;
  for(const set of pieces.values()){
   const ids=[...set], pts=ids.map(i=>[W[i*3],W[i*3+1],W[i*3+2]]);
   if(pts.every(p=>p[1]<4.3))continue;
   const b=fitPiece(kind,pts); let any=false;
   // A piece that runs over several curves (a cable carried past a mast) moves vertex by vertex instead.
   const ds=b?ids.map((_,k)=>yAt(b.c.np,b.c.nq,b.c.nsag,b.ts[k])-yAt(b.c.p,b.c.q,b.c.sag,b.ts[k]))
    :pts.map(p=>vertexDelta(kind,p));
   if(!b&&ds.some(d=>d===null))continue;
   ids.forEach((i,k)=>{
    const d=ds[k]; if(Math.abs(d)<1e-5)return;
    pos.getElement(i,v); v[0]+=m[1]*d; v[1]+=m[5]*d; v[2]+=m[9]*d; pos.setElement(i,v); moved++; any=true; dmax=Math.max(dmax,d);
   });
   if(any)nPieces++;
  }
  if(moved)stats.push(`${node.getName()} / ${mat}: ${nPieces} pieces, ${moved} vertices, lift up to ${dmax.toFixed(2)}`);
 }
}
console.log(stats.join('\n')||'nothing matched');
console.log('old south bunting anchor vertices found:',guard);
if(!guard&&!dry){console.log('South bunting is not at its old height; refusing to re-hang twice.');process.exit(1);}

// Outrigger arms rise to the new anchor height; the drop hangers are no longer needed.
const ARM_Y=7.22, OLD_ARM_Y=6.95;
for(const node of root.listNodes()){
 const name=node.getName();
 if(name==='Mast outrigger hanger'){stats.push('remove hanger');if(!dry){node.getMesh()?.listPrimitives().forEach(p=>p.dispose());node.getMesh()?.dispose();node.dispose();}}
 else if(name==='Mast outrigger arm'){
  const prim=node.getMesh().listPrimitives()[0], pos=prim.getAttribute('POSITION'), v=[0,0,0];
  if(!dry)for(let i=0;i<pos.getCount();i++){pos.getElement(i,v);v[1]+=ARM_Y-OLD_ARM_Y;pos.setElement(i,v);}
  stats.push('raise arm');
 }
}
if(dry){console.log('(dry run)');process.exit(0);}
root.setExtras({...root.getExtras(),festoonsRehung:true});
await io.write(path,doc);
console.log('written');
