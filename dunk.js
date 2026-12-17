import {Asset,Color,Vec3,VertexIterator} from "playcanvas";
import unkUrl from "./models/unk.glb?url";
import url from "./models/dunk.glb?url";
import {dressBooth,BOOTHS} from "./midway-dress.js";

// Row one is baked into the same mesh as the avenue. Keep the ground,
// perimeter and overhead strings anchored. The baked Corn Dogs bay retires.
export function shiftNorth(midway,dx){
    // The tent roof is part of the separate skyline mesh.
    const seen=new Set();
    for(const r of midway.findByName("Midway skyline surfaces").findComponents("render")){
        for(const {mesh} of r.meshInstances){
            const vb=mesh.vertexBuffer;
            if(seen.has(vb))continue;
            seen.add(vb);
            const it=new VertexIterator(vb),p=[];
            it.readData("POSITION",p);
            for(let i=0;i<p.length;i+=3){
                if(p[i]>30.5&&p[i]<37&&p[i+2]>-.4&&p[i+2]<4.4&&p[i+1]<8)p[i+1]-=20;
            }
            it.writeData("POSITION",p,vb.numVertices);it.end();
        }
    }
    for(const r of midway.findByName("Gallery and boardwalk surfaces").findComponents("render")){
        for(const mi of r.meshInstances){
            const vb=mi.mesh.vertexBuffer;
            if(seen.has(vb)||/grass|Straw-strewn|Bale twine|festoon/i.test(mi.material.name))continue;
            seen.add(vb);
            const it=new VertexIterator(vb),p=[];
            it.readData("POSITION",p);
            for(let i=0;i<p.length;i+=3){
                const x=p[i]-3.71,z=p[i+1]-2.05,y=1.14-p[i+2];
                // The prize case casks share their walnut with the fixed deck below grade.
                if(y<-.008 && mi.material.name.startsWith("Walnut board"))continue;
                if(z>6||z< -9.5||x< -31.6||x>37.1||y>8.8)continue;
                if(x>30.5 && z> -1.5)p[i+2]+=20;
                else p[i]+=dx;
            }
            it.writeData("POSITION",p,vb.numVertices);it.end();
            mi.mesh.aabb.halfExtents.x+=Math.abs(dx);
        }
    }
}

