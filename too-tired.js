import { Asset, Vec3 } from "playcanvas";
import modelUrl from "./models/too-tired.glb?url";
import { STADIUM as S, LANES, swing, advance, launch, reward } from "./football-pass.mjs";
import { mountFlipClock } from "./balloon-clock.js";

export function mountTooTired(app, world, group, solid, paint, fetchModel, audio) {
    const root=group(world,"Too Tired"), shell=group(root,"BadYear Stadium");
    shell.setLocalPosition(S.x,0,S.z);
    // The counter faces increasing world Z across the rear avenue.
    const cord=paint("Tire suspension braid","#a99570"), brass=paint("Stadium clock trim","#bba365");
    const clockMount=group(shell,"Sideline play clock");
    clockMount.setLocalPosition(4.12,2.9,-6.86);
    const clock=mountFlipClock(app,clockMount,group,solid,paint,brass,{at:[0,0,0],scale:.6,housing:"#182738",name:"Play clock"});
    const rigs=[], pool=[];
    const asset=new Asset("BadYear Stadium","container",{url:modelUrl,filename:"too-tired.glb"});
    const loaded=fetchModel(modelUrl).then(url=>new Promise((resolve,reject)=>{
        asset.file={url,filename:"too-tired.glb"};
        asset.once("error",reject);
        asset.once("load",()=>{
            const model=asset.resource.instantiateRenderEntity();
            shell.addChild(model);
            // gltfpack moves each template's mesh onto an unnamed child (it carries the dequantisation transform),
            // so take the named node itself, with whatever is under it, and never a template inside another one.
            const named=model.find(e=>e.name.includes("template"));
            const templates=named.filter(e=>{for(let p=e.parent;p;p=p.parent)if(named.includes(p))return false;return true;});
            function attach(parent,pattern) {
                for (const e of templates.filter(e=>pattern.test(e.name))) { const c=e.clone(); c.enabled=true; parent.addChild(c); }
            }
            for (const [i,x] of LANES.entries()) {
                const pivot=group(root,"Suspension "+(i+1)); pivot.setLocalPosition(x,S.pivotY,S.targetZ);
                const tire=group(pivot,"Swinging car tire"); tire.setLocalPosition(0,-S.length,0);
                attach(tire,/Tire template|Tread template/);
                solid(pivot,"Hanging rope","cylinder",cord,[0,-(S.length-.29)/2,0],[.023,S.length-.29,.023]);
                rigs.push({pivot,tire});
            }
            for(let i=0;i<6;i++){
                const e=group(root,"Spiral pass "+(i+1)); attach(e,/Pass template/); e.enabled=false; pool.push(e);
            }
            for(const e of templates)e.enabled=false;
            resolve();
        });
        app.assets.add(asset);app.assets.load(asset);
    }));
    let state="idle", time=0, left=60, charging=false, power=0, reload=0, lane=1, hits=0, thrown=0, message="", shots=[];
    const eye=new Vec3(),look=new Vec3();
    function pick(px){
        lane=LANES.reduce((best,x,i)=>Math.abs(px-x)<Math.abs(px-LANES[best])?i:best,0);
        eye.set(LANES[lane],1.72,S.counterZ);look.set(LANES[lane],2.13,S.targetZ);
    }
    pick(S.x);
    function leave(){
        state="idle"; left=60; charging=false; power=reload=hits=thrown=0;message="";shots=[];
        for(const e of pool)e.enabled=false;
        clock.show(60);
    }
    return {id:"football",title:"Too Tired",x:S.x,counterZ:S.counterZ,reach:4.88,loaded,eye,look,fov:39,pick,
        get standX(){return LANES[lane];},leave,
        start(){leave();state="playing";audio.sfx("roundStart");},
        charge(){if(state==="playing"&&left>0&&reload<=0){charging=true;power=0;}},
        cancelCharge(){charging=false;power=0;},
        release(origin,aim){
            if(!charging||!left)return;
            charging=false;
            const e=pool.find(e=>!e.enabled);
            if(!e)return;
            const b=launch(origin,aim,lane,power);
            b.entity=e;e.enabled=true;e.setLocalPosition(b.x,b.y,b.z);shots.push(b);thrown++;reload=.55;
            audio.sfx("throw",{vel:.65+power*.35});power=0;
        },
        tick(dt){
            const startTime=time;time+=dt;
            rigs.forEach((rig,i)=>{
                const s=swing(time,i);
                rig.pivot.setLocalEulerAngles(0,0,s.angle*180/Math.PI);
                rig.tire.setLocalEulerAngles(0,s.yaw*180/Math.PI,0);   // the twist about its own rope
            });
            clock.tick(dt);
            if(state!=="playing")return;
            const before=left;left=Math.max(0,left-dt);clock.show(Math.ceil(left));
            if(before>0&&!left){charging=false;audio.sfx("buzzer");}
            reload=Math.max(0,reload-dt);
            if(charging)power=Math.min(1,power+dt/.45);
            for(const b of shots){
                const was=b.outcome;
                for(let t=0;t<dt && b.age<2;t+=1/240){
                    const step=Math.min(1/240,dt-t);advance(b,step,startTime+t+step,lane);
                }
                if(!was&&b.outcome){
                    if(b.outcome==="pass"){hits++;message="Complete!";audio.sfx("scorePop");}
                    else {message=b.outcome==="rim"?"Off the tire":"Incomplete";audio.sfx(b.outcome==="rim"?"ballBounce":"ballFloor",{vel:.4});}
                }
                b.entity.setLocalPosition(b.x,b.y,b.z);
                b.entity.setLocalEulerAngles(-Math.atan2(b.vy,Math.hypot(b.vx,b.vz))*180/Math.PI,Math.atan2(b.vx,b.vz)*180/Math.PI,b.age*840);
                if(b.y<.12||b.z<S.z-7.06||b.age>=2)b.entity.enabled=false;
            }
            shots=shots.filter(b=>b.entity.enabled);
            if(!left&&shots.every(b=>b.outcome)){
                state="results";audio.sfx(hits>=20?"winBig":hits>=17?"winSmall":"lose");
                if(hits>=17)audio.sfx("ticketPrint",{delay:.6});
            }
        },
        get state(){return state;},get charging(){return charging;},get power(){return power;},
        get powerLabel(){return reload>0?"Next football…":charging?"Release to pass":"Hold to throw a faster spiral";},
        get hud(){return "QB "+(lane+1)+"   |   "+hits+" complete   |   "+Math.ceil(left)+"s   "+message;},
        get stats(){return {score:hits,stats:{hits,thrown,lane},extra:{prize:reward(hits,lane)}};},
        get result(){return hits+" complete · "+reward(hits,lane);},
        destroy(){leave();clock.destroy();root.destroy();app.assets.remove(asset);asset.unload();cord.destroy();brass.destroy();}
    };
}
