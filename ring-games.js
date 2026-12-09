import layout from "./bottle-layout.json";
import {ringPrize} from "./stats.mjs";
import { batchStatic } from "./static-batch.js";
import {Asset, BLEND_NONE, Color, Entity, PIXELFORMAT_RGBA8, Quat, StandardMaterial, Texture, Vec3} from "playcanvas";
import pegUrl from "./models/peg-rings.glb?url";
import bottleUrl from "./models/bottle-rings.glb?url";

// Lip of a glass bottle standing on the turntable. Rings drop over this open mouth.
const lipHeight=layout.deckHeight+layout.bottleHeight;
export function platformHeight(x,z){
    // A continuous ramp through the treads (the eye glides up the stairs instead of stepping), eased again in booth.js.
    if(Math.abs(x-30.2-layout.platformX)>layout.platformWidth/2)return 0;
    const distance=21.5-3.98-z, top=layout.steps*layout.rise, run=(layout.steps-1)*layout.tread+layout.tread*.9;
    if(distance<=layout.landingDepth)return distance<0?0:top;
    if(distance>=layout.landingDepth+run)return 0;
    const u=(distance-layout.landingDepth)/run;
    return top*(1-u*u*(3-2*u)*.25-u*.75);
}
const UP=new Vec3(0,1,0);
const tmp=new Vec3(), tmp2=new Vec3(), tmpQ=new Quat();
function normalOf(ex,ez,out){tmpQ.setFromEulerAngles(ex,0,ez);tmpQ.transformVector(UP,out);return out;}
export function mountRings(app,world,group,finish,fetchModel,id,audio){
    const sfx=(name,o)=>audio?.sfx?.(name,o);
    const soda=id==="bottle", x=soda?30.2:-30.2, z=21.5;
    const title=soda?"Bottle Wrangler":"Put A Ring On It";
    const root=group(world,title);
    root.setLocalPosition(x,0,z);root.setLocalEulerAngles(0,180,0);
    const spinner=group(root,"Bottle turntable");spinner.setLocalPosition(0,0,.3);
    const offset=group(spinner,"Lathed bottles");offset.setLocalPosition(0,0,-.3);
    const url=soda?bottleUrl:pegUrl;
    const asset=new Asset(title,"container",{url,filename:id+"-rings.glb"});
    let template=null;
    const loaded=fetchModel(url).then(blob=>new Promise((resolve,reject)=>{
        asset.file={url:blob,filename:id+"-rings.glb"};asset.once("error",reject);
        asset.once("load",()=>{
            const model=asset.resource.instantiateRenderEntity();root.addChild(model);
            // The rope tossing ring is authored in Blender; every throw clones it.
            template=model.findByName("Toss ring");
            if(template)template.enabled=false;
            for(const node of model.find(e=>e.name.startsWith("Spinner")))node.reparent(offset);
            // The brown bonus bottles are one merged mesh; left blended, their sort order against the green glass flips as you move and they pop in and out.
            // Search root, not model: the Spinner bottles were just reparented under the turntable.
            if(soda)for(const r of root.findComponents("render"))for(const mi of r.meshInstances){const m=mi.material;
                if(/Brown bonus/i.test(m.name)){m.blendType=BLEND_NONE;m.opacity=1;m.depthWrite=true;m.update();}   // dark amber glass drawn opaque, so the clear bottles always blend over it
                else if(/glass/i.test(m.name)){m.depthWrite=false;m.update();}}
            // The booth never moves (the turning bottles were reparented out above). The toss ring is
            // cloned for every throw, and a clone keeps its batch group, so it stays out.
            batchStatic(app,id+" rings static",[model],e=>e===template);
            if(!soda)makeTimer();
            resolve();
        });app.assets.add(asset);app.assets.load(asset);
    }));
    // Flip-clock face above the pegs (the Blender model supplies the housing): two cards that show the seconds left.
    let timerTex=null,timerCanvas=null,timerShown=-1;
    function drawTimer(n){
        if(n===timerShown||!timerTex)return;timerShown=n;
        const c=timerCanvas.getContext("2d"),t=String(Math.max(0,n)).padStart(2,"0");
        c.fillStyle="#0c0a09";c.fillRect(0,0,512,160);
        for(let i=0;i<2;i++){
            const x=96+i*168,y=14,w=148,h=132;
            const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,"#3a3630");g.addColorStop(.5,"#25221e");g.addColorStop(.5,"#161412");g.addColorStop(1,"#1d1a17");
            c.fillStyle=g;c.beginPath();c.roundRect(x,y,w,h,12);c.fill();
            c.fillStyle=n<=10&&n>0?"#ff6a4a":"#f6ecd0";c.font="bold 118px 'Arial Black',Impact,sans-serif";c.textAlign="center";c.textBaseline="middle";
            c.fillText(t[i],x+w/2,y+h/2+6);
            c.fillStyle="#000";c.fillRect(x,y+h/2-2,w,4);
            c.fillStyle="#6b625a";c.beginPath();c.arc(x+8,y+h/2,5,0,7);c.arc(x+w-8,y+h/2,5,0,7);c.fill();
        }
        c.fillStyle="#d9a85c";c.font="bold 22px sans-serif";c.textAlign="center";c.fillText("SEC",44,80);c.fillText("LEFT",468,80);
        timerTex.upload();
    }
    function makeTimer(){
        timerCanvas=document.createElement("canvas");timerCanvas.width=512;timerCanvas.height=160;
        timerTex=new Texture(app.graphicsDevice,{name:"Flip clock",width:512,height:160,format:PIXELFORMAT_RGBA8,mipmaps:false});
        timerTex.setSource(timerCanvas);
        const mat=new StandardMaterial();mat.diffuse=new Color(0,0,0);mat.emissive=new Color(1,1,1);mat.emissiveMap=timerTex;mat.emissiveIntensity=1.1;mat.useLighting=false;mat.update();
        const face=new Entity("Flip clock face");face.addComponent("render",{type:"plane",material:mat});
        face.setLocalPosition(0,3.26,layout.peg.wallZ+.268);face.setLocalEulerAngles(90,0,0);face.setLocalScale(1.42,1,.44);
        root.addChild(face);drawTimer(60);
    }
    const ringR=soda?layout.ringRadius:layout.peg.ringRadius, tubeR=soda?layout.tubeRadius:layout.peg.tubeRadius;
    const innerR=ringR-tubeR, outerR=ringR+tubeR;
    const shots=[],targets=[];
    if(soda){
        for(const [row,[count,radius]] of layout.rows.entries()){
            for(let i=0;i<count;i++){
                const a=(i+.5*(row%2))*2*Math.PI/count;
                // x/z relative to the turntable centre; the axis points up out of the open mouth.
                const gold=layout.gold.some(([r,k])=>r===row&&k===i);
                targets.push({x:radius*Math.cos(a),y:lipHeight,z:radius*Math.sin(a),rod:layout.lipRadius,points:gold?layout.goldPoints:100,
                    d:new Vec3(0,1,0),slide:lipHeight-(layout.deckHeight+tubeR+.004),rest:null});
            }
        }
    }else{
        const pg=layout.peg;
        // Scattered pegs with values 1-50 (game/scripts/make-peg-layout.py). The ball on each tip is what the ring has to clear.
        for(const peg of pg.pegs){
            const bx=peg.x, by=peg.y;
            const tip=new Vec3(bx,by+pg.rise,pg.tipZ), d=tip.clone().sub(new Vec3(bx,by-.02,pg.baseZ)).normalize();
            // Hung on an inclined peg a ring rests on the peg's underside: its centre sits one clearance below the axis.
            const down=new Vec3(0,-1,0).sub(d.clone().mulScalar(-d.y)).normalize();
            targets.push({x:tip.x,y:tip.y,z:tip.z,rod:pg.ballRadius,points:peg.points,d,slide:tip.distance(new Vec3(bx,by-.02,pg.baseZ))-.16,
                rest:down.mulScalar(innerR-pg.pegRadius*.82-.004)});
        }
    }
    let lastSecond=-1,buzzed=false,lastRattle=0;
    let angle=0,state="idle",remaining=60,score=0,hits=0,thrown=0,golds=0,charge=false,power=0,cooldown=0;
    function leave(){
        for(const s of shots)s.entity.destroy();shots.length=0;
        for(const t of targets)t.used=false;
        state="idle";remaining=60;score=hits=thrown=golds=0;charge=false;power=cooldown=0;
        lastSecond=-1;buzzed=false;
    }
    function release(origin,aim){
        if(!charge||!template)return;charge=false;
        const oz=z-origin.z, dz=origin.z-aim.z, dy=aim.y-origin.y;
        const f=soda?(lipHeight-origin.y)/Math.min(-.02,dy):(layout.peg.tipZ-oz)/dz;
        const ax=Math.max(-4,Math.min(4,x-origin.x+(origin.x-aim.x)*f));
        const az=soda?Math.max(-2,Math.min(2.6,oz+dz*f)):layout.peg.tipZ;
        const ay=soda?lipHeight:Math.max(.5,Math.min(3.6,origin.y+dy*f));
        const startY=soda?origin.y-.21:1.51, startX=soda?x-origin.x+.11:.11;
        const time=.76, reach=.92+power*.16;
        const entity=template.clone();entity.name="Thrown rope ring";entity.enabled=true;root.addChild(entity);
        shots.push({entity,x:startX,y:startY,z:4.05,vx:(ax-startX)/time,vy:(ay-startY)/time+4.905*time,vz:(az-4.05)*reach/time,age:0,ex:0,ey:0,ez:0,tw:0,wex:0,wez:0,wey:0});
        sfx("ringWhirr",{vel:.3+power*.7});thrown++;cooldown=.42;power=0;
    }
    // World (root) position of a target now; bottles ride the turntable.
    function targetNow(t,out){
        if(!soda)return out.set(t.x,t.y,t.z);
        const c=Math.cos(angle),d=Math.sin(angle);
        return out.set(t.x*c+t.z*d,t.y,.3+t.z*c-t.x*d);
    }
    const onTurntable=(px,pz)=>soda&&Math.hypot(px,pz-.3)<1.6;
    const surfaceAt=(px,pz)=>onTurntable(px,pz)?"deck":(pz>2.94&&pz<3.96)?(soda?"marble":"wood"):(soda?"tile":"wood");
    function groundAt(px,pz){
        if(onTurntable(px,pz))return layout.deckHeight;
        if(pz>2.94&&pz<3.96)return soda?.88:1.385;
        return soda?.165:.16;
    }
    function settle(s){
        s.rested=true;s.vx=s.vy=s.vz=0;
        s.entity.setLocalPosition(s.x,s.y,s.z);
        s.entity.setLocalEulerAngles(0,(s.age*53)%360,0);
        if(onTurntable(s.x,s.z)){
            // Lying on the turntable, the ring now rides round with the bottles.
            const c=Math.cos(angle),d=Math.sin(angle),dx=s.x,dz=s.z-.3;
            s.entity.reparent(spinner);
            s.entity.setLocalPosition(dx*c-dz*d,s.y,dx*d+dz*c);
            s.entity.setLocalEulerAngles(0,(s.age*53)%360-angle*180/Math.PI,0);
        }
    }
    function tumble(s,k){
        s.tw=1.2+Math.random();
        const now=performance.now();
        if(now-lastRattle>250){lastRattle=now;sfx("ringRattle",{dur:Math.min(.9,s.tw*.6),vel:.4*k,glass:true});}
        const r=()=>(Math.random()<.5?-1:1)*(240+Math.random()*420)*k;
        s.wex=r();s.wez=r();s.wey=r()*.8;
    }
    function step(s,dt){
        const ox=s.x,oy=s.y,oz=s.z;s.age+=dt;
        s.x+=s.vx*dt;s.y+=s.vy*dt-4.905*dt*dt;s.vy-=9.81*dt;s.z+=s.vz*dt;
        const wx=(soda?0:52)+7*Math.sin(s.age*12), wz=4*Math.sin(s.age*9);
        if(soda&&s.tw>0){
            // Tumbling after a strike: the ring spins about all three axes, slowing as it loses energy.
            s.tw-=dt;const damp=Math.max(0,1-dt*.9);
            s.wex*=damp;s.wez*=damp;s.wey*=damp;
            s.ex+=s.wex*dt;s.ez+=s.wez*dt;s.ey+=s.wey*dt;
        }else{
            s.ex=((s.ex+180)%360+360)%360-180;s.ez=((s.ez+180)%360+360)%360-180;
            const k=Math.min(1,dt*(soda?5:30));s.ex+=(wx-s.ex)*k;s.ez+=(wz-s.ez)*k;
        }
        // The wall behind the pegs is solid: a ring that reaches it drops.
        if(!soda&&s.z<layout.peg.baseZ+.07&&s.vz<0){sfx("boardSlap",{vel:Math.min(1,Math.abs(s.vz)/4)});s.z=layout.peg.baseZ+.07;s.vz=Math.abs(s.vz)*.2;s.vx*=.5;}
        // Floors the ring can land on: the turntable top, the counter, the booth floor. Misses stay put until the round ends.
        const floorY=groundAt(s.x,s.z);
        const lift=tubeR+(soda?ringR*Math.max(Math.abs(Math.sin(s.ex*Math.PI/180)),Math.abs(Math.sin(s.ez*Math.PI/180))):0);
        if(s.y-lift<=floorY&&s.vy<0){
            s.y=floorY+lift;
            const hitSpeed=Math.abs(s.vy),surface=surfaceAt(s.x,s.z);
            sfx("ringFloor",{vel:Math.min(1.2,hitSpeed/5),surface});
            if(hitSpeed<1){if(hitSpeed>.3)sfx("coinSpin",{vel:Math.min(1,hitSpeed),surface,delay:.08});settle(s);return;}
            s.vy=-s.vy*.3;s.vx*=.6;s.vz*=.6;
            if(soda)tumble(s,.6);else{s.ex*=.4;s.ez*=.4;}
        }
        const n=normalOf(s.ex,s.ez,tmp);
        for(const t of targets){
            if(soda&&t.used)continue;
            const T=targetNow(t,tmp2);
            if(n.dot(t.d)<0)n.mulScalar(-1);
            const g0=n.x*(T.x-ox)+n.y*(T.y-oy)+n.z*(T.z-oz), g1=n.x*(T.x-s.x)+n.y*(T.y-s.y)+n.z*(T.z-s.z);
            if(!(g0<0&&g1>=0))continue;
            // Ring plane sweeps through the rod tip: where on the ring does the rod pass?
            const k=-g0/(g1-g0), cx=ox+(s.x-ox)*k, cy=oy+(s.y-oy)*k, cz=oz+(s.z-oz)*k;
            const off=new Vec3(cx-T.x,cy-T.y,cz-T.z);
            const cosPhi=Math.max(.35,n.dot(t.d)), reach=t.rod/cosPhi, miss=off.length();
            if(miss+reach*(soda?.5:1)<innerR){
                t.used=true;
                sfx("ringCatch",{soda,points:t.points});
                if(soda&&t.points>100)sfx("goldBell",{delay:.1});
                const q0=new Quat().setFromEulerAngles(s.ex,0,s.ez);
                const q1=new Quat();
                const axis=new Vec3().cross(UP,t.d);
                if(axis.length()<1e-5)q1.set(0,0,0,1);else q1.setFromAxisAngle(axis.normalize(),Math.acos(Math.max(-1,Math.min(1,UP.dot(t.d))))*180/Math.PI);
                const lead={target:t,u:0,from:new Vec3(cx,cy,cz),q0,q1,off0:off,tip:new Vec3(T.x,T.y,T.z)};
                if(soda){
                    // Switch into the turntable's frame so the ring rides the bottle from here on.
                    const c=Math.cos(angle),d=Math.sin(angle);
                    const dx=cx,dz=cz-.3;
                    lead.off0=new Vec3(dx*c-dz*d-t.x,cy-t.y,dx*d+dz*c-t.z);
                    lead.tip.set(t.x,t.y,t.z);
                    lead.q0=new Quat().setFromEulerAngles(0,-angle*180/Math.PI,0).mul(q0);
                    s.entity.reparent(spinner);
                }
                s.caught=lead;s.slide=0;
                return;
            }
            if(miss<outerR+reach){
                const rimVel=Math.min(1.2,Math.hypot(s.vx,s.vy,s.vz)/6);
                if(soda){sfx(Math.random()<.5?"glassTink":"glassTonk",{vel:rimVel});}
                else{sfx("ringPeg",{vel:rimVel});sfx("ringBrass",{vel:rimVel,delay:.012});}
                if(soda){
                    // Rim strike: the ring hops off toward a neighbouring bottle (and about one time in ten clears the turntable).
                    let hx=s.x-T.x,hz=s.z-T.z;const hl=Math.hypot(hx,hz);
                    if(hl<1e-4){const r=Math.random()*6.283;hx=Math.cos(r);hz=Math.sin(r);}else{hx/=hl;hz/=hl;}
                    const fling=Math.random()<.1, speed=fling?3+Math.random()*1.5:.7+Math.random()*1;
                    s.vx=hx*speed+(Math.random()-.5)*.8;s.vz=hz*speed+(Math.random()-.5)*.8;
                    s.vy=Math.abs(s.vy)*(fling?.8:.4+Math.random()*.15);
                    tumble(s,fling?1.3:1);
                }else{s.vy=Math.abs(s.vy)*.8;s.vx+=(cx-T.x)*7;s.vz=Math.abs(s.vz)*.6;}
                break;
            }
        }
        s.entity.setLocalPosition(s.x,s.y,s.z);
        s.entity.setLocalEulerAngles(s.ex,s.ey||0,s.ez);
    }
    function slideRing(s,dt){
        const c=s.caught,t=c.target;
        c.u=Math.min(1,c.u+dt/(soda?.45:.4));
        const e=c.u*c.u, w=Math.min(1,c.u*1.6);
        const p=new Vec3(c.tip.x,c.tip.y,c.tip.z).sub(t.d.clone().mulScalar(t.slide*e));
        // The ring keeps the offset it arrived with, then settles onto the peg or around the neck.
        const rest=t.rest||new Vec3();
        p.add(new Vec3().lerp(c.off0,rest,w));
        s.entity.setLocalPosition(p);
        s.entity.setLocalRotation(new Quat().slerp(c.q0,c.q1,Math.min(1,c.u*1.4)));
        if(c.u===1)s.kept=true;
    }
    return {id,x,title,loaded,start(){leave();state="playing";sfx("roundStart");},leave,release,
        charge(){if(state==="playing"&&remaining>0&&cooldown<=0){charge=true;power=0;sfx("windup");}},
        cancelCharge(){charge=false;power=0;},
        tick(dt){
            if(!soda)drawTimer(state==="playing"?Math.ceil(remaining):state==="results"?0:60);
            angle=(angle+dt*.38)%(2*Math.PI);spinner.setLocalEulerAngles(0,angle*180/Math.PI,0);
            if(state!=="playing")return;
            remaining=Math.max(0,remaining-dt);cooldown=Math.max(0,cooldown-dt);
            const second=Math.ceil(remaining);
            if(second!==lastSecond){
                if(lastSecond>=0){if(!soda)sfx("flip",{big:second%10===0||second===0});else if(second<=10&&second>0)sfx("tick");}
                lastSecond=second;
            }
            if(soda&&Math.random()<dt*1.4)sfx("glassClink",{vel:.15+Math.random()*.25});
            if(remaining<=0&&!buzzed){buzzed=true;sfx("buzzer");}
            if(charge)power=Math.min(1,power+dt);if(!remaining)charge=false;
            for(const s of [...shots]){
                for(let left=dt;left>0&&!s.kept&&!s.caught&&!s.rested;left-=1/180)step(s,Math.min(left,1/180));
                if(s.caught&&!s.kept){
                    slideRing(s,dt);
                    if(s.kept){sfx("scorePop",{vel:.6});hits++;score+=s.caught.target.points;if(soda&&s.caught.target.points>100)golds++;}
                }
                if(!s.caught&&!s.rested&&(s.y<-2||s.age>12||Math.abs(s.x)>8)){s.entity.destroy();shots.splice(shots.indexOf(s),1);}
            }
            if(!remaining&&shots.every(s=>s.kept||s.rested)){
                state="results";
                const prize=ringPrize(id,score,hits);
                if(prize&&prize.tickets>=15){sfx("winBig",{delay:.5});sfx("ticketPrint",{delay:1.3});sfx("plush",{delay:2});}
                else if(prize){sfx("winSmall",{delay:.5});sfx("ticketPrint",{delay:1.2});if(prize.tickets>=10)sfx("plush",{delay:1.9});}
                else sfx("lose",{delay:.5});
            }
        },
        get state(){return state;},get charging(){return charge;},get power(){return power;},
        get hud(){return score+" points   |   "+hits+" ringed   |   "+Math.ceil(remaining)+"s";},
        get result(){return hits+" ringed · "+score+" points";},
        get stats(){return {score,stats:{hits,thrown,gold:golds},extra:{prize:ringPrize(id,score,hits)?.prize||"None this time"}};},
        destroy(){leave();root.destroy();app.assets.remove(asset);asset.unload();}
    };
}
