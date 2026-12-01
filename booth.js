import { gallerySound } from "./gallery-sound.js";
import {
    Asset, CameraFrame, Color, CULLFACE_NONE, Entity, EnvLighting, Mat4, SHADOWUPDATE_THISFRAME, SSAOTYPE_COMBINE, StandardMaterial, TEXTUREPROJECTION_EQUIRECT,
    Texture, TONEMAP_ACES2, Vec3, meshoptInitialize
} from "playcanvas";

// The midway GLB uses EXT_meshopt_compression; the decoder is bundled (no extra file to host).
meshoptInitialize({ decoder: MeshoptDecoder });
import midwayUrl from "./models/midway.glb?url";
import { MeshoptDecoder } from "meshoptimizer";
import layout from "./rail-layout.json" with { type: "json" };
import controls from "./booth.html?raw";

function group(parent, name) {
    const entity = new Entity(name);
    parent.addChild(entity);
    return entity;
}

function finish(name, hex, gloss = 0.35) {
    const material = new StandardMaterial();
    material.name = name;
    material.diffuse.fromString(hex);
    material.gloss = gloss;
    material.update();
    return material;
}

function solid(parent, name, type, material, position, dimensions) {
    const part = group(parent, name);
    part.addComponent("render", { type, material });
    part.setLocalPosition(...position);
    part.setLocalScale(...dimensions);
    return part;
}

function twilight(app, world) {
    const sheet = document.createElement("canvas");
    sheet.width = 2048;
    sheet.height = 1024;
    const ctx = sheet.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 740);
    for (const [stop, color] of [[0,"#111831"],[.43,"#302e55"],[.61,"#75506a"],[.69,"#d48a70"],[.78,"#705567"],[1,"#313342"]]) grad.addColorStop(stop,color);
    ctx.fillStyle = grad;
    ctx.fillRect(0,0,2048,1024);
    let seed = 19;
    const random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i=0;i<1000;i++) {
        const x=random()*2048, y=random()*470;
        ctx.globalAlpha=(1-y/500)*(.3+random()*.7);
        ctx.fillStyle="#ffe2be";
        ctx.fillRect(x,y,1.5,1.5);
    }
    ctx.globalAlpha=1;
    for(let layer=0;layer<3;layer++) {
        ctx.beginPath(); ctx.moveTo(0,1024);
        for(let x=0;x<=2048;x+=4) {
            const a=x/2048*Math.PI*2;
            ctx.lineTo(x,498+layer*8+Math.sin(a*9+layer)*6+Math.cos(a*19)*2-random()*4);
        }
        ctx.lineTo(2048,1024); ctx.fillStyle=["#6c5363","#524356","#3d3849"][layer]; ctx.fill();
    }
    const texture = new Texture(app.graphicsDevice,{name:"Painted dusk sky",mipmaps:true,srgb:true,projection:TEXTUREPROJECTION_EQUIRECT});
    texture.setSource(sheet);
    const previousAtlas = app.scene.envAtlas;
    const reflectionSource = EnvLighting.generateLightingSource(texture, { size: 64 });
    const reflectionAtlas = EnvLighting.generateAtlas(reflectionSource, { size: 256, numReflectionSamples: 64, numAmbientSamples: 64 });
    app.scene.envAtlas = reflectionAtlas;
    reflectionSource.destroy();
    const material = finish("Dusk","#ffffff");
    material.useLighting=false;
    material.diffuse.set(0,0,0);
    material.emissive.set(.48,.48,.55);
    material.emissiveMap=texture;
    material.cull=CULLFACE_NONE;
    material.update();
    const dome=solid(world,"Twilight sky","sphere",material,[0,0,0],[170,170,170]);
    dome.render.castShadows=false;
    return () => { app.scene.envAtlas = previousAtlas; reflectionAtlas.destroy(); material.destroy(); texture.destroy(); };
}