const clamp=v=>Math.min(1,Math.max(0,v));
// The thrown ball flies for real: gravity, 1 ms steps, and the bath's solid parts as simple shapes it
// bounces off. The first thing it touches decides the throw, so a ball that clips the target's rim or
// side, or the board behind it, never counts. Station-local metres (the station sits at the tank's axis).
const G=9.8,R=.044,STEP=.001;
function boxTest(lo,hi){
    return q=>{
        const cx=Math.min(Math.max(q.x,lo[0]),hi[0]),cy=Math.min(Math.max(q.y,lo[1]),hi[1]),cz=Math.min(Math.max(q.z,lo[2]),hi[2]);
        const dx=q.x-cx,dy=q.y-cy,dz=q.z-cz,d=Math.hypot(dx,dy,dz);
        return d<R?(d>1e-6?{d,n:[dx/d,dy/d,dz/d]}:{d:0,n:[0,0,1]}):null;
    };
}
// a disc facing +z: centre (cx,cy), faces at z0<z1, radius r; reports how far from the centre it was touched
function discTest(cx,cy,z0,z1,r){
    return q=>{
        const ux=q.x-cx,uy=q.y-cy,rad=Math.hypot(ux,uy),k=rad>r?r/rad:1;
        const px=cx+ux*k,py=cy+uy*k,pz=Math.min(Math.max(q.z,z0),z1);
        const dx=q.x-px,dy=q.y-py,dz=q.z-pz,d=Math.hypot(dx,dy,dz);
        return d<R?{d,n:d>1e-6?[dx/d,dy/d,dz/d]:[0,0,1],off:Math.min(rad,r)}:null;
    };
}
// an upright cylinder (the tank): axis (cx,cz), from y0 to y1
function drumTest(cx,cz,y0,y1,r){
    return q=>{
        const ux=q.x-cx,uz=q.z-cz,rad=Math.hypot(ux,uz),k=rad>r?r/rad:1;
        const px=cx+ux*k,pz=cz+uz*k,py=Math.min(Math.max(q.y,y0),y1);
        const dx=q.x-px,dy=q.y-py,dz=q.z-pz,d=Math.hypot(dx,dy,dz);
        return d<R?{d,n:d>1e-6?[dx/d,dy/d,dz/d]:[0,1,0]}:null;
    };
}
function ballTest(c,r){
    return q=>{
        const dx=q.x-c.x,dy=q.y-c.y,dz=q.z-c.z,l=Math.hypot(dx,dy,dz);
        return l<r+R?{d:l-r,n:l>1e-6?[dx/l,dy/l,dz/l]:[0,0,1]}:null;
    };
}
const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
export function mountDunk(app,world,group,solid,finish,fetchModel,audio){
    const x=31.5,root=group(world,"Dunk Unk"),lanes=[],eye=new Vec3(),look=new Vec3();
    root.setPosition(x,0,0);
    // posters, prize shelves, battens and ceiling plush, bunting, the plush crew in the john boat (no midway props, so no fetch)
    const dress=dressBooth(app,root,BOOTHS.dunk,null);
    const asset=new Asset("Dunk Unk","container");
    let lane=1,state="idle",hits=0,thrown=0,stroke=null,shot=null,feedback="",counter,house,ball;
    // Metres. The seat top is 2.337 high with 1.478 clear above it.
    // The replacement adult should have its local origin at the seated pelvis.
    const tankZ=-6.096, faceZ=tankZ+.14, centreY=2.22, band=.034;
    const line=5.45, step=1.524, bay=i=>(i-1)*3.68;
    const top=solid(root,"Polished walnut slab","box",finish("Walnut edge","#68321d"),[0,.84,3.34],[11.405,.111,1.135]);
    function matchCounter(m){
        counter=m;top.render.meshInstances[0].material=m;
        for(const r of house?.findComponents("render")||[])for(const mi of r.meshInstances)
            if(mi.material.name==="Dunk hardwood")mi.visible=false;
    }
    function view(n){
        eye.set(x+bay(lane),1.74,line+n*step);
        look.set(eye.x,2.14,tankZ);
    }
    view(0);
    function pose(l,drop=0,tip=0,push=0){
        l.seat.setLocalEulerAngles(88*tip,0,0);
        l.unk.setLocalPosition(0,2.35-drop*1.77,.12*drop);
        l.unk.setLocalEulerAngles(-13*drop,0,9*drop);
        l.target.setLocalPosition(1.78,centreY,.07-push*.15);
        l.latch.setLocalPosition(.53,2.21,-.4-tip*.27);
    }
    const foam=finish("Frozen spray","#9bfaff",.85);
    const drops=Array.from({length:30},()=>{const e=solid(root,"Spray","sphere",foam,[0,0,0],[.06,.13,.06]);e.enabled=false;return e});
    const tanks=fetchModel(url).then(src=>new Promise((resolve,reject)=>{
        asset.file={url:src,filename:"dunk.glb"};
        asset.once("error",reject);
        asset.once("load",()=>{
            try{
                const model=asset.resource.instantiateRenderEntity();
                function take(n,parent){
                    const e=model.findByName(n).clone();parent.addChild(e);return e;
                }
                house=take("House",root);
                if(counter)matchCounter(counter);
                ball=take("Ball",root);ball.enabled=false;
                for(let i=0;i<3;i++){
                    const station=group(root,"Bath "+(i+1));
                    station.setLocalPosition(bay(i)-.76,0,tankZ);
                    take("Tank",station);
                    const l={seat:take("Seat",station),unk:take("Unk",station),target:take("Target",station),
                        latch:solid(station,"Sliding catch","box",foam,[0,0,0],[.12,.08,.35])};
                    l.seat.setLocalPosition(0,2.29,-.62);
                    l.rack=Array.from({length:3},(_,j)=>{
                        const e=take("Ball",station);e.setLocalPosition(1.43+j*.11,.94,3.24-tankZ);return e;
                    });
                    lanes.push(l);pose(l);
                    const light=group(station,"Ring light");
                    light.setLocalPosition(.55,3.46,2);
                    light.addComponent("light",{type:"omni",range:5.3,intensity:1.75,color:new Color(1,.83,.69)});
                }
                model.destroy();resolve();
            }catch(e){reject(e)}
        });
        app.assets.add(asset);app.assets.load(asset);
    }));
    const viewer=new Asset("UnkWorldWyd","container");
    const loaded=tanks.then(()=>fetchModel(unkUrl)).then(src=>new Promise((resolve,reject)=>{
        viewer.file={url:src,filename:"unk.glb"};
        viewer.once("error",reject);
        viewer.once("load",()=>{
            const l=lanes[1], parent=l.unk.parent;
            l.unk.destroy();
            l.unk=viewer.resource.instantiateRenderEntity();
            parent.addChild(l.unk);
            pose(l);
            resolve();
        });
        app.assets.add(viewer);app.assets.load(viewer);
    }));
    function reset(){
        stroke=shot=null;hits=thrown=0;feedback="";
        if(ball)ball.enabled=false;
        for(const l of lanes){pose(l);for(const e of l.rack)e.enabled=true}
        for(const e of drops)e.enabled=false;
        view(0);
    }
    const ideal=()=>.72+.055*hits;
    function moveStroke(y,time,cx){
        if(!stroke)return;
        const s=stroke;
        s.dy=Math.max(0,s.y-y);s.dx=cx-s.x;
        s.wobble=Math.max(s.wobble,Math.abs(s.dx));
        s.power=clamp(2.65*s.dy+.14*Math.min(1,1000*s.dy/Math.max(1,time-s.t)));
    }
    function release(origin,aim,ads,time){
        if(!stroke)return;
        const s=stroke;stroke=null;
        // where the ball is sent: the locked aim on the target's face, pushed sideways by the stroke's drift
        // (half the old pull, so a steady hand lands where it aims) and up or down by a wrong push
        const dz=origin.z-faceZ,scale=dz/(origin.z-aim.z);
        const error=s.power-ideal(),toss= Math.max(0,s.wobble-.024);
        const end=new Vec3(origin.x+(aim.x-origin.x)*scale+dz*(s.dx*.45+Math.sign(s.dx||1)*toss),
            origin.y+(aim.y-origin.y)*scale+error*dz*.15,faceZ+R);
        const from=origin.clone();from.y-=.27;from.z-=.68;from.x+=.28;
        const run=Math.hypot(end.x-from.x,end.z-from.z),T=run/(14+8*s.power);
        const v=new Vec3((end.x-from.x)/T,(end.y-from.y)/T+G*T/2,(end.z-from.z)/T);
        shot={q:from.clone(),v,prims:solids(),error,wobble:s.wobble,t:0,impact:null,first:null,hit:false,off:1,sunk:0,rest:false,acc:0};
        lanes[lane].rack[2-thrown++].enabled=false;
        feedback="";audio.sfx("throw");ball.enabled=true;ball.setPosition(from);
    }
    // The solid parts of all three baths, in world metres, with how lively each bounce is.
    function solids(){
        const out=[];
        lanes.forEach((l,i)=>{
            const sx=x+bay(i)-.76,sz=tankZ,u=l.unk.getLocalPosition();
            const box=(kind,e,lo,hi)=>out.push({kind,e,test:boxTest([sx+lo[0],lo[1],sz+lo[2]],[sx+hi[0],hi[1],sz+hi[2]])});
            out.push({kind:i===lane?"plate":"post",e:.2,test:discTest(sx+1.78,centreY,sz+.097,sz+.146,.19)});
            box("board",.18,[1.24,.13,-.25],[2.32,3.27,-.165]);
            box("shelf",.2,[1.24,2.83,-.175],[2.32,2.89,.195]);
            for(const px of [-1.1,1.1])box("post",.4,[px-.045,0,-.33],[px+.045,3.92,-.23]);
            box("post",.4,[-1.14,3.84,-.33],[1.14,3.9,-.23]);
            out.push({kind:"tank",e:.25,test:drumTest(sx,sz,0,2.07,1.18)});
            out.push({kind:"unk",e:.25,test:ballTest(new Vec3(sx,u.y+.34,sz+u.z+.12),.3)});
            out.push({kind:"unk",e:.25,test:ballTest(new Vec3(sx,u.y+.79,sz+u.z+.12),.24)});
        });
        // the deck, the back wall and the canvas sides
        out.push({kind:"floor",e:.35,test:q=>q.y<.122+R?{d:q.y-.122,n:[0,1,0]}:null});
        out.push({kind:"wall",e:.3,test:q=>q.z<-9.396+R?{d:q.z+9.396,n:[0,0,1]}:null});
        out.push({kind:"wall",e:.3,test:q=>q.x<x-5.63+R?{d:q.x-x+5.63,n:[1,0,0]}:null});
        out.push({kind:"wall",e:.3,test:q=>q.x>x+5.63-R?{d:x+5.63-q.x,n:[-1,0,0]}:null});
        return out;
    }
    function fly(a){
        const q=a.q,v=a.v;
        if(a.sunk){   // in the bath: it slows at once and sinks out of sight
            a.sunk+=STEP;v.mulScalar(.995);v.y=Math.max(v.y-G*STEP*.15,-.7);q.add(new Vec3().copy(v).mulScalar(STEP));
            if(a.sunk>.6)a.rest=true;
            return;
        }
        v.y-=G*STEP;q.x+=v.x*STEP;q.y+=v.y*STEP;q.z+=v.z*STEP;
        for(const c of a.prims){
            const h=c.test(q);if(!h)continue;
            const [nx,ny,nz]=h.n;
            if(!a.first){a.first={kind:c.kind,off:h.off??1,face:nz>.7};a.impact=a.t}
            if(c.kind==="tank"&&ny>.7){a.sunk=STEP;audio.sfx("splashHit");v.set(v.x*.15,Math.min(v.y,0)*.25,v.z*.15);return}
            const pen=R-h.d;q.x+=nx*pen;q.y+=ny*pen;q.z+=nz*pen;
            const vn=v.x*nx+v.y*ny+v.z*nz;
            if(vn<0){
                if(c.kind!=="plate" && vn<-.75 && a.t>=(a.nextHit??0)){
                    const sound=c.kind==="tank"?"tankKnock":c.kind==="floor"||c.kind==="unk"?"ballBounce":"ballWood";
                    audio.sfx(sound,{vel:Math.min(1,-vn/8)});
                    a.nextHit=a.t+.075;
                }
                const tx=v.x-vn*nx,ty=v.y-vn*ny,tz=v.z-vn*nz,f=.8;
                v.set(tx*f-c.e*vn*nx,ty*f-c.e*vn*ny,tz*f-c.e*vn*nz);
                if(-vn>1.2)a.knocks=(a.knocks||0)+1;
            }
            if(c.kind==="floor"&&v.length()<.3){v.set(0,0,0);a.rest=true}
        }
    }
    function tick(dt){
        if(!shot)return;
        const l=lanes[lane],a=shot;
        a.t+=dt;a.acc+=Math.min(dt,.05);
        while(a.acc>=STEP&&!a.rest){fly(a);a.acc-=STEP}
        if(a.t>3.2&&!a.first){a.first={kind:"wall",off:1};a.impact=a.t}
        if(ball.enabled){
            ball.setPosition(a.q);ball.rotateLocal(40*a.v.length()*dt,0,0);
            if(a.rest&&a.sunk)ball.enabled=false;
        }
        if(!a.first)return;
        const t=a.t-a.impact;
        if(!a.resolved){
            a.resolved=true;
            const f=a.first,plate=f.kind==="plate";
            a.off=plate?f.off:1;
            a.hit=plate&&f.face&&f.off<=.076&&Math.abs(a.error)<=band+1e-6&&a.wobble<.022;
            if(plate)audio.sfx("tinDuck");
            if(a.hit){audio.sfx("seatLatch");hits++;feedback="Dunk!  +100";audio.sfx("comboPing",{streak:hits})}
            else feedback=!plate?"Miss":a.off>.076||!f.face?"Hit the red centre":a.error < -band?"Too soft to trip":a.error>band?"Released too late":"Push straighter";
        }
        if(a.hit){
            const drop=smooth((t-.09)/.48)*(1-smooth((t-1.35)/.56));
            pose(l,drop,smooth(t/.2)*(1-smooth((t-1.68)/.33)),1-smooth(t/.45));
            if(t>.34&&!a.wet){a.wet=true;audio.sfx("splashHit");audio.sfx("splashHit",{delay:.12})}
            drops.forEach((e,i)=>{
                const u=(t-.34-i%5*.024)/.81,r=.17+u*.79;
                e.enabled=u>0&&u<1;
                if(e.enabled)e.setLocalPosition(bay(lane)-.76+r*Math.cos(i*2.4),1.75+(3+i%7*.67)*u*(1-u),tankZ+r*Math.sin(i*2.4));
            });
            view(hits-1+smooth((t-1.08)/.94));
        }else pose(l,0,0,a.off<.19?.43*Math.sin(Math.PI*clamp(t/.32)):0);
        if(t>(a.hit?2.1:.9)&&(a.rest||a.t>2.6)){
            pose(l);shot=null;ball.enabled=false;
            if(thrown===3)state="results";
        }
    }
    return {id:"dunk",title:"Dunk Unk",x,loaded,eye,look,matchCounter,stroke:true,lockStrokeAim:true,noZoom:true,
        get fov(){return 42},get counterZ(){return line},get standX(){return x+bay(lane)},
        pick(px){lane=Math.max(0,Math.min(2,Math.round((px-x)/3.68)+1));view(0)},
        stationName(px){return "Dunk Unk · "+(px<x-1.84?"Left":px>x+1.84?"Right":"Centre")},
        start(){reset();state="playing";audio.sfx("roundStart");},leave(){reset();state="idle"},
        charge(y,t,cx){if(state==="playing"&&!shot&&!stroke)stroke={y,t,x:cx,power:0,wobble:0,dx:0,dy:0}},
        cancelCharge(){stroke=null},moveStroke,release,tick,
        get state(){return state},get charging(){return !!stroke},get power(){return stroke?.power||0},
        get green(){return [ideal()-band,ideal()+band]},
        get powerLabel(){return shot?feedback||"In flight":!stroke?"Hold LMB and push up":stroke.wobble>=.022?"Keep straight":Math.abs(stroke.power-ideal())<=band+1e-6?"Release!":stroke.power>ideal()?"Too hard":"Push up"},
        get hud(){return (3-thrown)+" balls left   ·   "+hits+(hits===1?" dunk":" dunks")+"   ·   "+(hits*5)+" ft back   ·   "+feedback},
        get stats(){return {score:100*hits,stats:{hits,thrown}}},get result(){return hits+" / 3 dunks"},
        destroy(){dress.destroy();root.destroy();app.assets.remove(viewer);viewer.unload();app.assets.remove(asset);asset.unload();foam.destroy()}
    };
}

