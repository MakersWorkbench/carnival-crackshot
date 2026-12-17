import { Asset, BLEND_NONE, Mat4, Ray, Tri, Vec3 } from "playcanvas";
import modelUrl from "./models/critter.glb?url";
import layout from "./critter-layout.json" with { type: "json" };
import { ticketsFor, critterScore, CRITTER_BULL_BONUS } from "./stats.mjs";
import { upTime } from "./critter-timing.mjs";
import { mountFlipClock } from "./balloon-clock.js";
import { batchStatic } from "./static-batch.js";

// North row, west end (swapped with Basket Case 2026-12-07): the deep booth runs back to z -18.9, clear of the next row south.
export const critterX = -41.3;   // 0.3 m west of the old Basket Case spot so the east wall clears the Sky Pop prize stand (x -31)
const modes = ["Semi", "Burst", "Automatic"];
const duration = 60;
const clamp = n => Math.max(0, Math.min(1, n));
// gltfpack's vertex quantization moves each mesh onto an unnamed child ("node_NN") carrying the dequantize transform,
// so a part's name is that of its nearest named ancestor.
const partName = e => { while (e && /^node_\d+$/.test(e.name) && e.parent) e = e.parent; return e ? e.name : ""; };

// Cache the enamel and scenery triangles. Each shot uses the live mesh transforms,
// including the tilt of a falling target and the opaque rock in front of it.
// Scoring faces are the bullseye rings ("Bullseye ring NN") and the red centre ("Bullseye NN").
function surface(mi, target, scores=false, centre=false) {
    const positions = [], indices = [];
    mi.mesh.getPositions(positions);
    mi.mesh.getIndices(indices);
    const vertices = [];
    for (let i=0; i<positions.length; i+=3) vertices.push(new Vec3(...positions.slice(i,i+3)));
    const triangles = [];
    for (let i=0; i<indices.length; i+=3) triangles.push(new Tri(vertices[indices[i]], vertices[indices[i+1]], vertices[indices[i+2]]));
    return {mi, target, scores, centre, triangles};
}