function makeDuck(parent, row, slot, palette) {
    const pivot = group(parent, "Rail " + (row+1) + " · duck " + (slot+1));
    const scale = layout.rows[row].scale;
    pivot.setLocalScale(scale,scale,scale);
    const hits = [];
    const ellipsoid = (name,mat,pos,size) => {
        const part=solid(pivot,name,"sphere",mat,pos,size);
        hits.push(part);
        return part;
    };
    const body = slot ? palette.ivory : palette.amber;
    ellipsoid("Pressed tin body",body,[0,.18,0],[.73,.38,.20]);
    ellipsoid("Head",body,[.26,.42,.01],[.32,.32,.21]);
    ellipsoid("Bill",palette.red,[.44,.40,.025],[.26,.09,.14]);
    ellipsoid("Tail",body,[-.29,.25,0],[.25,.16,.16]).setLocalEulerAngles(0,0,-30);
    ellipsoid("Eye",palette.ink,[.30,.46,.10],[.043,.044,.026]);
    ellipsoid("Painted wing",palette.red,[-.045,.19,.10],[.32,.20,.03]);
    ellipsoid("Ivory wing marking",palette.ivory,[-.04,.19,.12],[.15,.10,.016]);
    solid(pivot,"Rail shoe","box",palette.brass,[0,-.08,0],[.12,.32,.1]);
    return {pivot,hits,row,slot,key:row+4*slot};
}

// Transform the sight ray into each ellipsoid's unit sphere space.
function pickDuck(ducks, origin, direction) {
    const wing = layout.curtain;
    const tWing = (wing.backZ - origin.z) / direction.z;
    const wingX = Math.abs(origin.x + direction.x*tWing);
    const wingY = origin.y + direction.y*tWing;
    if (tWing > 0 && wingX >= wing.innerX && wingX <= wing.outerX && wingY >= wing.bottom && wingY <= wing.top) return null;
    const inverse=new Mat4();
    let nearest=Infinity, picked=null;
    for(const duck of ducks) {
        if(!duck.available) continue;
        for(const surface of duck.hits) {
            inverse.copy(surface.getWorldTransform()).invert();
            const o=inverse.transformPoint(origin), d=inverse.transformVector(direction);
            const a=d.dot(d), b=o.dot(d), c=o.dot(o)-.25, det=b*b-a*c;
            if(det<0) continue;
            const t=(-b-Math.sqrt(det))/a;
            if(t>0 && t<nearest) {nearest=t; picked=duck;}
        }
    }
    pickDuck.distance=nearest;
    return picked;
}

