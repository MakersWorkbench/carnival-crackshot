import {waterJet} from "./water-jet.js";
import {createWander,createRival,hitRadius,raceSpeed,separate} from "./derby-motion.mjs";
import { Asset, StandardMaterial, Vec3 } from "playcanvas";
import { shareTextures } from "./shared-textures.js";
import { batchStatic } from "./static-batch.js";
import modelUrl from "./models/lobster-derby.glb?url";

export const derbyX=-17;
export const playerLane=2;
const targetZ=-1.796;
const laneX=i=>(i-2.5)*1.46;
// LED-lit water: each lane's stream slowly cycles through the colour wheel. Set false for plain water.
const LED_WATER=true;
const plateRadius=.35, gravity=9.8, dropsPerLane=36;
function hsv(h,s,v){const f=n=>{const k=(n+h*6)%6;return v-v*s*Math.max(0,Math.min(k,4-k,1));};return [f(5),f(3),f(1)];}

// fetchModel(url) resolves to the URL to load the model from (booth.js downloads it
// behind the loading screen and hands back a blob URL).
export function mountDerby(app,world,group,solid,fetchModel=url=>Promise.resolve(url),audio) {
    const sfx=(name,o)=>audio?.sfx?.(name,o);
    const stepAt=[0,0,0,0,0,0],wet=[false];let finished=false;
    const booth=group(world,"Lobster Derby");booth.setPosition(derbyX,0,0);
    const asset=new Asset("Lobster Derby","container",{url:modelUrl,filename:"lobster-derby.glb"});
    function waterMaterial(){const m=new StandardMaterial();m.diffuse.fromString("#8bdaec");m.emissive.set(.09,.27,.32);m.gloss=.93;m.specular.set(.95,.98,1);m.cull=0;m.update();return m;}
    const lanes=Array.from({length:6},(_,i)=>{
        const water=waterMaterial();
        const stream=group(world,"Lane "+(i+1)+" water jet");
        const draw=waterJet(app.graphicsDevice,stream,water);
        const splash=solid(world,"Lane "+(i+1)+" splash","sphere",water,[0,0,0],[.05,.04,.016]);
        splash.render.castShadows=false;
        // Pooled droplets thrown off the plate where the stream strikes it.
        const drops=Array.from({length:dropsPerLane},(_,d)=>{
            const e=solid(world,"Lane "+(i+1)+" droplet "+d,"sphere",water,[0,0,0],[.01,.01,.01]);
            e.render.castShadows=false;e.enabled=false;
            return {e,p:new Vec3(),v:new Vec3(),life:0,size:.01};
        });
        stream.enabled=splash.enabled=false;
        return {water,stream,splash,draw,drops,next:0,owed:0,impact:new Vec3(),distance:0,phase:0};
    });
    function tint(time){
        if(!LED_WATER)return;
        lanes.forEach((lane,i)=>{
            const [r,g,b]=hsv((time*.07+i/6)%1,.75,1);
            lane.water.diffuse.set(.45+.5*r,.45+.5*g,.45+.5*b);
            lane.water.emissive.set(.42*r,.42*g,.42*b);
            lane.water.update();
        });
    }
    function spray(lane,at,count){
        for(let n=0;n<count;n++){
            const d=lane.drops[lane.next];lane.next=(lane.next+1)%lane.drops.length;
            const angle=Math.random()*Math.PI*2,speed=.7+Math.random()*1.6;
            d.p.copy(at);d.p.z+=.02;
            d.v.set(Math.cos(angle)*speed,Math.abs(Math.sin(angle))*speed*.8+.4,.35+Math.random()*1.1);
            d.life=.4+Math.random()*.3;d.size=.014+Math.random()*.014;
            d.e.enabled=true;
        }
    }
    function fall(dt){
        for(const lane of lanes)for(const d of lane.drops){
            if(!d.e.enabled)continue;
            d.life-=dt;
            if(d.life<=0||d.p.y<.95){d.e.enabled=false;continue;}
            d.v.y-=gravity*dt;d.p.add(d.v.clone().mulScalar(dt));
            d.e.setPosition(d.p);
            // Stretched along its motion a little, shrinking as it fades.
            const s=d.size*Math.min(1,d.life*3);d.e.setLocalScale(s,s*1.5,s);
        }
    }
    let prize;
    let markLoaded;
    const loaded=new Promise(resolve=>{markLoaded=resolve;});
    let ready=false,state="idle",elapsed=0,winner=-1,prizes=0,spraying=false,onTarget=false,sprayTime=0,hitTime=0;
    asset.once("load",()=>{
        shareTextures(asset.resource);
        const model=asset.resource.instantiateRenderEntity();booth.addChild(model);
        lanes.forEach((lane,i)=>{
            lane.racer=model.findByName("Lobster "+(i+1));
            lane.target=model.findByName("Target "+(i+1));
            lane.gun=model.findByName("Water cannon "+(i+1));
        });
        prize=model.findByName("Won lobster plush");prize.enabled=false;
        // The tank, board and counter never move: one draw per material. The racers, targets and cannons
        // move as whole pieces, so each merges its own parts under itself. The prize plush stays apart.
        const moving=new Set([prize,...lanes.flatMap(l=>[l.racer,l.target,l.gun])].filter(Boolean));
        batchStatic(app,"Lobster Derby static",[model],e=>moving.has(e));
        for(const e of moving)if(e!==prize)batchStatic(app,e.name+" static",[...e.children]);
        ready=true;markLoaded();
    });
    let destroyed=false;
    fetchModel(modelUrl).then(url=>{if(destroyed)return;asset.file={url,filename:"lobster-derby.glb"};app.assets.add(asset);app.assets.load(asset);},()=>{});
    function stop(){for(const lane of lanes){lane.stream.enabled=lane.splash.enabled=false;lane.owed=0;}}
    function reset(){
        if(prize)prize.enabled=false;
        stop();stepAt.fill(0);finished=false;elapsed=0;winner=-1;spraying=onTarget=false;sprayTime=hitTime=0;
        // Five rivals from steady to sharp, dealt to random lanes each race.
        const skills=[.2,.35,.5,.6,.72].sort(()=>Math.random()-.5);
        lanes.forEach((lane,i)=>{
            lane.impact.set(derbyX+laneX(i),1.48,targetZ);
            lane.distance=0;lane.phase=Math.random()*6.28;
            lane.wander=createWander();lane.hit=false;
            lane.rival=i===playerLane?null:createRival(skills[i<playerLane?i:i-1]);
            lane.racer?.setLocalPosition(-3.9,4.05-i*.42,-4.11);
            lane.target?.setLocalPosition(laneX(i),1.48,targetZ);
            lane.gun?.setLocalEulerAngles(0,0,0);
        });
    }
    return {
        loaded,get ready(){return ready;},get state(){return state;},
        get spraying(){return spraying;},get onTarget(){return onTarget;},get progress(){return lanes[playerLane].distance;},
        get hud(){return elapsed<3?"Lane 3 · Race starts in "+Math.ceil(3-elapsed):
            "Lane 3 · Hold LMB to spray · RMB to zoom · "+Math.floor(lanes[playerLane].distance*100)+"%";},
        get result(){return winner===playerLane?"Lane 3 wins! · Lobster plush won · "+prizes+" won this visit":
            "Lane "+(winner+1)+" wins the lobster plush · Your lobster reached "+Math.floor(lanes[playerLane].distance*100)+"%";},
        // Points: how far the player's lobster got (up to 1,000) plus 500 for winning. Accuracy is the share of spraying time the jet was on the bullseye.
        get stats(){
            const won=winner===playerLane,progress=Math.floor(lanes[playerLane].distance*100);
            return {score:progress*10+(won?500:0),tickets:0,stats:{won:Number(won),winPct:won?100:0,progress,accuracy:sprayTime>0?Math.round(100*hitTime/sprayTime):0,winSeconds:won?Math.round((elapsed-3)*10)/10:null},extra:{wonText:won?"Yes":"No"}};
        },
        start(){reset();state="playing";},leave(){reset();prizes=0;state="idle";},
        update(dt,eye,ray,held){
            spraying=onTarget=false;
            fall(dt);
            if(state!=="playing")return;
            tint(elapsed);
            const prior=elapsed;elapsed+=dt;
            for(const k of [0,1,2])if(prior<k&&elapsed>=k)sfx("raceBell",{});
            if(prior<3&&elapsed>=3)sfx("raceBell",{go:true});
            const step=Math.max(0,elapsed-Math.max(3,prior));
            if(!step)return;
            const time=elapsed-3;
            lanes.forEach(lane=>lane.wander.step(step,time,lane.hit));
            separate(lanes.map(lane=>lane.wander),1.46);
            const speeds=lanes.map((lane,i)=>{
                const cx=laneX(i)+lane.wander.x;
                const cy=1.48+lane.wander.y;
                lane.target.setLocalPosition(cx,cy,targetZ);
                const aim=new Vec3(derbyX+cx,cy,targetZ);
                if(i===playerLane){
                    const t=(targetZ-eye.z)/ray.z;aim.copy(eye).add(ray.clone().mulScalar(t));
                }else{
                    const [ax,ay]=lane.rival.aim(step,elapsed,cx,cy);
                    aim.set(derbyX+ax,ay,targetZ);
                }
                const desired=lane.impact;
                desired.lerp(desired,aim,-Math.expm1(-30*dt));
                aim.copy(desired);
                const delta=aim.clone().sub(lane.gun.getPosition());
                lane.gun.lookAt(aim);const on=i!==playerLane||held;
                const off=Math.hypot(aim.x-derbyX-cx,aim.y-cy);
                const hit=on && off<=hitRadius;
                // Through the hole the water passes clean; on the plate it bursts into droplets.
                lane.stream.enabled=on;lane.splash.enabled=on&&!hit;
                if(on && !hit){
                    lane.owed+=dt*(off<=plateRadius?60:20);
                    const count=Math.floor(lane.owed);lane.owed-=count;
                    spray(lane,aim,count);
                }
                if(on){
                    const muzzle=lane.gun.getPosition().clone().add(delta.clone().normalize().mulScalar(.53));
                    lane.draw(muzzle,aim,time);
                    lane.splash.setPosition(aim);
                    const size=.035+.017*Math.sin(elapsed*41+i);lane.splash.setLocalScale(size,size,.02);
                }
                lane.hit=hit;
                if(i===playerLane){if(on&&!hit&&!wet[0])sfx("splashHit",{vel:.7});wet[0]=on&&!hit;spraying=on;onTarget=hit;if(on){sprayTime+=step;if(hit)hitTime+=step;}}
                return hit ? raceSpeed : 0;
            });
            let duration=step;
            speeds.forEach((speed,i)=>{if(speed>0){const crossing=(1-lanes[i].distance)/speed;
                if(crossing<=duration){winner=i;duration=crossing;}}});
            lanes.forEach((lane,i)=>{lane.distance=Math.min(1,lane.distance+speeds[i]*duration);
                lane.racer.setLocalPosition(-3.9+7.4*lane.distance,4.05-i*.42,-4.11);
                if(lane.distance-stepAt[i]>=.03){stepAt[i]=lane.distance;sfx("lobsterClatter",{vel:i===playerLane?.9:.4,pitch:1+i*.04,force:true});}});
            if(winner>=0){state="results";if(!finished){finished=true;sfx("finishBell");sfx(winner===playerLane?"winSmall":"lose",{delay:.7});}if(winner===playerLane){prizes++;prize.setLocalPosition(laneX(playerLane),1.29,1.98);prize.enabled=true;}stop();}
        },
        destroy(){destroyed=true;stop();asset.off();app.assets.remove(asset);asset.unload();lanes.forEach(lane=>lane.water.destroy());}
    };
}



