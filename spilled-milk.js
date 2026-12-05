import {chargeSeconds, redFrom} from "./balloon-wall.mjs";
import { World, Body, Box, Cylinder, Sphere, Vec3 } from "cannon-es";
import { mountFlipClock } from "./balloon-clock.js";

export const milkX = 24;
export const roundSeconds = 60, rerackAfter = 5, rerackDelay = .9;
export const bottleScore = 100, stackBonus = 150, perfectBonus = 250;
const bestKey = "carnival-crackshot.best.milk.v2";
function loadBest(){
    try{const n=Number(globalThis.localStorage?.getItem(bestKey));return Number.isSafeInteger(n)&&n>0?n:0;}catch{return 0;}
}
function saveBest(n){try{globalThis.localStorage?.setItem(bestKey,String(n));}catch{/* storage may be disabled */}}
/**
 * Pure scoring for one timed round: 100 per bottle knocked off the stand, +150 for each full stack
 * cleared, and +250 more when a stack went down to a single baseball.
 */
export function milkScore({cleared=0, stacks=0, perfect=0}={}){
    return cleared*bottleScore + stacks*stackBonus + perfect*perfectBonus;
}
const bottleMass = 1.9;
const shelfY = 1.72;
const targetZ = -2.6;

export function mountMilk(worldRoot, group, solid, finish, audio, app) {
    const root = group(worldRoot, "Spilled Milk knockdown");
    root.setLocalPosition(milkX, 0, targetZ);
    const wood = finish("Dairy stained oak", "#81442a");
    const brass = finish("Dairy brass trim", "#cb9a51");
    const ivory = finish("Cream enamel", "#fff0cf", .65);
    const cherry = finish("Dairy red", "#b63435");
    const physics = new World({gravity:new Vec3(0,-9.81,0), allowSleep:true});
    physics.solver.iterations = 20;
    physics.defaultContactMaterial.friction = .3;
    const boards=[];
    function platform(name, material, center, size) {
        solid(root,name,"box",material,center,size);
        const body=new Body({shape:new Box(new Vec3(...size.map(n=>n/2))),position:new Vec3(...center)});
        physics.addBody(body);boards.push(body);
    }
    platform("Brass-edged knockdown board",brass,[0,shelfY-.06,0],[1.42,.12,.68]);
    platform("Oak pedestal",wood,[0,.8,0],[.57,1.6,.43]);
    const floorBody=new Body({shape:new Box(new Vec3(12,.1,18)),position:new Vec3(0,.06,0)});
    physics.addBody(floorBody);
    const bottles = [-.2,.2,0].map((x,i)=>{
        const entity = group(root,"Milk churn "+(i+1));
        const centerHeight=.20;
        const body = new Body({mass:bottleMass, sleepSpeedLimit:.12, sleepTimeLimit:.3});
        function section(name,r,h,y,material) {
            solid(entity,name,"cylinder",material,[0,y-centerHeight,0],[2*r,h,2*r]);
            body.addShape(new Cylinder(r,r,h,16),new Vec3(0,y-centerHeight,0));
        }
        section("Bottle body",.20,.38,.19,ivory);
        section("Rounded shoulder",.16,.085,.4225,ivory);
        solid(entity,"Sloped enamel shoulder","sphere",ivory,[0,.37-centerHeight,0],[.40,.23,.40]);
        section("Neck",.095,.12,.525,ivory);
        section("Rolled red lip",.112,.04,.605,cherry);
        solid(entity,"Dairy stripe","cylinder",cherry,[0,.27-centerHeight,0],[.402,.045,.402]);
        physics.addBody(body);
        return {entity,body,x,y:shelfY+centerHeight+(i===2?.625:0)};
    });
    const ball = new Body({mass:.22,shape:new Sphere(.105)});
    // Sounds: the physics reports each contact with its impact speed; short per-kind gaps keep a pile-up from turning to noise.
    const sfx=(name,o)=>audio?.sfx?.(name,o);
    const gaps={};
    const gap=(kind,ms)=>{const n=performance.now();if(n-(gaps[kind]||0)<ms)return false;gaps[kind]=n;return true;};
    const impact=e=>Math.abs(e.contact.getImpactVelocityAlongNormal());
    ball.addEventListener("collide",e=>{
        const v=impact(e);if(v<.4)return;
        const other=e.body;
        if(bottles.some(b=>b.body===other)){if(gap("ballBottle",50))sfx("ballBottle",{vel:v/9});}
        else if(other===floorBody){if(gap("ballFloor",70))sfx("ballBounce",{vel:v/9});}
        else if(boards.includes(other)){if(gap("ballWood",70))sfx("ballWood",{vel:v/9});}
    });
    for(const {body} of bottles)body.addEventListener("collide",e=>{
        const other=e.body;if(other===ball)return;
        const v=impact(e);if(v<.3)return;
        if(other===floorBody){if(gap("bottleFloor",60))sfx("bottleFloor",{vel:v/5});}
        else if(boards.includes(other)){if(gap("bottleBoard",60))sfx("bottleBoard",{vel:v/5});}
        else if(gap("bottleBottle",45))sfx("bottleBottle",{vel:v/5});
    });
    // Rolling and rocking are heard while something is turning along a surface, a short rumble at a time.
    function rollSounds(){
        const n=performance.now();
        if(inFlight&&ball.position.y<.26&&ball.velocity.length()>.5&&n-(gaps.ballRoll||0)>300){gaps.ballRoll=n;sfx("roll",{dur:.32,vel:Math.min(1,ball.velocity.length()/4)});}
        for(const {body} of bottles){
            const w=body.angularVelocity.length(),low=body.position.y<shelfY+.14;
            if(w>1.4&&low&&n-(gaps.bottleRoll||0)>260){gaps.bottleRoll=n;sfx("bottleRoll",{dur:.3,vel:Math.min(1,w/6)});}
        }
    }
    let lastSecond=-1,buzzed=false;
    // Split-flap round clock on the back wall, the same one Sky Pop uses. Skipped without an engine app.
    const clockMount = group(root,"Round clock mount");
    // Hung from the canopy above the counter so the stack never hides it: centre x 24, 3.5 m up, 0.5 m behind the bar line.
    const clockScale=1.1, clockY=3.5, clockZ=-0.5, ceilingY=5.3;
    clockMount.setLocalScale(clockScale,clockScale,clockScale);
    clockMount.setLocalPosition(0,clockY-clockScale*4.6,(clockZ-targetZ)-clockScale*-7.0);
    const top=clockY+.3*clockScale;
    for(const x of [-.55,.55]) solid(root,"Clock hanger","cylinder",brass,[x*clockScale,(top+ceilingY)/2,clockZ-targetZ],[.035,ceilingY-top,.035]);
    let clock = null;
    if(app && typeof document!=="undefined") clock = mountFlipClock(app,clockMount,group,solid,finish,brass);
    const baseball = group(root,"Baseball");
    solid(baseball,"Leather","sphere",ivory,[0,0,0],[.21,.21,.21]);
    for(const side of [-1,1]) for(let i=0;i<14;i++){
        const a=i*Math.PI/7;
        const stitch=solid(baseball,"Red stitching","box",cherry,[side*.053,.089*Math.sin(a),.089*Math.cos(a)],[.021,.009,.009]);
        stitch.setLocalEulerAngles(-a*180/Math.PI,0,25*side);
    }
    let power=0,charging=false,manual=false,feedback="";
    let state, elapsed, inFlight, result, summary=null, best=loadBest();
    let timeLeft=roundSeconds, cleared=0, stacks=0, perfect=0, thrown=0, stackThrows=0, onStand=3, resetIn=0, notice="", noticeLeft=0, rackedUp=false;
    function sync(entity,body) {
        entity.setLocalPosition(body.position.x,body.position.y,body.position.z);
        const q=body.quaternion;
        entity.setLocalRotation(q.x,q.y,q.z,q.w);
    }
    function rack() {
        for(const {entity,body,x,y} of bottles){
            body.position.set(x,y,0); body.quaternion.set(0,0,0,1);
            body.velocity.setZero(); body.angularVelocity.setZero(); body.aabbNeedsUpdate=true;
            body.type=Body.DYNAMIC;body.mass=bottleMass;body.updateMassProperties();body.wakeUp(); sync(entity,body);
        }
        stackThrows=0;onStand=bottles.length;resetIn=0;
    }
    function reset(next) {
        lastSecond=-1;buzzed=false;
        if(ball.world) physics.removeBody(ball);
        baseball.enabled=false;
        rack();
        state=next; inFlight=false; result="";summary=null;charging=false;power=0;feedback="";
        timeLeft=roundSeconds;cleared=stacks=perfect=thrown=0;notice="";noticeLeft=0;rackedUp=false;
        clock?.show(roundSeconds);
    }
    const remaining=()=>bottles.filter(({body})=>body.position.y>shelfY-.65).length;
    reset("idle");
    return {
        get power(){return power;},get charging(){return charging;},
        charge(){if(state==="playing"&&!inFlight&&resetIn<=0&&timeLeft>0){charging=true;manual=false;power=0;sfx("windup");}},
        // Drag-to-throw: the pull-back distance (0..1) sets the power directly instead of the timed fill.
        setPull(p){if(charging){manual=true;power=Math.max(0,Math.min(1,p));}},
        cancelCharge(){charging=false;power=0;},
        get state(){return state;},get result(){return result;},get summary(){return summary;},get best(){return best;},
        get seconds(){return timeLeft;},get cleared(){return cleared;},get stacks(){return stacks;},get score(){return milkScore({cleared,stacks,perfect});},
        get hud(){
            const t=Math.ceil(timeLeft),clockText=Math.floor(t/60)+":"+String(t%60).padStart(2,"0");
            return clockText+"   |   "+milkScore({cleared,stacks,perfect})+" pts   |   "+cleared+(cleared===1?" bottle":" bottles")+"   |   "+(noticeLeft>0?notice:inFlight?feedback:"Hold LMB · drag back · release to pitch");
        },
        start(){reset("playing");sfx("roundStart");sfx("bottleRack",{delay:.15});},leave(){reset("idle");},
        release(origin,point,zoom=0){
            if(!charging||state!=="playing"||inFlight)return;
            const strength=power; charging=false;power=0;sfx("throw",{vel:strength});
            const direction=point.clone().sub(origin).normalize();
            const speed=5+strength*35;
            const over=strength>redFrom;
            feedback=over?"Overthrown!":strength>=.72?"Perfect release!":strength>=.5?"Solid pitch":"Soft toss";
            const spread=over?.055+(strength-redFrom)*.66:Math.max(0,.72-strength)*.025;
            const angle=Math.random()*Math.PI*2;
            const scatter=spread*Math.sqrt(Math.random())*(1-.20*zoom);
            direction.x+=scatter*Math.cos(angle);direction.y+=scatter*Math.sin(angle);direction.normalize();
            const time=(targetZ-origin.z)/(direction.z*speed);
            ball.position.set(origin.x-milkX,origin.y,origin.z-targetZ);
            ball.velocity.set(direction.x*speed,direction.y*speed+4.905*time*Math.min(1,strength/.64),direction.z*speed);
            ball.angularVelocity.set(18,3,0);ball.aabbNeedsUpdate=true;
            if(!ball.world)physics.addBody(ball);
            ball.wakeUp();sync(baseball,ball);baseball.enabled=true;thrown++;stackThrows++;elapsed=0;inFlight=true;
        },
        tick(dt){
            clock?.tick(dt);
            if(state!=="playing")return;
            const step=Math.min(dt,.1);
            if(timeLeft>0){timeLeft=Math.max(0,timeLeft-step);clock?.show(timeLeft);}
            if(noticeLeft>0)noticeLeft-=step;
            if(charging&&timeLeft>0){if(!manual)power=Math.min(1,power+step/chargeSeconds);}
            else if(timeLeft<=0){charging=false;power=0;}
            const second=Math.ceil(timeLeft);
            if(second!==lastSecond){lastSecond=second;if(second<=10&&second>0)sfx("tick");}
            if(timeLeft<=0&&!buzzed){buzzed=true;sfx("buzzer");}
            // 1/480 s steps: a 40 m/s baseball moves 8 cm per step, less than its radius, so it cannot tunnel through a bottle.
            physics.step(1/480,step,60);
            for(const {entity,body} of bottles)sync(entity,body);
            rollSounds();
            if(resetIn>0){
                resetIn-=step;
                if(resetIn<=0){rack();sfx("bottleRack");if(timeLeft>0){notice=rackedUp?"Fresh rack!":"New stack!";noticeLeft=1.6;}}
            }
            if(inFlight){
                sync(baseball,ball);elapsed+=step;
                const moving=bottles.some(({body})=>body.velocity.lengthSquared()+body.angularVelocity.lengthSquared()>.04);
                if(!(elapsed<.8 || (elapsed<3 && moving))){
                    inFlight=false;baseball.enabled=false;physics.removeBody(ball);
                    const left=remaining(),knocked=onStand-left;
                    onStand=left;
                    if(knocked>0){cleared+=knocked;sfx("scorePop",{vel:Math.min(1,.4+.2*knocked)});}
                    if(!left){
                        stacks++;
                        const single=stackThrows===1;
                        if(single)perfect++;
                        audio?.celebrate();sfx("moo",{delay:.5});
                        notice=single?"One-pitch sweep! +"+(bottleScore*3+stackBonus+perfectBonus):"Stack cleared! +"+(bottleScore*3+stackBonus);
                        noticeLeft=2;rackedUp=false;resetIn=rerackDelay;
                    } else if(stackThrows>=rerackAfter){rackedUp=true;resetIn=rerackDelay;notice="Racking fresh bottles…";noticeLeft=1.2;}
                }
            }
            // The buzzer ends the round once the last baseball has settled.
            if(timeLeft<=0&&!inFlight){
                const score=milkScore({cleared,stacks,perfect});
                const newBest=score>best;if(newBest){best=score;saveBest(best);}
                summary={cleared,stacks,perfect,thrown,score,best,newBest,left:onStand,total:bottles.length,seconds:roundSeconds};
                state="results";
                if(perfect>0||stacks>=2){sfx("winBig",{delay:.9});sfx("ticketPrint",{delay:1.6});}
                else if(cleared>=3){sfx("winSmall",{delay:.9});sfx("ticketPrint",{delay:1.5});}
                else sfx("lose",{delay:.9});
                result=cleared+(cleared===1?" bottle":" bottles")+" and "+stacks+(stacks===1?" stack":" stacks")+" in a minute";
            }
        }
    };
}