export function mountBooth(app,controller) {
    const world=group(controller.entity,"Carnival midway");
    const palette=Object.fromEntries(Object.entries({
        amber:"#efb548",ivory:"#ffe6aa",red:"#b2402b",brass:"#d4a45a",wood:"#8c5d3f",
        ink:"#291c22",coat:"#3a5f60",glove:"#ead6ad"
    }).map(([key,value])=>[key,finish(key,value)]));
    const camera=group(world,"Player camera");
    camera.addComponent("camera",{priority:20,fov:50,nearClip:.025,farClip:105,clearColor:new Color(.25,.17,.24)});
    const optics = new CameraFrame(app, camera.camera);
    optics.rendering.toneMapping = TONEMAP_ACES2;
    optics.rendering.samples = 1;
    optics.bloom.intensity = .065;
    optics.bloom.threshold = .86;
    optics.bloom.blurLevel = 6;
    optics.rendering.renderTargetScale = 1;
    optics.rendering.sharpness = .3;
    optics.ssao.type = SSAOTYPE_COMBINE;
    optics.ssao.intensity = .4;
    optics.ssao.radius = 2.5;
    optics.ssao.power = 2;
    optics.ssao.samples = 14;
    optics.taa.enabled = true;
    optics.grading.enabled = true;
    optics.grading.contrast = 1;
    optics.grading.saturation = 1.06;
    optics.grading.tint = new Color(1, .96, .9);
    optics.colorEnhance.enabled = true;
    optics.colorEnhance.shadows = .25;
    optics.colorEnhance.highlights = -.05;
    optics.colorEnhance.vibrance = .15;
    optics.vignette.intensity = .14;
    optics.vignette.inner = .64;
    optics.update();
    const clearSky=twilight(app,world);
    const previousAmbient=app.scene.ambientLight.clone();
    app.scene.ambientLight.set(.48,.44,.52);
    const sun=group(world,"Last light from the midway");
    sun.addComponent("light",{type:"directional",color:new Color(1,.81,.65),intensity:1.42,castShadows:true,shadowDistance:32,shadowResolution:2048,normalOffsetBias:.03,shadowType:4});
    sun.setEulerAngles(43,-28,-28);
    for(const [x,z] of [[20.5,8.5],[-14,9.5]]) {
        const lantern=group(world,"Midway practical "+x);
        lantern.setLocalPosition(x,3.05,z+1.05);
        lantern.addComponent("light",{type:"omni",color:new Color(1,.84,.63),range:6,intensity:2.0});
    }
    for(const x of [-3,3]) {
        const fill=group(world,"Booth reflector "+x);
        fill.setLocalPosition(x,3.9,-.3);
        fill.addComponent("light",{type:"omni",color:new Color(1,.76,.48),range:7.2,intensity:2.15});
    }
    // The concealed footlights wash the painted panels and the lamp housings.
    for (const [name,x,y,z,range,intensity] of [
        ["Frontage left", -3.2, 2.6, 4.3, 6.8, 2.15],
        ["Frontage right", 3.7, 3.5, 4.1, 6.8, 1.75],
        ["Stage reflector", 0, 3.2, -.5, 7.5, 1.75],
        ["Marquee reflector", 0, 6, 3.55, 5.8, .76],
        ["Prize case left", -5.45, 3.9, 1.8, 3.3, 1.4],
        ["Prize case right", 5.45, 3.9, 1.8, 3.3, 1.4]
    ]) {
        const light = group(world, name);
        light.setLocalPosition(x,y,z);
        light.addComponent("light", {type:"omni", color:new Color(1,.85,.67), range, intensity});
    }
    const ducks=[];
    for(let row=0;row<4;row++) for(let slot=0;slot<2;slot++) ducks.push(makeDuck(world,row,slot,palette));
    palette.brass.useMetalness=true;
    palette.brass.metalness=.61;
    palette.brass.gloss=.72;
    palette.brass.update();
    const audio=gallerySound();
    const bulbs=new Map();
    let chaseTime=0;
    const steadyLights=window.matchMedia("(prefers-reduced-motion: reduce)");
    let panYaw=0, panPitch=0, dragging=false, aiming=false, ads=0;
    const gun=group(camera,"Held gallery BB gun");
    gun.setLocalScale(.75,.75,.75);
    const bead=solid(world,"Arcade shot glint","sphere",palette.ivory,[0,0,0],[.025,.025,.025]);
    bead.enabled=false;
    const shotFrom=new Vec3(), shotTo=new Vec3();
    // Hit sparks: a pool of tiny unlit streaks that fly off the tin, fall and fade,
    // plus a brief warm flash light at the impact.
    const sparkMat=new StandardMaterial();
    sparkMat.useLighting=false;
    sparkMat.diffuse.set(0,0,0);
    sparkMat.emissive.set(1,.72,.32);
    sparkMat.emissiveIntensity=7;
    sparkMat.update();
    const sparks=Array.from({length:22},(_,i)=>{
        const e=group(world,"Hit spark "+i);
        e.addComponent("render",{type:"box",material:sparkMat,castShadows:false});
        e.enabled=false;
        return {e,vel:new Vec3(),life:0,max:1};
    });
    const sparkLight=group(world,"Hit spark flash");
    sparkLight.addComponent("light",{type:"omni",color:new Color(1,.78,.45),range:1.6,intensity:0});
    let sparkFlash=0;
    const sparkLook=new Vec3();
    function sparkBurst(point,dir) {
        for(const s of sparks) {
            const spread=new Vec3(Math.random()-.5,Math.random()*.9-.2,Math.random()-.5).normalize();
            s.vel.copy(dir).mulScalar(-(1.2+Math.random()*1.6)).add(spread.mulScalar(1.4+Math.random()*2.2));
            s.e.setPosition(point);
            s.life=s.max=.2+Math.random()*.25;
            s.e.enabled=true;
        }
        sparkLight.setPosition(point.x-dir.x*.12,point.y-dir.y*.12,point.z-dir.z*.12);
        sparkFlash=1;
    }
    function updateSparks(dt) {
        sparkFlash=Math.max(0,sparkFlash-dt*12);
        sparkLight.light.intensity=3.5*sparkFlash;
        for(const s of sparks) {
            if(!s.e.enabled) continue;
            s.life-=dt;
            if(s.life<=0){s.e.enabled=false;continue;}
            s.vel.y-=9.8*dt;
            const p=s.e.getPosition().clone().add(s.vel.clone().mulScalar(dt));
            s.e.setPosition(p);
            sparkLook.copy(p).add(s.vel);
            s.e.lookAt(sparkLook);
            const k=s.life/s.max, len=Math.min(.07,s.vel.length()*.016);
            s.e.setLocalScale(.005*k+.0015,.005*k+.0015,len*k+.006);
        }
    }
    let shotAge=1;
    const host=document.createElement("div");
    document.body.append(host);
    const ui=host.attachShadow({mode:"open"});
    ui.innerHTML=controls;
    const action=ui.getElementById("action"), hud=ui.getElementById("hud"), message=ui.getElementById("message"), sight=ui.getElementById("sight"), prompt=ui.getElementById("prompt");
    const leave=ui.getElementById("leave"), scope=ui.getElementById("scope");
    const entryPosition=new Vec3();
    const canvas=app.graphicsDevice.canvas;
    const input=new AbortController();
    const on=(object,event,fn)=>object.addEventListener(event,fn,{signal:input.signal});
    const keys=new Set();
    const cursor={x:.5,y:.5};
    let ready=false, approaching=false, atCounter=false, recoil=0, flash=0, targetHit=false, walkingTime=0;
    const player=new Vec3(3.1,1.92,14.1);
    const model=new Asset("Blender-built carnival midway","container",{url:midwayUrl,filename:"midway.glb"});
    model.once("load",()=>{
        const midway = model.resource.instantiateRenderEntity();
        world.addChild(midway);
        const prop = midway.findByName("Handheld gallery BB gun");
        prop.reparent(gun);
        prop.setLocalPosition(0,-.058,0);
        for(const renderer of midway.findComponents("render")) {
            for(const mi of renderer.meshInstances) {
                const match=/^Marquee chase (\d+)$/.exec(mi.material.name);
                if(match) bulbs.set(Number(match[1]),mi.material);
            }
        }
        sun.light.shadowUpdateMode=SHADOWUPDATE_THISFRAME;
        ready=true;
    });
    model.once("error",()=>{prompt.textContent="The midway model could not load. Refresh to retry.";});
    app.assets.add(model); app.assets.load(model);
    function start() {
        if(!ready || approaching || controller.round.phase==="playing") return;
        audio.unlock();
        dragging=false;
        if(!atCounter) {entryPosition.copy(player);approaching=true;return;}
        app.fire("crackshot:start");
    }
    function stepAway() {
        if (!atCounter && !approaching) return;
        controller.round.leave();
        approaching=false;
        atCounter=false;
        keys.clear();
        recoil=flash=0;
        shotAge=1;
        player.copy(entryPosition);
        action.hidden=false;
        action.focus({preventScroll:true});
    }
    on(leave,"click",stepAway);
    on(action,"click",start);
    on(window,"keydown",e=>{
        if(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code)) {keys.add(e.code);e.preventDefault();}
        if(e.code==="KeyE" && !e.repeat) start();
        if(e.code==="KeyR") app.fire("crackshot:reload");
        if(e.code==="KeyM" && !e.repeat) audio.toggleMusic();
        if(e.code==="Escape") stepAway();
    });
    on(window,"pointerdown",()=>audio.unlock());
    on(window,"keydown",()=>audio.unlock());
    on(window,"keyup",e=>keys.delete(e.code));on(window,"blur",()=>keys.clear());
    function aim(e) {
        const b=canvas.getBoundingClientRect();
        cursor.x=(e.clientX-b.left)/b.width;cursor.y=(e.clientY-b.top)/b.height;
    }
    let held=0;
    function buttons(e) {
        const now=e.buttons??0, pressed=now&~held;
        held=now;
        if(pressed&2){aiming=controller.round.phase==="playing";aim(e);}
        if(!(now&2)) aiming=false;
        if(pressed&1) primary(e);
    }
    on(canvas,"pointermove",e=>{
        if((e.buttons??0)!==held) buttons(e);
        aim(e);
        if(dragging && !approaching && !atCounter) {
            panYaw-=e.movementX*.005;
            panPitch=Math.max(-.72,Math.min(.72,panPitch-e.movementY*.004));
        }
    });
    on(canvas,"contextmenu",e=>e.preventDefault());
    on(window,"pointerup",buttons);
    on(window,"blur",()=>{aiming=false;held=0;});
    on(canvas,"pointerup",()=>dragging=false);
    on(canvas,"lostpointercapture",()=>dragging=false);
    on(canvas,"pointerdown",buttons);
    function primary(e) {
        if(!atCounter && !approaching && ready) {
            dragging=true;
            canvas.setPointerCapture(e.pointerId);
            return;
        }
        if(controller.round.phase!=="playing") return;
        audio.unlock();
        aim(e);
        const r=controller.round;
        if(!r.loaded || r.reloadLeft) return;
        const end=camera.camera.screenToWorld(cursor.x*canvas.clientWidth,cursor.y*canvas.clientHeight,12);
        const shotDir=end.clone().sub(camera.getPosition()).normalize();
        const duck=pickDuck(ducks,camera.getPosition(),shotDir);
        const impact=duck ? camera.getPosition().clone().add(shotDir.clone().mulScalar(pickDuck.distance)) : null;
        end.sub(camera.getPosition());
        const hits=r.hits;
        app.fire("crackshot:fire",duck?.row ?? null,duck?.key);
        targetHit=r.hits>hits; recoil=1;flash=.18;
        if(targetHit && impact) sparkBurst(impact,shotDir);
        audio.fire(targetHit);
        const origin=camera.getPosition();
        const railZ=duck ? duck.pivot.getPosition().z : -4.44;
        shotTo.copy(origin).add(end.mulScalar((railZ-origin.z)/end.z));
        gun.getWorldTransform().transformPoint(new Vec3(0,0,-.69),shotFrom);
        shotAge=0;
    }
    // Gun-entity-local anchor points (before the 0.75 entity scale): the butt plate
    // and the rear sight notch, which lies on the sight line through the bead.
    const buttAnchor=new Vec3(0,-.101,.29), sightAnchor=new Vec3(0,.040,-.012);
    const shoulder=new Vec3(.15,-.205,-.2), pivot=new Vec3(), shoulderWorld=new Vec3(), eyeDir=new Vec3(), hipDir=new Vec3(), anchor=new Vec3(), placed=new Vec3();
    function poseGun(eye,target,reloading) {
        const sway=(1-.9*ads)*.0035;
        shoulder.set(.15+Math.sin(walkingTime)*sway,-.205-.06*reloading+Math.cos(walkingTime*1.3)*sway,-.2);
        camera.getWorldTransform().transformPoint(shoulder,shoulderWorld);
        eyeDir.sub2(target,eye).normalize();
        hipDir.sub2(target,shoulderWorld).normalize();
        const dir=new Vec3().lerp(hipDir,eyeDir,ads).normalize();
        // Hip: pivot on the shoulder. Sights: pivot on a point 0.27 m along the eye ray.
        pivot.copy(eye).add(eyeDir.clone().mulScalar(.27)).lerp(shoulderWorld,pivot,ads);
        pivot.sub(dir.clone().mulScalar(recoil*(.03+.01*ads)));
        anchor.lerp(buttAnchor,sightAnchor,ads);
        gun.setPosition(pivot);
        gun.lookAt(pivot.x+dir.x,pivot.y+dir.y,pivot.z+dir.z);
        gun.rotateLocal(recoil*(4-2*ads),0,0);
        // Move the gun so its anchor lands exactly on the pivot.
        gun.getWorldTransform().transformPoint(anchor,placed);
        gun.setPosition(pivot.clone().add(pivot.clone().sub(placed)));
    }
    const set=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
    function frame(dt) {
        const r=controller.round, playing=r.phase==="playing";
        const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
        if(!playing) aiming=false;
        audio.musicDuck(playing);
        ads+=((aiming&&!r.reloadLeft?1:0)-ads)*Math.min(1,dt*11);
        if(ads<.001) ads=0;
        if(approaching) {
            panYaw*=Math.exp(-dt*7);
            panPitch*=Math.exp(-dt*7);
            const destination=new Vec3(0,1.72,4.3), delta=destination.clone().sub(player);
            if(delta.length()<.08) {player.copy(destination);approaching=false;atCounter=true;app.fire("crackshot:start");}
            else {player.add(delta.normalize().mulScalar(Math.min(dt*5.2,destination.distance(player))));walkingTime+=dt*9;}
        } else if(!playing && !atCounter && ready) {
            const dx=Number(keys.has("KeyD")||keys.has("ArrowRight"))-Number(keys.has("KeyA")||keys.has("ArrowLeft"));
            const dz=Number(keys.has("KeyS")||keys.has("ArrowDown"))-Number(keys.has("KeyW")||keys.has("ArrowUp"));
            const speed=dt*4/Math.max(1,Math.hypot(dx,dz));
            player.x=Math.max(-6,Math.min(6,player.x+dx*speed));
            player.z=Math.max(3.9,Math.min(18,player.z+dz*speed));
            const easelDx=player.x+3.85, easelDz=player.z-5.16;
            const easelDistance=Math.hypot(easelDx,easelDz);
            if(easelDistance<.73) {
                const push=.73/Math.max(easelDistance,.001);
                player.x=-3.85+easelDx*push;
                player.z=5.16+easelDz*push;
            }
            if(dx||dz)walkingTime+=dt*9;
        }
        camera.setPosition(player.x,player.y+(atCounter?0:.026*Math.sin(walkingTime)),player.z);
        if(ads>0) {
            // Leaning into the sights: the view drifts toward the aimed point so the bead stays near centre.
            const reach=6.9, half=Math.tan(camera.camera.fov*Math.PI/360)*reach;
            camera.lookAt((cursor.x-.5)*2*half*aspect*.55*ads,2.14-(cursor.y-.5)*2*half*.5*ads,-3.15);
        } else camera.lookAt(0,atCounter?2.14:2.72,atCounter?-3.15:0);
        if(!atCounter && (panYaw || panPitch)) {
            const dir=camera.forward, yaw=Math.atan2(dir.x,-dir.z)-panYaw;
            const pitch=Math.asin(dir.y)+panPitch;
            camera.lookAt(player.x+Math.sin(yaw)*Math.cos(pitch),camera.getPosition().y+Math.sin(pitch),player.z-Math.cos(yaw)*Math.cos(pitch));
        }
        chaseTime=(chaseTime+dt)%1.55;
        for(const [phase,mat] of bulbs) {
            const wave=.5+.5*Math.cos(2*Math.PI*(phase/6-chaseTime/1.55));
            mat.emissiveIntensity=steadyLights.matches ? 2.4 : .52+4.4*wave*wave;
            mat.update();
        }
        camera.camera.fov=Math.min(96,Math.max(atCounter?47:50,2*Math.atan((atCounter ? .68 : .56)/Math.max(.45,aspect))*180/Math.PI))*(1-.4*ads);
        const elapsed=(r.rules.duration-(r.remaining??r.rules.duration));
        for(const duck of ducks) {
            const extent=layout.turnX, span=2*extent;
            // The two carriers are half a belt apart. The hidden return runs
            // behind the scenery; neither duck crosses the other in the opening.
            const distance=elapsed*layout.rows[duck.row].speed+span*(.18+duck.row*.13+duck.slot*.5);
            const linearX=(distance%span)-extent;
            const edgeDistance=extent-Math.abs(linearX);
            const u=Math.min(1,edgeDistance/.32);
            const x=(duck.row%2===0 ? 1 : -1)*Math.sign(linearX)*(extent-edgeDistance*u*(2-u));
            const recovery=r.down.get(duck.key);
            duck.available=!recovery;
            // The bottom row rides lower so its heads clear the second shelf.
            duck.pivot.setLocalPosition(x,.98+.78*duck.row-(duck.row?0:.06),-2.9);
            const fall=recovery ? Math.min(1,(recovery.duration-recovery.remaining)/.24,recovery.remaining/.22) : 0;
            duck.pivot.setLocalEulerAngles(-88*fall,0,0);
        }
        gun.enabled=playing;
        if(playing) {
            recoil=Math.max(0,recoil-dt*6);flash=Math.max(0,flash-dt);
            const aimPoint=camera.camera.screenToWorld(cursor.x*canvas.clientWidth,cursor.y*canvas.clientHeight,8);
            const origin=camera.getPosition();
            const ray=aimPoint.sub(origin);
            aimPoint.mulScalar((-2.9-origin.z)/ray.z).add(origin);
            walkingTime+=dt*1.7;
            poseGun(origin,aimPoint,r.reloadLeft?1:0);
            sight.style.left=cursor.x*100+"%";sight.style.top=cursor.y*100+"%";
            sight.style.opacity=String(1-ads);
            scope.style.opacity=String(ads);
            scope.style.setProperty("--x",cursor.x*100+"%");scope.style.setProperty("--y",cursor.y*100+"%");
            sight.className=flash>0 && targetHit?"hit":"";
        }
        updateSparks(dt);
        shotAge+=dt;
        bead.enabled=playing && shotAge<.085;
        if(bead.enabled) bead.setPosition(new Vec3().lerp(shotFrom,shotTo,shotAge/.085));
        canvas.style.cursor=playing?"none":dragging?"grabbing":"grab";
        sight.hidden=!playing;scope.hidden=!playing;hud.hidden=!playing;action.hidden=playing||approaching||!ready;
        message.hidden=playing;
        leave.hidden=!atCounter && !approaching;
        set(hud,playing?[r.score+" pts",Math.ceil(r.remaining)+"s",r.reloadLeft?"Reloading…":r.loaded+" loaded",r.reserve+" spare","LMB · Fire","RMB · Aim","R · Reload","M · Music"].join("    |    "):"");
        if(!ready)return;
        set(prompt,approaching?"Walking to the counter…":r.phase==="results" && atCounter?
            (r.reason==="ammo"?"Out of ammunition":"Time up")+" · "+r.score+" points · "+r.hits+"/"+r.shots+" hits · Best "+controller.best:
            "WASD to walk · Drag to look around · E to play · M music");
        set(action,atCounter?"Play again":"Step up to the booth");
    }
    // Developer hook for automated browser checks (?debug only): screen positions of live ducks.
    if(new URLSearchParams(location.search).has("debug")) window.__crackshot={
        ducks:()=>ducks.filter(d=>d.available).map(d=>{const p=camera.camera.worldToScreen(d.hits[0].getPosition());return {row:d.row,x:p.x/canvas.clientWidth,y:p.y/canvas.clientHeight};}),
        sparks:()=>sparks.filter(s=>s.e.enabled).length,
        app
    };
    const handle=app.on("update",frame);
    frame(0);
    return ()=>{
        handle.off();audio.destroy();input.abort();host.remove();canvas.style.cursor="";
        optics.destroy();app.scene.ambientLight.copy(previousAmbient);world.destroy();model.off();app.assets.remove(model);model.unload();clearSky();
        Object.values(palette).forEach(mat=>mat.destroy());sparkMat.destroy();
    };
}










