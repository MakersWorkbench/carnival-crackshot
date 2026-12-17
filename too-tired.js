import { Asset, Vec3 } from "playcanvas";
import { batchStatic } from "./static-batch.js";
import modelUrl from "./models/too-tired.glb?url";
import { STADIUM as S, WALK_SHIFT, WALK_FAR, LANES, swing, advance, launch, reward } from "./football-pass.mjs";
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
    let shellModel;
    const loaded=fetchModel(modelUrl).then(url=>new Promise((resolve,reject)=>{
        asset.file={url,filename:"too-tired.glb"};
        asset.once("error",reject);
        asset.once("load",()=>{
            const model=asset.resource.instantiateRenderEntity();
            shell.addChild(model); shellModel=model;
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
            holdWalk(model);
            resolve();
        });
        app.assets.add(asset);app.assets.load(asset);
    }));
    // The GLB also carries the Stadium Walk's end fences, promenade lamps and the passage sign, authored around the old
    // booth origin. The back row moved WALK_SHIFT toward the walk on 2026-12-09, so the walk pieces are put back where
    // they stood. The lamps and end fences are rebuilt here from the model's own materials (build.py, "the promenade"): the
    // near lamp row follows the booths, the far row and the fences' far ends follow the far deck out WALK_FAR.
    function holdWalk(model) {
        // The two directional banners now live on the passage end posts.
        for(const name of ["Passage sign posts","Passage wayfinding sign","STADIUM WALK","BADYEAR STADIUM"])
            for(const e of model.find(e=>e.name===name))e.enabled=false;
        const mat=name=>{const e=model.findByName(name); if(!e)return null; e.enabled=false; return e.render?.meshInstances[0]?.material ?? e.findComponent("render")?.meshInstances[0]?.material;};
        const iron=mat("Promenade lamp standard"), patina=mat("Promenade brass footing"), glass=mat("Promenade lanterns");
        if(!iron||!patina||!glass) return;
        // The end fences span the widened walk: near deck edge 39.02+WALK_SHIFT to far 53.58+WALK_FAR.
        const oak=mat("End fence posts"), edge=mat("End fence rails");
        if (oak && edge) {
            const fences=group(root,"Stadium Walk end fences"), z0=39.02+WALK_SHIFT, z1=53.58+WALK_FAR;
            // The west fence opens for the Prize Counter (prize-counter.js, front posts at z 43.72 and 55.88): its rails
            // stop at the booth's corner posts and the posts in between go.
            const gap=[43.72,55.88];
            for (const x of [-45.38,38.37]) {
                const open=true; // Both ends open onto attractions.
                for (let i=0; i<9; i++) {
                    const z=z0+i*(z1-z0)/8;
                    if (open && z>gap[0]-.15 && z<gap[1]+.15) continue;
                    solid(fences,"End fence post","box",oak,[x,.62,z],[.13,1.25,.13]);
                }
                for (const [a,b] of open ? [[z0,gap[0]],[gap[1],z1]] : [[z0,z1]])
                    for (const y of [.42,.94]) solid(fences,"End fence rail","box",edge,[x,y,(a+b)/2],[.09,.13,b-a+.09]);
            }
        }
        const walk=group(root,"Promenade lamps");
        for (let x=-44; x<38; x+=8) for (const [z,row] of [[39.2+WALK_SHIFT,"front"],[54.1+WALK_FAR,"far"]]) {
            if (row==="front" && x<=-4) continue; // New shops light their own counters.
            if (row==="front" && x>=4) continue; // The shops light this stretch.
            if (row==="far" && (x<=-4 || x>=12)) continue; // Keep the new range and pond counters clear.
            // The original x=4 post crossed the sightline from Bingo Battle's first stool.
            const lamp=group(walk,"Promenade lamp "+row);
            lamp.setLocalPosition(row==="far" && x===4 ? 7.5 : x,0,z);
            solid(lamp,"Promenade lamp standard","box",iron,[0,2.15,0],[.1,4.3,.1]);
            solid(lamp,"Promenade brass footing","box",patina,[0,.18,0],[.25,.36,.25]);
            solid(lamp,"Promenade lantern","sphere",glass,[0,4.4,0],[.3,.3,.3]);
        }
    }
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
    // Once every model is in (Dapper Darts copies shell parts first): one draw per material, leaving the swinging tires,
    // the footballs and the flip clock.
    function still(){
        const moving=new Set([...rigs.map(r=>r.pivot),...pool,clockMount]);
        batchStatic(app,"Too Tired static",[...root.children],e=>moving.has(e));
    }
    return {id:"football",shellModel:()=>shellModel,still,title:"Too Tired",x:S.x,counterZ:S.counterZ,reach:4.88,loaded,eye,look,fov:39,pick,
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
                if(state==="playing" && i===lane && Math.cos(s.phase)*Math.cos(s.phase-dt*Math.sqrt(9.81/S.length))<=0)
                    audio.sfx("ropeCreak",{vel:.86,pitch:.82});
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
                    else {message=b.outcome==="rim"?"Off the tire":"Incomplete";audio.sfx(b.outcome==="rim"?"tireHit":"ballFloor",{vel:.4});}
                }
                b.entity.setLocalPosition(b.x,b.y,b.z);
                b.entity.setLocalEulerAngles(-Math.atan2(b.vy,Math.hypot(b.vx,b.vz))*180/Math.PI,Math.atan2(b.vx,b.vz)*180/Math.PI,b.age*840);
                if(b.y<.12||b.z<S.z-7.06||b.age>=2)b.entity.enabled=false;
            }
            shots=shots.filter(b=>b.entity.enabled);
            if(!left&&shots.every(b=>b.outcome)){
                state="results";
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
