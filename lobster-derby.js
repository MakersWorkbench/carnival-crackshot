import {waterJet} from "./water-jet.js";
import {createWander,createRival,hitRadius,raceSpeed,separate} from "./derby-motion.mjs";
import { Asset, StandardMaterial, Vec3 } from "playcanvas";
import modelUrl from "./models/lobster-derby.glb?url";

export const derbyX=-12;
export const playerLane=2;
const targetZ=-1.796;
const laneX=i=>(i-2.5)*1.46;

export function mountDerby(app,world,group,solid) {
    const booth=group(world,"Lobster Derby");booth.setPosition(derbyX,0,0);
    const asset=new Asset("Lobster Derby","container",{url:modelUrl,filename:"lobster-derby.glb"});
    const water=new StandardMaterial();water.diffuse.fromString("#8bdaec");water.emissive.set(.09,.27,.32);water.gloss=.93;water.specular.set(.95,.98,1);water.cull=0;water.update();
    const lanes=Array.from({length:6},(_,i)=>{
        const stream=group(world,"Lane "+(i+1)+" water jet");
        const draw=waterJet(app.graphicsDevice,stream,water);
        const splash=solid(world,"Lane "+(i+1)+" splash","sphere",water,[0,0,0],[.05,.04,.016]);
        stream.enabled=splash.enabled=false;
        return {stream,splash,draw,impact:new Vec3(),distance:0,phase:0};
    });
    let prize;
    let ready=false,state="idle",elapsed=0,winner=-1,prizes=0,spraying=false,onTarget=false;
    asset.once("load",()=>{
        const model=asset.resource.instantiateRenderEntity();booth.addChild(model);
        lanes.forEach((lane,i)=>{
            lane.racer=model.findByName("Lobster "+(i+1));
            lane.target=model.findByName("Target "+(i+1));
            lane.gun=model.findByName("Water cannon "+(i+1));
        });
        prize=model.findByName("Won lobster plush");prize.enabled=false;
        ready=true;
    });
    app.assets.add(asset);app.assets.load(asset);
    function stop(){for(const lane of lanes)lane.stream.enabled=lane.splash.enabled=false;}
    function reset(){
        if(prize)prize.enabled=false;
        stop();elapsed=0;winner=-1;spraying=onTarget=false;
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
        get ready(){return ready;},get state(){return state;},
        get spraying(){return spraying;},get onTarget(){return onTarget;},get progress(){return lanes[playerLane].distance;},
        get hud(){return elapsed<3?"Lane 3 · Race starts in "+Math.ceil(3-elapsed):
            "Lane 3 · Hold LMB to spray · RMB to zoom · "+Math.floor(lanes[playerLane].distance*100)+"%";},
        get result(){return winner===playerLane?"Lane 3 wins! · Lobster plush won · "+prizes+" won this visit":
            "Lane "+(winner+1)+" wins the lobster plush · Your lobster reached "+Math.floor(lanes[playerLane].distance*100)+"%";},
        start(){reset();state="playing";},leave(){reset();prizes=0;state="idle";},
        update(dt,eye,ray,held){
            spraying=onTarget=false;
            if(state!=="playing")return;
            const prior=elapsed;elapsed+=dt;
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
                lane.stream.enabled=lane.splash.enabled=on;
                if(on){
                    const muzzle=lane.gun.getPosition().clone().add(delta.clone().normalize().mulScalar(.53));
                    lane.draw(muzzle,aim,time);
                    lane.splash.setPosition(aim);
                    const size=.035+.017*Math.sin(elapsed*41+i);lane.splash.setLocalScale(size,size,.02);
                }
                const hit=on && Math.hypot(aim.x-derbyX-cx,aim.y-cy)<=hitRadius;
                lane.hit=hit;
                if(i===playerLane){spraying=on;onTarget=hit;}
                return hit ? raceSpeed : 0;
            });
            let duration=step;
            speeds.forEach((speed,i)=>{if(speed>0){const crossing=(1-lanes[i].distance)/speed;
                if(crossing<=duration){winner=i;duration=crossing;}}});
            lanes.forEach((lane,i)=>{lane.distance=Math.min(1,lane.distance+speeds[i]*duration);
                lane.racer.setLocalPosition(-3.9+7.4*lane.distance,4.05-i*.42,-4.11);});
            if(winner>=0){state="results";if(winner===playerLane){prizes++;prize.setLocalPosition(laneX(playerLane),1.29,1.98);prize.enabled=true;}stop();}
        },
        destroy(){stop();asset.off();app.assets.remove(asset);asset.unload();water.destroy();}
    };
}