export function mountCritters(app, world, group, fetchModel, audio, solid, finish) {
    const root = group(world, "Critter Crack Shot");
    root.setLocalPosition(critterX,0,0);
    const asset = new Asset("Woodland Hideaway", "container");
    let state = "idle", mode = 0, deadline = 0, next = 0, shots = 0, tally = [0,0,0,0], bulls = 0, lastHit = "", feedbackUntil = 0;
    const targets = [], surfaces = [], award = [];
    // The round clock: a split-flap M:SS on the painted back wall, under the WOODLAND HIDEAWAY letters and
    // above the back row of firs (build.py: the backdrop face is at z -18.67, the letters at y 3.1-3.7). It is
    // 1.8x the balloon clock (2.9 m wide) so it reads from the counter, 21 m away.
    const clockBrass = finish("Woodland clock brass", "#c89e5f", .6);
    const clock = mountFlipClock(app, root, group, solid, finish, clockBrass, {at:[0,2.45,-18.52], scale:1.8, housing:"#2c4630", name:"Woodland round clock"});
    let lastTick = 0, lastSecond = -1;
    const loaded = fetchModel(modelUrl).then(url => new Promise((resolve,reject) => {
        asset.file = {url,filename:"critter.glb"};
        asset.once("error",reject);
        asset.once("load",() => {
            try {
                const model = asset.resource.instantiateRenderEntity();
                root.addChild(model);
                layout.forEach(([species,x,y,z,kind,value],i) => {
                    const node = model.findByName("Lift "+String(i).padStart(2,"0"));
                    // A layout ahead of the built model (stations added, glb not rebuilt yet) must not stop the game loading.
                    if (!node) { console.warn("critter.glb has no Lift "+i+" ("+species+"); rebuild the model"); return; }
                    const target = {species,kind,value,node,rest:node.getLocalPosition().clone(),up:false,hit:false,last:-100,dir:x<0?1:-1};
                    targets.push(target);
                    for (const r of node.findComponents("render")) {
                        const name = partName(r.entity), scores = name.startsWith("Bullseye "), centre = /^Bullseye \d/.test(name);
                        for (const mi of r.meshInstances) surfaces.push(surface(mi,target,scores,centre));
                    }
                });
                for (const r of model.findComponents("render")) {
                    const name = partName(r.entity);
                    if (name.startsWith("Winner plush")) award.push(r.entity);
                    // Clear BB jars: blended glass must not hide the BBs and counter behind it.
                    // Only blended materials: the opaque "Glass eyes" need their depth or the heads paint over them.
                    for (const mi of r.meshInstances) if (/glass/i.test(mi.material.name) && mi.material.blendType !== BLEND_NONE) { mi.material.depthWrite = false; mi.material.update(); }
                    if (/^(Cover |Growth rings|Rock moss|Burrow lips|Pine trunks|Fir boughs|Bar top carcass|Bartop unique|Bar moulded walnut edge|Front boards|Trail footbridge|Bridge railing|Bridge uprights|Painted creek)/.test(name))
                        for (const mi of r.meshInstances) surfaces.push(surface(mi,null));
                }
                // The woodland set never moves; the pop-up critters and the winner plush do.
                batchStatic(app, "Critter static", [model], e => targets.some(t => t.node === e) || award.includes(e));
                attract();
                resolve();
            } catch (err) { reject(err); }
        });
        app.assets.add(asset);
        app.assets.load(asset);
    }));
    function attract() {
        for (const part of award) part.enabled=state==="results" && ticketsFor("critter",score())===10;
        targets.forEach((t,i) => {
            t.up=false; t.hit=false; t.last=-100;
            t.node.setLocalPosition(t.rest); t.node.setLocalEulerAngles(0,0,0);
            t.node.enabled=[0,4,7,11].includes(i);
        });
    }
    function pose(t, amount) {
        const p=t.rest, side=t.kind==="rock" || t.kind==="stump";
        t.node.setLocalPosition(p.x-(side ? .44 : 0)*(1-amount),p.y+(t.kind==="bird"?2:-1.48)*(1-amount),p.z);
    }
    // A fish makes one arc out of the creek over its whole up-time, nose up on the way out and down on the way back,
    // drifting toward the middle of the creek. A hit fish freezes where it was and drops back with a flip.
    function leap(t, now) {
        const p=clamp(((t.hit ? t.until : now)-t.born)/t.span), arc=Math.sin(Math.PI*p), drop=t.hit ? clamp((now-t.until)/.28) : 0;
        t.node.setLocalPosition(t.rest.x+t.dir*.5*(p-.5),t.rest.y-.9+1.65*arc-1.5*drop,t.rest.z);
        t.node.setLocalEulerAngles(-78*drop,0,t.dir*40*(1-2*p));
        return clamp((arc-.3)/.4);
    }
    function spawn(time) {
        if (targets.filter(t=>t.up).length>=3) return;
        const candidates=targets.filter(t=>!t.up && time-t.last>3.4);
        if (!candidates.length) return;
        const t=candidates[Math.floor(Math.random()*candidates.length)];
        t.up=true; t.hit=false; t.amount=0; t.born=time; t.last=time;
        t.until=time+.27+upTime(t.value); t.span=t.until+.28-time;
        t.node.setLocalEulerAngles(0,0,0);
        audio.sfx(t.kind==="fish"?"pondLapping":"popSpring",{vel:.55});
        if (t.kind==="fish") leap(t,time); else pose(t,0);
        t.node.enabled=true;
    }
    function start() {
        audio.sfx("roundStart");
        state="playing"; attract(); targets.forEach(t=>t.node.enabled=false);
        shots=0; tally=[0,0,0,0]; bulls=0; mode=0; lastHit=""; state="playing";
        const time=performance.now()/1000;
        deadline=time+duration; next=time+.85; spawn(time);
        clock.show(duration); lastSecond=-1;
    }
    function tick() {
        const now=performance.now()/1000;
        clock.tick(Math.min(.1, now-(lastTick||now))); lastTick=now;
        if (state!=="playing") return;
        const second=Math.max(0,Math.ceil(deadline-now));
        clock.show(second);
        if (second!==lastSecond) { if (lastSecond>=0) audio.sfx("flip",{big:second%10===0||second===0}); lastSecond=second; }
        if (now>=deadline) {state="results"; attract(); return;}
        if (now>=next) { spawn(now); next=now+.85+Math.random()*.37; }
        for (const t of targets) {
            if (!t.up) continue;
            const retract=clamp((now-t.until)/.28);
            if (retract>=1) {t.up=false; t.node.enabled=false;continue;}
            if (t.kind==="fish") {t.amount=leap(t,now); continue;}
            t.amount=clamp((now-t.born)/.27)*(1-retract);
            pose(t,t.amount);
            if (t.hit) t.node.setLocalEulerAngles(-78*retract,0,0);
        }
    }
    const inverse=new Mat4(), local=new Ray(), point=new Vec3(), worldPoint=new Vec3();
    function fire(origin, direction) {
        const now=performance.now()/1000;
        if (state!=="playing" || now>=deadline) return null;
        shots++;
        const ray=new Ray(origin,direction);
        let nearest=Infinity, winner=null, bull=false;
        const impact=new Vec3();
        for (const {mi,target,scores,centre,triangles} of surfaces) {
            if (target && (!target.up || !target.node.enabled)) continue;
            if (!mi.aabb.intersectsRay(ray)) continue;
            const matrix=mi.node.getWorldTransform();
            inverse.invert(matrix);
            inverse.transformPoint(origin,local.origin);
            inverse.transformVector(direction,local.direction).normalize();
            for (const tri of triangles) {
                if (!tri.intersectsRay(local,point)) continue;
                matrix.transformPoint(point,worldPoint);
                const distance=worldPoint.distance(origin);
                if (distance<nearest) {nearest=distance; winner=scores ? target : null; bull=centre; impact.copy(worldPoint);}
            }
        }
        if (!winner || winner.hit || winner.amount<.2) return null;
        winner.hit=true; winner.until=now;
        tally[winner.value/50-1]++;
        if (bull) bulls++;
        lastHit=bull ? "Bullseye! "+winner.species+" +"+(winner.value+CRITTER_BULL_BONUS) : winner.species+" +"+winner.value;
        feedbackUntil=now+.9;
        // An outer ring rings the tin plate; the true centre adds a sharp, bright ding.
        if (bull) audio.sfx("critterBull",{vel:.9});
        else audio.sfx("tinDuck",{row:winner.value/50-1,vel:.85});
        return impact;
    }
    const score=()=>critterScore(tally[0],tally[1],tally[2],bulls,tally[3]);
    const hits=()=>tally.reduce((a,b)=>a+b,0);
    return {loaded, start, tick, fire, targets, setMode(i){mode=i;}, get mode(){return mode;},
        get state(){return state;}, leave(){state="idle"; attract(); clock.show(duration);},
        get hud(){const now=performance.now()/1000;return [Math.max(0,Math.ceil(deadline-now))+"s",score()+" pts",modes[mode],now<feedbackUntil?lastHit:"Woodland Hideaway"].join("   |   ");},
        get summary(){return {game:"critter",score:score(),tickets:ticketsFor("critter",score()),stats:{hits:hits(),shots,easy:tally[0],standard:tally[1],quick:tally[2],small:tally[3],bulls,accuracy:shots?Math.round(100*hits()/shots):0}};},
        destroy(){clock.destroy(); clockBrass.destroy(); root.destroy();app.assets.remove(asset);asset.unload();}
    };
}

