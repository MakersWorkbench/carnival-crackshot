import { Asset, Texture, Vec3 } from "playcanvas";
import {dressBooth,BOOTHS} from "./midway-dress.js";
import {midwayProps} from "./midway-props.js";
import { batchStatic } from "./static-batch.js";
import campUrl from "./models/camp.glb?url";
import clubUrl from "./models/club.glb?url";
import keeperUrl from "./models/keeper.glb?url";
import { SkiStroke, speedPower } from "./ski-stroke.mjs";
import { mountFlipClock } from "./balloon-clock.js";

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
const gauss=()=>(Math.random()+Math.random()+Math.random()-1.5)*2;   // roughly unit spread
export function mountFourth(app,world,group,solid,paint,fetchModel,audio,camp){
    const x=camp?-39.9:-29.6,z=62.55, counterZ=z-4.65;
    const title=camp?"Axe Marks The Spot":"Soccer Punch",id=camp?"axemarks":"soccerpunch";
    const root=group(world,title), resources=[];
    root.setLocalPosition(x,0,z);
    root.setLocalEulerAngles(0,180,0);
    // Midway Two finishing: slats, inlays, posters, prize battens and bunting (midway-dress.js).
    resources.push(dressBooth(app,root,BOOTHS[id],fetchModel));
    const url=camp?campUrl:clubUrl,filename=camp?"camp.glb":"club.glb";
    const asset=new Asset(title,"container",{url,filename});
    const boothReady=fetchModel(url).then(blob=>new Promise((resolve,reject)=>{
        asset.file={url:blob,filename};
        asset.once("error",reject);
        asset.once("load",()=>{
            const model=asset.resource.instantiateRenderEntity();
            root.addChild(model);
            // Lift both shelves clear of the outside lanes. The penalty marks stay where the model has them
            // (local z 2.0, the front of the pitch), which is where SPOT puts the balls.
            for(const node of model.find(e=>/^(Camp plush|Stump plush|Prize shelf)/.test(e.name)))node.translateLocal(0,1.15,.55);
            // Fill under the canopy without adding lights to the entire avenue.
            const finishes=new Set(model.findComponents("render").flatMap(r=>r.meshInstances.map(mi=>mi.material)));
            for(const m of finishes){
                if(m.emissiveMap||m.emissive.r+m.emissive.g+m.emissive.b>0)continue;
                m.emissive.copy(m.diffuse);
                m.emissiveMap=m.diffuseMap;
                m.emissiveIntensity=.27;
                m.update();
            }
            resolve();
        });
        app.assets.add(asset);app.assets.load(asset);
    }));
    function coat(name,color){
        const m=paint(name,color);m.emissive.copy(m.diffuse);m.emissiveIntensity=.37;m.update();resources.push(m);return m;
    }
    function graphic(name,w,h,draw){
        const c=document.createElement("canvas");c.width=w;c.height=h;
        draw(c.getContext("2d"));
        const t=new Texture(app.graphicsDevice,{name,srgb:true});
        t.setSource(c);resources.push(t);
        const m=coat(name,"#ffffff");
        m.diffuseMap=m.emissiveMap=m.opacityMap=t;m.alphaTest=.45;m.opacityMapChannel="a";
        m.emissiveIntensity=1;m.emissive.set(.8,.8,.8);m.update();return m;
    }
    const box=(p,m,pos,size)=>solid(p,m.name,"box",m,pos,size);
    const orb=(p,m,pos,size)=>solid(p,m.name,"sphere",m,pos,size);
    const metal=coat("Rail steel","#384252");
    const offsets=camp?[-3.45,-1.15,1.15,3.45]:[-2.8,0,2.8];
    // Soccer balls sit on the penalty marks at the front of the pitch, 7.85 m from the goal line.
    const goals=[],pieces=[],count=camp?5:3,SPOT=2.0;
    // Both are timed: unlimited throws or kicks until the clock runs out. Soccer kicks rotate through the 3 marks.
    const ROUND=camp?45000:90000;
    let board=null,clocks=null,lastSecond=-1;
    const keeper=group(root,"Diving keeper"), carriage=group(keeper,"Number one");
    let keeperReady,head;
    const limbs=[];
    if(camp){
        const wood=coat("Hickory","#ad592e"),steel=coat("Satin steel","#becad0");
        const face=graphic("Growth rings",768,768,c=>{
            c.translate(384,384);c.textAlign="center";c.textBaseline="middle";
            for(let i=5;i>0;i--){
                c.beginPath();c.arc(0,0,i*76,0,7);
                c.fillStyle=["","#bd2817","#ffd47f","#a84521","#ffc77d","#e5964d"][i];c.fill();
                c.lineWidth=6;c.strokeStyle="#591e10";c.stroke();
            }
            for(let i=1;i<105;i++){
                c.beginPath();c.ellipse(3*Math.sin(i),0,i*3.57,i*3.62,0,0,7);
                c.lineWidth=1+i%3;c.strokeStyle="#63220644";c.stroke();
            }
            c.font="900 70px Georgia";
            for(let i=0;i<5;i++){
                c.fillStyle=i%2||i===4?"#442016":"#fff3ca";c.fillText(5-i,0,-76*i-35*(i>0)+3);
            }
        });
        for(const a of offsets){
            const g=group(root,"Sliding round");goals.push(g);
            solid(g,"Bark rim","cylinder",wood,[0,0,-.12],[1.29,.22,1.29]).setLocalEulerAngles(90,0,0);
            box(g,face,[0,0,0],[1.2,1.2,.01]);
        }
        // The felling axe is modelled (midway2-props.glb "Camp axe model": bit edge at the origin toward -z,
        // handle down -y). Each spare and thrown piece is an empty holder that gets its copy once it loads.
        const axes=midwayProps(app,fetchModel);resources.push({destroy:()=>axes.release()});
        const holders=[];
        for(const a of offsets){
            const spare=group(root,"Spare camp axe");spare.setLocalEulerAngles(0,0,90);spare.setLocalPosition(a-.2,.89,3.19);holders.push(spare);
        }
        for(let i=0;i<count;i++){const p=group(root,"Camp axe");pieces.push(p);holders.push(p);}
        for(const h of holders)axes.node("Camp axe model").then(n=>{if(n&&h.parent)h.addChild(n);else n?.destroy();})
            .catch(err=>console.warn("Camp axe:",err));
    }else{
        const net=graphic("Painted net",1480,640,c=>{
            c.textAlign="center";c.textBaseline="middle";c.font="900 106px Georgia";
            for(const [start,end,n] of [[0,220,2],[220,1260,1],[1260,1480,2]]){
                for(const [top,bottom,value] of n===1?[[0,640,1]]:[[0,164,3],[164,476,2],[476,640,3]]){
                    c.fillStyle=["","#112c53","#167db2","#b94624"][value];c.fillRect(start,top,end-start,bottom-top);
                    c.strokeStyle="#ffdc87";c.lineWidth=9;c.strokeRect(start,top,end-start,bottom-top);
                    c.fillStyle="#fff5cf";c.fillText(value,(start+end)/2,(top+bottom)/2);
                }
            }
            c.fillStyle="#ffffff44";
            for(let i=0;i<1480;i+=24){c.fillRect(i,0,2,640);c.fillRect(0,i,1480,2);}
        });
        box(root,net,[0,1.64,-5.94],[7.4,3.2,.02]);
        box(root,metal,[0,.12,-5.59],[7.6,.14,.16]);
        const crest=graphic("Midway Athletic shield",384,512,c=>{
            c.fillStyle="#ffcb59";c.beginPath();c.moveTo(12,8);c.lineTo(372,8);c.lineTo(372,319);c.quadraticCurveTo(365,430,192,504);c.quadraticCurveTo(19,430,12,319);c.closePath();c.fill();
            c.clip();c.fillStyle="#102854";c.fillRect(25,23,334,400);
            c.fillStyle="#41bcf2";for(let j=0;j<3;j++)c.fillRect(64+99*j,180,56,230);
            c.textAlign="center";c.fillStyle="#fff2ca";c.font="900 94px Georgia";c.fillText("MAFC",192,139,303);
            c.font="bold 104px Georgia";c.fillText("★",192,333);
        });
        for(const s of [-1,1]){
            box(root,crest,[s*4.21,2.23,-5.72],[.8,1.1,.03]);
            box(root,crest,[s*4.18,3.77,3.58],[.96,1.28,.04]);
            // Flat on the side walls, the row above the poster row (midway-dress.js), clear of the visiting-game print, back face at x 4.62: 3.5 cm in
            // front of the terrace trim and under the batten plush (lowest 3.0).
            for(const zz of s<0?[-1.1,-3.7]:[.9,-3.7])box(root,crest,[s*4.6075,2.55,zz],[.62,.82,.025]).setLocalEulerAngles(0,-s*90,0);
        }
        const player=new Asset("Midway Athletic keeper","container",{url:keeperUrl,filename:"keeper.glb"});
        keeperReady=fetchModel(keeperUrl).then(blob=>new Promise((resolve,reject)=>{
            player.file={url:blob,filename:"keeper.glb"};
            player.once("error",reject);
            player.once("load",()=>{
                const model=player.resource.instantiateRenderEntity();
                carriage.addChild(model);
                // The roof shadows the goal. Keep the kit colours visible in the shade.
                const kit=model.findComponents("render")[0].meshInstances[0].material;
                kit.emissive.set(1,1,1);
                kit.emissiveVertexColor=true;
                kit.emissiveIntensity=.48;
                kit.update();
                head=model.findByName("Keeper head");
                for(const side of ["L","R"]){
                    limbs.push({sign:side==="L"?-1:1,arm:model.findByName("Keeper arm "+side),leg:model.findByName("Keeper leg "+side)});
                }
                resolve();
            });
            app.assets.add(player);
            app.assets.load(player);
        }));
        resources.push({destroy(){app.assets.remove(player);player.unload();}});
        const leather=graphic("Match ball",512,256,c=>{
            c.fillStyle="#fffbea";c.fillRect(0,0,512,256);c.fillStyle="#122137";
            for(let j=0;j<5;j++)for(let i=-1;i<6;i++){
                c.beginPath();
                for(let k=0;k<5;k++)c.lineTo(i*102.4+51*(j%2)+27*Math.cos(k*1.257),j*64+25*Math.sin(k*1.257));
                c.fill();
            }
        });
        for(const s of [-1,1])for(let j=0;j<4;j++)for(let i=0;i<4-j;i++)
            orb(root,leather,[s*3.94+(i-(3-j)/2)*.33,.2+j*.286,3.24],[.33,.33,.33]);
        for(const a of offsets)pieces.push(orb(root,leather,[a,.2,SPOT],[.32,.32,.32]));
        // Split-flap scoreboard over the crossbar (net top y 3.24): the round clock, goals scored (the multiplier)
        // and the score. It stands in front of the back-wall "Midway Athletic / Est. 1926" fascia and is wide enough to
        // hide that lettering from all three marks, so the club name rides on the board's own header instead.
        // Cards face the penalty marks; the plank's back sits 4 cm in front of the net.
        const brass=coat("Scoreboard brass","#c9a24a");
        board=group(root,"Goal scoreboard");board.setLocalPosition(0,3.93,-5.84);
        const W=6.6,H=1.06,PX=200,slots={time:-2.1,goals:0,score:2.05};
        const plank=graphic("Scoreboard plank",W*PX,H*PX,c=>{
            const at=(x,y)=>[W*PX/2+x*PX,H*PX/2-y*PX];
            c.fillStyle="#102854";c.fillRect(0,0,W*PX,H*PX);
            c.strokeStyle="#ffcb59";c.lineWidth=10;c.strokeRect(5,5,W*PX-10,H*PX-10);
            c.textAlign="center";c.textBaseline="middle";
            c.fillStyle="#ffcb59";c.font="900 44px Georgia";c.fillText("MIDWAY ATHLETIC  ·  EST. 1926",...at(0,.37));
            c.fillStyle="#fff2ca";c.font="900 30px Georgia";
            for(const [label,x] of [["TIME",slots.time],["GOALS  ×",slots.goals],["SCORE",slots.score]])c.fillText(label,...at(x,.15));
            c.fillStyle="#41bcf2";for(const sx of [-1,1])c.fillText("★",...at(sx*3.05,.37));
        });
        box(board,plank,[0,0,-.03],[W,H,.04]);
        const flip=(name,x,digits)=>mountFlipClock(app,board,group,solid,paint,brass,{at:[x,-.2,0],scale:.9,housing:"#14203d",name,digits});
        clocks={time:flip("Soccer round clock",slots.time),goals:flip("Soccer goals counter",slots.goals,2),score:flip("Soccer score counter",slots.score,4)};
        clocks.time.show(ROUND/1000);
        resources.push(...Object.values(clocks));
    }

    const loaded=Promise.all([boothReady,keeperReady]);
    const eye=new Vec3(),look=new Vec3(),stroke=new SkiStroke();
    let deadline=0,bulls=0,lane=1,state="idle",clock=0,score=0,thrown=0,hits=0,message="",flight=null,charging=false,power=0;
    // Soccer: base is the goal points painted on the net (1, 2 or 3 a goal); the score is base × goals scored.
    let base=0;
    const returns=new Map();   // soccer balls being lobbed back to their own mark after a kick
    // Soccer keeper (2026-12-15): his place on the line, sideways speed, dive (carriage offset, m) and jump.
    let kx=0,kv=0,kd=0,kl=0;
    let standX=x;   // where the camera is heading; soccer walks it from mark to mark between kicks
    function pick(px){
        lane=offsets.reduce((best,a,i)=>Math.abs(x-a-px)<Math.abs(x-offsets[best]-px)?i:best,0);
        eye.set(x-offsets[lane],1.68,counterZ);standX=eye.x;
        look.set(camp?eye.x:x,camp?1.92:1.1,z+6);
    }
    pick(x);
    // Soccer Punch: kicks rotate left to right through the three penalty marks, then start over.
    function toMark(i){lane=i;standX=x-offsets[i];}
    function reset(){
        state="idle";flight=null;bulls=score=thrown=hits=power=base=0;message="";charging=false;
        returns.clear();lastSecond=-1;
        pieces.forEach((p,i)=>{
            if(p.parent!==root)p.reparent(root);
            p.enabled=!camp;
            if(!camp){p.setLocalPosition(offsets[i],.2,SPOT);p.setLocalEulerAngles(0,0,0);}
        });
        if(clocks){clocks.time.show(ROUND/1000);clocks.goals.show(0);clocks.score.show(0);}
    }
    // After it comes to rest, a kicked ball is lobbed back over the keeper to its own mark, ready for its next turn.
    function lobBack(i){
        const p=pieces[i],from=p.getLocalPosition().clone();
        returns.set(i,{age:0,from,duration:1.1});
    }
    function returnTick(dt){
        for(const [i,r] of returns){
            r.age+=dt;
            const u=Math.min(1,r.age/r.duration),p=pieces[i];
            p.setLocalPosition(r.from.x+(offsets[i]-r.from.x)*u,r.from.y+(.2-r.from.y)*u+2.6*u*(1-u),r.from.z+(SPOT-r.from.z)*u);
            p.setLocalEulerAngles(360*u,0,0);
            if(u>=1)returns.delete(i);
        }
    }
    reset();
    // Before the kick he sets between the ball and the goal centre and bounces on his toes, eyes on the ball. After
    // it he waits out a reaction delay, then reads where the ball will cross the line by running its flight so far
    // straight on (so a bent kick fools his first read, and his read error shrinks as it comes), sprints across and
    // dives to arrive with it. A hit corner beats him; a slow or central kick does not.
    function keeperTick(dt,f,t){
        let want,top=1.6,ball;
        if(f&&!f.done){
            ball=f.at(t);
            const left=Math.max(0,f.duration-f.age),u=left/f.duration;
            if(f.age>=f.react){
                const px=f.x-f.bend*u*u+f.err*u,py=f.y+f.errY*u;
                if(!f.dove&&left<=.3){f.dove=true;f.diveAt=f.age;f.diveTo=clamp((px-kx)*.62,-.83,.83);f.liftTo=clamp((py-1.8)*.5,0,.42);}
                want=clamp(px-(f.dove?f.diveTo*1.2:0),-2.75,2.75);top=f.dove?1.2:3.4;
            }else want=kx;
            const g=f.dove?smooth((f.age-f.diveAt)/.26):0;
            kd=f.dove?f.diveTo*g:kd;kl=f.dove?f.liftTo*g:kl;
        }else{
            if(!f){const r=Math.max(0,1-dt*4);kd*=r;kl*=r;}
            ball=f?f.at(1):pieces[lane].getLocalPosition();
            want=f?kx:state==="playing"?offsets[lane]*.22+.28*Math.sin(clock*1.7):.9*Math.sin(clock*.9);
        }
        kv=clamp(kv+clamp((want-kx)*9-kv,-dt*22,dt*22),-top,top);kx+=kv*dt;
        const bounce=!f&&state==="playing"?.035*Math.abs(Math.sin(clock*5.2)):0;
        // Keep the entire silhouette inside the posts. Only the head turns in depth.
        kx=clamp(kx,-2.23-kd,2.23-kd);
        keeper.setLocalPosition(kx,.04,-5.42);
        carriage.setLocalPosition(kd,1.25+.24*Math.abs(kd)+kl+bounce,0);
        carriage.setLocalEulerAngles(0,0,-42*kd);
        const turn=Math.atan2(ball.x-kx-kd,Math.max(2,ball.z+5.42))*180/Math.PI;
        head?.setLocalEulerAngles(0,clamp(turn,-38,38),24*kd);
        for(const limb of limbs){
            const reach=limb.sign*kd;
            // Compensate for body roll on the reaching side and keep the glove below the bar.
            limb.angle=-10+Math.max(0,reach)*32+kl*32;
            limb.arm.setLocalEulerAngles(0,0,limb.sign*limb.angle);
            limb.leg.setLocalEulerAngles(0,0,-kd*22+kv*3*Math.sin(clock*14)*limb.sign);
        }
    }
    function tick(dt){
        clock+=dt;
        if(state==="playing"&&performance.now()>=deadline){charging=false;if(!flight){state="results";audio.sfx("buzzer");}}
        if(clocks){
            for(const c of Object.values(clocks))c.tick(Math.min(.1,dt));
            if(state==="playing"){
                const second=Math.max(0,Math.ceil((deadline-performance.now())/1000));
                clocks.time.show(second);
                if(second!==lastSecond){if(lastSecond>=0)audio.sfx("flip",{big:second%10===0||second===0});lastSecond=second;}
            }
        }
        if(!camp)returnTick(dt);
        if(camp && state==="playing"){
            const phase=clock*2.75+lane*1.7;
            if(Math.cos(phase)*Math.cos(phase-dt*2.75)<=0)audio.sfx("railStop",{vel:.6});
        }
        goals.forEach((g,i)=>g.setLocalPosition(offsets[i]+.51*Math.sin(clock*2.75+i*1.7),1.92,-6.56));
        const f=flight;
        if(f)f.age+=dt;
        const t=f?Math.min(1,f.age/f.duration):0;
        if(!camp)keeperTick(dt,f,t);
        if(!camp)eye.x+=(standX-eye.x)*Math.min(1,dt*5);
        if(charging)power=camp?stroke.power(performance.now()):kickStroke(performance.now()).power;
        if(!f)return;
        const p=f.piece;
        if(f.done){
            const u=Math.min(1,(f.age-f.duration)/.38);
            if(!camp)p.setLocalPosition(f.x,.2+(f.y-.2)*(1-u),f.end+u*(f.rebound?2:-.05));
            // A bad rotation strikes handle first and clatters down to the shavings at the foot of the round or wall.
            else if(f.off)p.setLocalPosition(f.x,f.y+(.08-f.y)*u*u,f.wallZ+.35*u);
            if(f.age>=f.duration+.46){
                // The kicked ball is lobbed back to its mark; the next kick is from the next mark along.
                flight=null;
                if(!camp){lobBack(lane);if(state==="playing"&&performance.now()<deadline)toMark((lane+1)%offsets.length);}
            }
            return;
        }
        const at=f.at(t);
        p.setLocalPosition(at.x,at.y,at.z);
        p.setLocalEulerAngles(-t*f.spin,0,0);
        if(t<1)return;
        f.done=true;
        let points=0;
        if(camp){
            const g=goals[lane],dx=f.x-offsets[lane]-.51*Math.sin((clock-f.age+f.duration)*2.75+lane*1.7),r=Math.hypot(dx,f.y-1.92);
            f.wallZ=r<=.6?-6.56:-7.19;
            if(f.off)p.setLocalEulerAngles(0,0,90);
            else if(r<=.6){
                points=Math.max(1,5-Math.floor(r/.12));
                p.reparent(g);p.setLocalPosition(dx,f.y-1.92,.008+(thrown%count)*.006);
            }else p.setLocalPosition(f.x,f.y,-7.19);
            message=points?"+"+points:f.off?"Handle first · bounced off":"Back wall";
        }else{
            // The keeper's body in the carriage frame: trunk and legs, outstretched arms, head.
            const a=kd*42*Math.PI/180,dx=f.x-kx-kd,dy=f.y-1.29-.24*Math.abs(kd)-kl;
            const lateral=dx*Math.cos(a)-dy*Math.sin(a),v=dx*Math.sin(a)+dy*Math.cos(a);
            const u=Math.abs(lateral);
            const glove=limbs.some(({sign,angle})=>{
                if(sign*lateral<0)return false;
                const arm=angle*Math.PI/180;
                const reach=clamp((u-.29)*Math.cos(arm)+(v-.34)*Math.sin(arm),0,.86);
                return Math.hypot(u-.29-reach*Math.cos(arm),v-.34-reach*Math.sin(arm))<.27;
            });
            f.saved=(u<.46&&v>-1.31&&v<.56)||glove||Math.hypot(u,v-.72)<.36;
            if(!f.saved&&Math.abs(f.x)<=3.53&&f.y>=.2&&f.y<=3.02)
                points=Math.abs(f.x)<2.6?1:Math.abs(f.y-1.64)>.78?3:2;
            message=points?"Goal +"+points:f.saved?"Saved":f.y>3.02&&Math.abs(f.x)<=3.7?"Over the bar":"Wide";
            f.rebound=!points;
        }
        if(camp&&points===5){
            const previous=Math.round(bulls*1.25);
            bulls++;
            const bonus=bulls>=3?Math.round(bulls*1.25)-(bulls===3?0:previous):0;
            points+=bonus;
            message="Bullseye! +"+points;
        }
        if(camp){score+=points;if(points)hits++;}
        else if(points){
            hits++;base+=points;score=base*hits;
            message="Goal +"+points+"  ·  "+base+" × "+hits+" = "+score;
            clocks?.goals.show(hits);clocks?.score.show(score);
        }
        if(camp)audio.sfx(f.off?"ballWood":"axeBite");
        else audio.sfx(points?"goalNet":f.saved?"gloveSave":"ballFloor");
        if(points)audio.sfx(points>=(camp?5:3)?"goldBell":"scorePop",{delay:.09});
    }
    // Average the forward sweep so a single fast mouse event cannot dominate.
    function kickStroke(time){
        const speed=stroke.sweepSpeed(time);
        const finish=stroke.finish(time);
        const slope=stroke.forwardSlope(time);
        const curl=finish.moving ? .6*slope+.4*clamp(finish.slope,-1,1) : slope;
        return {power:speed ? speedPower(speed) : 0,slope:curl};
    }
    // Once every model and prop is in: one draw per material, leaving the rounds, axes, balls, keeper and flip scoreboard that tick() moves.
    function still(){
        const moving=new Set([...goals,...pieces,keeper,...(board?[board]:[]),...(root.children.filter(e=>e.name==="Spare camp axe"))]);
        batchStatic(app,title+" static",[...root.children],e=>moving.has(e));
    }
    return {id,title,x,eye,look,counterZ,loaded,pick,tick,still,reach:4.96,fov:camp?27:48,
        get standX(){return eye.x;},get state(){return state;},
        leave:reset,start(){reset();deadline=performance.now()+ROUND;if(!camp)toMark(0);state="playing";audio.sfx("roundStart");},
        // Both are strokes. Axe Marks pulls the mouse down; Soccer Punch pushes it forward (up the screen) to kick,
        // and a sideways finish bends the ball.
        stroke:true,lockStrokeAim:true,green:camp?[.32,.79]:[.45,.78],
        charge(y,time,mx){
            if(state!=="playing"||flight||performance.now()>=deadline||Math.abs(eye.x-standX)>.06)return;
            charging=true;power=0;message="";
            stroke.begin(camp?-y:y,time,mx);
        },
        moveStroke(y,time,mx){if(charging)stroke.move(camp?-y:y,time,mx);},
        cancelCharge(){charging=false;power=0;},
        get charging(){return charging;},get power(){return power;},
        get powerLabel(){return camp?"Aim · pull down into green · release":"Kick · push forward into green · release";},
        release(origin,aim,ads,time){
            if(!charging)return;
            charging=false;
            const shot=camp?stroke.release(time):kickStroke(time);
            power=0;
            if(!shot.power){message=camp?"Pull down to throw":"Push the mouse forward to kick";return;}
            const end=camp?-6.56:-5.85,ratio=(z-end-origin.z)/(aim.z-origin.z);
            let sx=x-origin.x-(aim.x-origin.x)*ratio+(camp?clamp(shot.slope,-1,1)*.35:0);   // axe: a sideways drift in the pull nudges it, no more
            let sy=origin.y+(aim.y-origin.y)*ratio;
            const dx=sx-offsets[lane],distance=Math.hypot(11.21,dx,sy-1.68);
            const spin=camp?360*distance/11.21+(shot.power-.555)*180:680;
            const off=camp&&Math.abs(spin-360)>43;
            const piece=pieces[camp?thrown%count:lane];if(piece.parent!==root)piece.reparent(root);piece.enabled=true;thrown++;
            if(!camp)returns.delete(lane);
            // Soccer: a sideways finish to the push curls the ball that way, landing up to ~1.6 m off the aim. Past
            // the green the kick loses its shape: it climbs (over the bar at full power) and sprays. Short of the
            // green it is a slow roller the keeper walks across to.
            let bend=0,p=shot.power;
            if(!camp){
                const curl=clamp(shot.slope,-1.4,1.4),over=clamp((p-.78)/.22,0,1);
                sx+=curl*1.1+gauss()*.45*over;
                sy+=over*over*1.45;
                if(p<.45)sy=.2+(sy-.2)*p/.45;
                bend=curl*1.6;
            }
            const x0=offsets[lane],y0=camp?1.42:.2,z0=camp?3.55:SPOT;
            const duration=camp ? .62-.27*p : 1.04-.6*p;
            const loft=camp ? 3 : Math.min(1.1,4.905*duration**2)*Math.min(1,p/.45);
            flight={age:0,spin,off,piece,end,bend,x0,
                duration,
                react:.13+.07*Math.random(),err:gauss()*.5,errY:gauss()*.35,
                x:camp?offsets[lane]+clamp(dx,-1.14,1.14):clamp(sx,-4.5,4.5),
                // Every axe carries to the rounds at the height it was aimed; power only sets its turns (and so whether it sticks).
                y:clamp(camp?sy+(p-.56)*.25:sy,camp?.55:.15,camp?3:4.2),
                at(t){return {x:this.x0*(1-t)+this.x*t+this.bend*(t*t-t),y:y0*(1-t)+this.y*t+loft*t*(1-t),z:z0*(1-t)+this.end*t};}};
            audio.sfx(camp?"axeWhoosh":"bootKick",{vel:p});
        },
        get seconds(){return (deadline-performance.now())/1000;},get lane(){return lane;},
        get hud(){
            const left=Math.max(0,Math.ceil(this.seconds))+"s";
            if(camp)return score+" pts · "+bulls+" bulls · "+left+" · "+message;
            return score+" pts   ·   "+hits+" goals (×"+hits+")   ·   "+left+"    "+message;
        },
        get result(){return score+" pts · "+(camp?bulls+" bullseyes":hits+" goals · "+base+" goal points × "+hits);},
        get stats(){return {score,stats:camp?{hits,thrown,bulls}:{hits,thrown,base},extra:{prize:this.result}};},
        destroy(){root.destroy();app.assets.remove(asset);asset.unload();resources.forEach(r=>r.destroy());}
    };
}
