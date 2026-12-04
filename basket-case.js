import { Asset } from "playcanvas";
import barnUrl from "./models/basket-case.glb?url";
import {basketPhysics,basketX} from "./basket-toss.mjs";
import {mountFlipClock} from "./balloon-clock.js";
import {basketPrize,BASKET_PRIZES} from "./stats.mjs";
export {basketX};
export function mountBasket(app,world,group,solid,finish,fetchModel){
    const root=group(world,"Basket Case");root.setLocalPosition(basketX,0,0);
    const asset=new Asset("Basket Case barn","container",{url:barnUrl,filename:"basket-case.glb"});
    const loaded=fetchModel(barnUrl).then(url=>new Promise((resolve,reject)=>{
        asset.file={url,filename:"basket-case.glb"};asset.once("error",reject);
        asset.once("load",()=>{
            const barn=asset.resource.instantiateRenderEntity();root.addChild(barn);
            // The three prize plushes wait under the counter until a round earns one.
            for(const key of ["chick","sheep","corn"]){const e=barn.findByName("Prize award "+key);if(e){awards[key]=e;e.enabled=false;}}
            resolve();
        });
        app.assets.add(asset);app.assets.load(asset);
    }));
    const brass=finish("Clock brass","#c89e5f"), leather=finish("Softball leather","#f5e7ae");
    const clockRoot=group(root,"Bushel countdown");clockRoot.setLocalPosition(0,-1.2,-.25);
    const clock=mountFlipClock(app,clockRoot,group,solid,finish,brass), physics=basketPhysics();
    const awards={};
    // A real pitcher needs a beat to pick up the next softball: no new wind-up until the reload has passed,
    // a release needs a short wind-up, and only two balls may be in the air at once (stops click-spam).
    const RELOAD=.85, MIN_WINDUP=.18, MAX_IN_FLIGHT=2;
    let state="idle",remaining=60,charging=false,power=0,windup=0,reload=0,kept=0,thrown=0,streak=0,run=0,rimOuts=0,awardAge=0;
    const prizeKey=()=>{const p=basketPrize(kept);return p?["corn","sheep","chick"][BASKET_PRIZES.indexOf(p)]:null;};
    function showAward(key){for(const [k,e] of Object.entries(awards))e.enabled=k===key;awardAge=0;}
    function clearBall(b){b.entity.destroy();physics.remove(b);}
    function leave(){for(const b of [...physics.balls])clearBall(b);state="idle";charging=false;power=0;windup=0;reload=0;clock.show(60);showAward(null);}
    const inFlight=()=>physics.balls.filter(b=>!b.outcome).length;
    return {loaded,leave,start(){leave();remaining=60;kept=thrown=streak=run=rimOuts=0;state="playing";},
        charge(){if(state==="playing"&&remaining>0&&!charging&&reload<=0&&inFlight()<MAX_IN_FLIGHT){charging=true;power=0;windup=0;}},
        cancelCharge(){charging=false;power=0;windup=0;},
        release(origin,aim){
            if(!charging||remaining<=0)return;
            if(windup<MIN_WINDUP){charging=false;power=0;windup=0;return;}   // a tap is not a throw
            const t=(origin.z+1.63)/(origin.z-aim.z);
            const x=origin.x+(aim.x-origin.x)*t-basketX, y=origin.y+(aim.y-origin.y)*t;
            const b=physics.lob(x,Math.max(.35,Math.min(3,y)),power);
            b.entity=solid(root,"Thrown softball","sphere",leather,[.095,.99,4.02],[.097,.097,.097]);
            thrown++;charging=false;power=0;windup=0;reload=RELOAD;
        },
        tick(dt){
            clock.tick(dt);
            // An earned prize pops up on the counter with a little bounce.
            for(const e of Object.values(awards))if(e.enabled){awardAge+=dt;const k=Math.min(1,awardAge/.45);const s=Math.max(.01,Math.sin(k*Math.PI*.62)/Math.sin(Math.PI*.62));e.setLocalScale(s,s,s);}
            if(state!=="playing")return;
            remaining=Math.max(0,remaining-dt);clock.show(Math.ceil(remaining));
            reload=Math.max(0,reload-dt);
            if(charging){power=Math.min(1,power+dt/.95);windup+=dt;}
            if(!remaining)charging=false;
            physics.step(Math.min(dt,.18));
            for(const b of [...physics.balls]){
                const p=b.body.position;b.entity.setLocalPosition(p.x,p.y,p.z);
                if(b.outcome==="kept"&&!b.counted){kept++;run++;streak=Math.max(streak,run);b.counted=true;b.scoredAt=b.age;}
                if(b.outcome==="miss"){run=0;if(b.entered)rimOuts++;clearBall(b);}
                else if(b.counted&&b.age-b.scoredAt>.8)clearBall(b);
            }
            if(!remaining&&physics.balls.every(b=>b.outcome)){state="results";showAward(prizeKey());}
        },
        get charging(){return charging;},get power(){return power;},get state(){return state;},
        get stats(){return {score:kept*100,stats:{kept,thrown,streak,rimOuts,accuracy:thrown?Math.round(100*kept/thrown):0},extra:{prize:basketPrize(kept)?.prize||"None this time"}};},
        get hud(){return kept+" kept   |   "+Math.ceil(remaining)+"s   |   "+(reload>0||inFlight()>=MAX_IN_FLIGHT?"Picking up the next softball...":"Hold and release to lob");},
        get result(){const p=basketPrize(kept);return kept+(kept===1?" softball":" softballs")+" stayed in"+(p?" · You win the "+p.prize.replace(/^Grand prize /,"grand prize ").toLowerCase():"");},
        destroy(){leave();clock.destroy();root.destroy();app.assets.remove(asset);asset.unload();leather.destroy();brass.destroy();}
    };
}

