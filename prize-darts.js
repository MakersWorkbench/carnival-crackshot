import {dressShop} from "./stadium-shops.js";
import { Texture, Vec3 } from "playcanvas";
import { batchStatic } from "./static-batch.js";
import { STADIUM, PUB_X } from "./football-pass.mjs";

import {diameter,width,height,pubPoints,gridCellAt,grid as cellValues,drawPub,drawGrid,tearCell} from "./dart-faces.mjs";
import { SkiStroke } from "./ski-stroke.mjs";
import { dressPub } from "./darts-pub.js";
import { ticketsFor } from "./stats.mjs";
import { liveCanvas } from "./memory-trim.js";

const shellParts = /^(Striped stadium canopy|Side wall boards|Stadium rear wall|Stadium turf floor|Panelled counter body|Bartop unique|Bar moulded walnut edge|Turned entrance pillars|Too Tired marquee|Canopy edge bulbs)/;

export function mountPrizeDarts(app,world,group,solid,paint,football,audio,grid,fetchModel) {
    // Speeds in canvas heights per second.
    const minControlled=grid?1.1125:.55, maxControlled=grid?2.2375:2.8, meterMax=6;
    const id = grid ? "griddarts" : "targetdarts";
    const title = grid ? "Pick 'N' Pierce" : "Dapper Darts";
    const x = grid ? -30.2 : PUB_X;
    const root = group(world,title);
    root.setLocalPosition(x,0,STADIUM.z);
    const materials=[], textures=[];
    function color(name,hex) {
        const mat=paint(name,hex);
        materials.push(mat);
        return mat;
    }
    const body=color("Wall finish",grid?"#613c35":"#1d5236");
    const trim=color("Counter trim",grid?"#485057":"#b8903f");
    const floor=color("Floor finish",grid?"#534f4b":"#4a2f1c");
    // Will J's Brew Pub: a polished mahogany bartop over a bottle-green counter.
    const bartop=grid?floor:paint("Mahogany bartop","#3a1d12",.72);
    if(!grid)materials.push(bartop);
    const shop=grid?dressShop(app,root,id,group,solid,paint,fetchModel):null;
    const loaded=grid?shop.loaded:football.loaded.then(()=>{
        const model=football.shellModel();
        for(const node of model.find(e=>shellParts.test(e.name))){
            // The pub gets its own bulb-letter marquee in place of the stadium one.
            // and its walnut bartop with the dartboard inlays comes from the Blender pub model.
            // The hardwood replaces the turf completely. Never layer the two floors.
            if(/^(Too Tired marquee|Bartop unique|Stadium turf floor)/.test(node.name))continue;
            const copy=node.clone();
            root.addChild(copy);
            const mat=grid?(/Bartop|floor|counter body/.test(node.name)?floor:/pillars|edge|moulded/.test(node.name)?trim:body)
                :/Bartop/.test(node.name)?bartop:/floor/.test(node.name)?floor:/pillars|edge|moulded/.test(node.name)?trim:body;
            if(!/lamps|bulbs|gilt|collars/.test(node.name))
                for(const render of copy.findComponents("render")) for(const mi of render.meshInstances) mi.material=mat;
        }
    });
    function panel(name,w,h,position,size,draw,parent=root,round=false){
        const canvas=document.createElement("canvas");
        canvas.width=w;canvas.height=h;
        const ctx=canvas.getContext("2d");
        ctx.save();draw(ctx);ctx.restore();
        const tex=new Texture(app.graphicsDevice,{name,srgb:true});
        tex.setSource(liveCanvas(canvas));textures.push(tex);
        const mat=color(name,"#ffffff");
        mat.emissive.set(.82,.82,.82);mat.emissiveMap=tex;mat.diffuseMap=tex;mat.update();
        if(round){mat.opacityMap=tex;mat.opacityMapChannel="a";mat.alphaTest=.5;mat.update();}
        solid(parent,name,"box",mat,position,size);
        return {ctx,tex};
    }
    const stations=grid?[-3,0,3]:[-3.45,-1.15,1.15,3.45];
    const firstZ=grid?-4:STADIUM.counterZ-STADIUM.z-2.37;
    const distanceStep=1.0, roundCount=grid?1:5;
    const lastZ=firstZ-distanceStep*(roundCount-1);
    let boardZ=firstZ,round=1,bulls=0;
    const roundScores=[],roundHighs=[];
    const centerY=grid?2.65:1.73;
    const carriers=[];
    let lane=0,returnTime=0;
    stations.forEach((at,i)=>{
        panel("Throw position "+(i+1),128,64,[at,.6,3.91],[.4,.2,.03],ctx=>{
            ctx.fillStyle="#302b25";ctx.fillRect(0,0,128,64);ctx.fillStyle="#fff2cc";
            ctx.font="bold 48px sans-serif";ctx.textAlign="center";ctx.fillText(i+1,64,49);
        });
        if(grid)return;
        const end=3.7,railY=2.65;
        solid(root,"Overhead return rail "+(i+1),"box",trim,[at,railY,(end+lastZ)/2],[.065,.07,end-lastZ+.2]);
        // Steel hangers tie each rail to the pub's oak crossbeams (darts-pub.js: beams at these z, ceiling 4.87 + (3.95 - z) * .08).
        const steel=materials.find(m=>m.name==="Cable steel")||color("Cable steel","#4a4a4e");
        for(const z of [3.3,1.1,-1.1]){
            const top=4.87+(3.95-z)*.08-.185, low=railY+.035;
            solid(root,"Rail hanger cable "+(i+1),"cylinder",steel,[at,(top+low)/2,z],[.02,top-low,.02]);
            solid(root,"Rail hanger clamp "+(i+1),"box",steel,[at,low+.012,z],[.085,.024,.05]);
            solid(root,"Rail hanger eye "+(i+1),"box",steel,[at,top-.01,z],[.06,.02,.06]);
        }
        const carrier=group(root,"Carrier "+(i+1));carrier.setLocalPosition(at,0,boardZ);carriers.push(carrier);
        solid(carrier,"Roller housing","box",trim,[0,railY-.055,0],[.16,.13,.19]);
        solid(carrier,"Target hanger","box",trim,[0,2.32,0],[.025,.57,.025]);
        solid(carrier,"Bristle board","cylinder",floor,[0,centerY,0],[diameter,.047,diameter]).setLocalEulerAngles(90,0,0);
        panel("Competition face "+(i+1),1024,1024,[0,centerY,.025],[diameter,diameter,.002],drawPub,carrier,true);
    });
    const usedCells=new Set();
    const wall=grid?panel("Number wall",2760,1224,[0,centerY,boardZ],[width,height,.05],drawGrid):null;
    const eye=new Vec3(),look=new Vec3();
    function pick(px){
        lane=stations.reduce((best,at,i)=>Math.abs(x+at-px)<Math.abs(x+stations[best]-px)?i:best,0);
        eye.set(x+stations[lane],1.72,STADIUM.counterZ);
        look.set(x+(grid?0:stations[lane]),centerY,STADIUM.z+boardZ+.026);
    }
    pick(x);
    for(const side of [-1,1]){
        if(grid){
            solid(root,"Drainpipe","cylinder",trim,[side*3.8,2.55,-6.9],[.17,5.1,.17]);
            for(let i=0;i<5;i++) solid(root,"Vent slat","box",trim,[side*3,2+i*.13,-6.95],[1.25,.065,.16]);
        }
    }
    let state="idle",score=0,thrown=0,hits=0,charging=false,power=0,flight=null,message="";
    const gesture=new SkiStroke();
    const dartLimit=grid?25:3;
    let meterTime=0,mouseGain=1;
    let speed=0,slope=0,deadline=0;
    function samplePower(time){
        if(grid){
            // Forward travel over a fixed window ramps up throughout the push.
            // Limit each update as well so sparse mouse events cannot snap the bar.
            const target=gesture.windowSpeed(time,160)*mouseGain;
            const dt=Math.max(0,Math.min(40,time-meterTime))/1000;
            speed+=Math.max(-14*dt,Math.min(14*dt,target-speed));
            meterTime=Math.max(meterTime,time);
        }else speed=gesture.sweepSpeed(time);
        power=Math.min(1,speed/meterMax);
    }
    const timeLeft=()=>Math.max(0,(deadline-performance.now())/1000);
    const tickets=()=>ticketsFor(id,score);
    function finishGrid(){if(!timeLeft())audio.sfx("buzzer");state="results";charging=false;power=0;}
    const values=[];
    const flightColor=color("Dart flights",grid?"#de8c4a":"#ffbd38");
    const pins=Array.from({length:dartLimit},(_,i)=>{
        const pin=group(root,"Dart "+(i+1));
        solid(pin,"Barrel","sphere",trim,[0,0,-.018],[.01,.01,.084]);
        solid(pin,"Stem","box",trim,[0,0,.034],[.003,.003,.055]);
        for(const angle of [45,-45])solid(pin,"Flight vane","sphere",flightColor,[0,0,.058],[.028,.002,.036]).setLocalEulerAngles(0,0,angle);
        if(!grid){pin.setLocalScale(1.85,1.85,1.85);pin.setLocalEulerAngles(-12,0,0);}
        pin.enabled=false;return pin;
    });
    const pub=grid?null:dressPub(app,root,{flight:flightColor,fetchModel});
    // Pub darts: the point follows the arc, the barrel spins, and the dart quivers as it sticks.
    let quiver=null;
    const pubPath=(f,s)=>[stations[lane]+(f.dx-stations[lane])*s,1.6+(centerY+f.dy-1.6)*s+(.09+.015*(round-1))*Math.sin(s*Math.PI),4.3+(boardZ+.13-4.3)*s];
    function leave(){
        if(usedCells.size){
            usedCells.clear();
            wall.ctx.save();drawGrid(wall.ctx);wall.ctx.restore();wall.tex.upload();
        }
        state="idle";score=thrown=hits=power=0;charging=false;flight=null;message="";quiver=null;
        boardZ=firstZ;round=1;bulls=0;roundScores.length=0;roundHighs.length=0;
        look.z=STADIUM.z+boardZ+.026;
        pins.forEach(p=>p.enabled=false);values.length=0;returnTime=0;carriers.forEach((c,i)=>c.setLocalPosition(stations[i],0,boardZ));
    }
    // Once every model and prop is in: one draw per material (the pub dressing included), leaving the board carriers and darts.
    const still=()=>{const moving=new Set([...carriers,...pins]);batchStatic(app,title+" static",[...root.children],e=>moving.has(e));};
    return {id,title,x,counterZ:STADIUM.counterZ,reach:4.88,still,loaded:pub?Promise.all([loaded,pub.loaded]):loaded,fov:38,
        eye,look,pick,get standX(){return eye.x;},
        leave,start(){leave();deadline=performance.now()+60000;state="playing";audio.sfx("roundStart");},
        stroke:true, lockStrokeAim:true,
        set pushGain(value){mouseGain=value;},
        charge(y,time,xPos){
            if(state!=="playing"||flight||(grid&&!timeLeft()))return;
            charging=true;power=speed=slope=0;
            meterTime=time;gesture.begin(y,time,xPos);
        },
        moveStroke(y,time,xPos){
            if(!charging)return;
            gesture.move(y,time,xPos);
            if(grid)samplePower(time);
        },
        cancelCharge(){charging=false;power=0;},
        release(origin,aim,ads,time){
            if(!charging)return;
            charging=false;
            if(grid&&!timeLeft()){finishGrid();return;}
            samplePower(time);
            if(!speed || (grid && !gesture.sweepSpeed(time))){power=0;message="Push forward to throw";return;}
            slope=gesture.forwardSlope(time);
            const powerError=speed-Math.max(minControlled,Math.min(maxControlled,speed));
            const distance=origin.z-(STADIUM.z+boardZ+.03);
            const t=distance/(origin.z-aim.z);
            // Project the flick's direction onto the target. Power errors raise or lower
            // the flight and magnify the sideways drift in the direction the hand moved.
            const driftAngle=Math.max(-2,Math.min(2,slope));
            const excess=Math.abs(powerError);
            // Ease out of the pub's control band with zero initial slope.
            // Farther lanes amplify errors gradually rather than in direct proportion to range.
            const feather=excess*excess/(excess+.65);
            const rangeFactor=1+.14*(round-1);
            const pubLift=Math.sign(powerError)*feather*(powerError<0?.40:.15)*rangeFactor;
            const finish=gesture.finish(time);
            // Pub boards respond mainly to the full push, with a light bias toward the release.
            const pubSlope=.8*driftAngle+.2*Math.max(-2,Math.min(2,finish.slope));
            const releaseSlope=grid?Math.max(-2,Math.min(2,.35*driftAngle+.65*finish.slope)):pubSlope;
            const drift=grid?releaseSlope*2.15*(1+.4*Math.min(3,feather))
                :releaseSlope*.18*rangeFactor*(1+.4*Math.min(3,feather));
            const dx=origin.x+(aim.x-origin.x)*t-x+drift;
            const dy=origin.y+(aim.y-origin.y)*t-centerY+(grid?Math.sign(powerError)*feather*.30-.65*Math.min(1,finish.wobble):pubLift);
            const localX=dx-(grid?0:stations[lane]);
            const cell=grid?gridCellAt(dx,dy):-1;
            let fault="";
            if(grid){
                if(!finish.moving)fault="Late release";
                else if(powerError<0)fault="Low power";
                else if(powerError>0)fault="High power";
            }
            const points=grid?(fault?0:cellValues[cell]??0):pubPoints(localX,dy);
            const stuck=grid?Math.abs(dx)<=width/2&&Math.abs(dy)<=height/2:Math.hypot(localX,dy)<=diameter/2;
            flight={duration:.20+.42/(1+speed)+.06*(round-1),age:0,dx,dy,points,cell,fault,stuck,pin:pins[thrown%dartLimit]};
            flight.pin.enabled=true;audio.sfx("throw");power=0;
        },
        tick(dt){
            if(quiver){
                quiver.age+=dt;
                const k=Math.max(0,1-quiver.age/.42);
                quiver.pin.setLocalEulerAngles(-12+5.5*k*k*Math.sin(quiver.age*58),2.2*k*k*Math.cos(quiver.age*47),0);
                if(!k)quiver=null;
            }
            if(grid && state==="playing" && !timeLeft()){
                charging=false;power=0;
                if(!flight){finishGrid();return;}
            }
            if(state==="outbound"){
                returnTime+=dt;
                const t=Math.min(1,returnTime/1.8);
                carriers[lane].setLocalPosition(stations[lane],0,3.7+(boardZ-3.7)*t*t*(3-2*t));
                if(t===1){state="playing";returnTime=0;audio.sfx("roundStart");}
                return;
            }
            if(state==="returning"){
                returnTime+=dt;
                const t=Math.min(1,returnTime/2.7),offset=(3.7-boardZ)*t*t*(3-2*t);
                carriers[lane].setLocalPosition(stations[lane],0,boardZ+offset);
                for(const pin of pins)if(pin.enabled){const p=pin.getLocalPosition();pin.setLocalPosition(p.x,p.y,boardZ+.13+offset);}
                if(returnTime>=5){
                    if(round===roundCount){state="results";}
                    else{
                        round++;boardZ=firstZ-distanceStep*(round-1);look.z=STADIUM.z+boardZ+.026;
                        pins.forEach(pin=>pin.enabled=false);values.length=0;message="";returnTime=0;
                        state="outbound";audio.sfx("carrier");
                    }
                }
                return;
            }
            if(charging){
                const now=performance.now();samplePower(now);slope=gesture.forwardSlope(now);
            }
            if(!flight)return;
            const f=flight;f.age+=dt;
            const t=Math.min(1,f.age/f.duration);
            if(grid)f.pin.setLocalPosition(stations[lane]+(f.dx-stations[lane])*t,1.6+(centerY+f.dy-1.6)*t+.3*Math.sin(t*Math.PI),4.3+(boardZ+.086-4.3)*t);
            else{
                // Leaves the hand quickest and eases a touch into the board.
                const s=t*(1.12-.12*t),p=pubPath(f,s),q=pubPath(f,Math.min(1,s+.02)),r=pubPath(f,Math.max(0,s-.02));
                const vx=q[0]-r[0],vy=q[1]-r[1],vz=Math.abs(q[2]-r[2])||1e-4;
                const settle=Math.max(0,(t-.82)/.18);
                const pitch=Math.atan2(vy,vz)*57.3*(1-settle)-12*settle,yaw=Math.atan2(-vx,vz)*57.3*(1-settle);
                f.pin.setLocalPosition(...p);f.pin.setLocalEulerAngles(pitch,yaw,t*560);
                if(t>=1){quiver={pin:f.pin,age:0};f.pin.setLocalEulerAngles(-12,0,0);}
            }
            if(t<1)return;
            flight=null;
            const alreadyUsed=grid && usedCells.has(f.cell);
            if(alreadyUsed)f.points=0;
            else if(grid && f.cell>=0){
                usedCells.add(f.cell);tearCell(wall.ctx,f.cell,f.dx,f.dy);wall.tex.upload();
            }
            if(!grid && f.points===50)bulls++;
            values.push(f.points);thrown++;score+=f.points;if(f.points)hits++;f.pin.enabled=f.stuck;
            message=f.fault?f.fault+" · 0":alreadyUsed?"Torn square · 0":f.points?"+"+f.points:f.stuck?"Zero":"Miss";
            audio.sfx(f.stuck?"dartThunk":"ballFloor");
            if(grid&&f.cell>=0&&!alreadyUsed)audio.sfx("paperTear",{vel:.4});
            if(f.points)audio.sfx("scorePop",{delay:.065});
            if(values.length===3 && !grid){
                roundScores.push(values.reduce((sum,n)=>sum+n,0));roundHighs.push(Math.max(...values));
                state="returning";returnTime=0;audio.sfx("carrier");
            }
            else if(grid && (thrown===dartLimit || !timeLeft()))finishGrid();
        },
        get seconds(){return timeLeft();},get lane(){return lane;},get state(){return state;},get charging(){return charging;},get power(){return power;},
        get green(){return [minControlled/meterMax,maxControlled/meterMax];},
        get powerLabel(){
            if(!charging||!speed)return "Aim · hold and push forward";
            const pace=speed<minControlled?"Underpowered":speed>maxControlled?"Overpowered":"Good power";
            return pace+(slope<-.06?" · drifting left":slope>.06?" · drifting right":" · straight");
        },
        get inspecting(){return state==="returning"||state==="outbound";},
        get hud(){
            if(!grid){
                const status=state==="returning"?values.join(" + ")+" = "+roundScores[round-1]:state==="outbound"?"Board moving back":(3-values.length)+" darts left   "+message;
                return "Round "+round+"/5   |   "+score+" total   |   "+bulls+" bullseyes   |   "+status;
            }
            return score+" points   |   "+(dartLimit-thrown-(flight?1:0))+" darts left   |   "+Math.ceil(timeLeft())+"s   |   "+message;},
        get result(){const prize=tickets()?tickets()+" tickets":"No prize";if(!grid)return score+" points · "+bulls+" bullseyes · Best round "+Math.max(0,...roundScores)+" · "+prize;return score+" points · "+thrown+(thrown===1?" dart thrown · ":" darts thrown · ")+prize;},
        get stats(){
            const stats={hits,thrown};
            if(!grid){
                stats.bulls=bulls;
                roundScores.forEach((value,i)=>{stats["round"+(i+1)]=value;stats["dart"+(i+1)]=roundHighs[i];});
            }
            return {score,stats,extra:{prize:this.result}};
        },
        destroy(){pub?.destroy();shop?.destroy();root.destroy();materials.forEach(m=>m.destroy());textures.forEach(t=>t.destroy());}
    };
}
