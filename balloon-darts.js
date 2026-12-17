import { BUFFER_DYNAMIC, ConeGeometry, Geometry, Mat4, Mesh, MeshInstance, Quat, SphereGeometry, Texture, Vec3, VertexBuffer, VertexFormat } from "playcanvas";

import { dressBalloonStall } from "./balloon-decor.js";
import { layout, dealWall, glancesOff, scorePop, prizeTickets, dullChance, confettiPerRound, penalty, confettiPoints, throwProfile, chargeSeconds } from "./balloon-wall.mjs";
export const dartX = -29;
const boardZ = -6.75;
const boardFace = -6.83, backdropFace = -7.33;   // pegboard front, yellow back wall
const floorY = .17;
const roundMilliseconds = 60_000;
const gravity = 9.8;

export function mountDarts(app, world, group, solid, finish, audio) {
    const booth = group(world, "Sky Pop balloon darts");
    booth.setLocalPosition(dartX, 0, 0);
    const paints = ["#ed4766","#ffb82c","#69d8ac","#428de3","#cf70bc","#eee3c6"].map((c,i)=>finish("Balloon "+i,c,.78));
    const black = finish("Black penalty balloon","#141217",.9);
    const wood = finish("Painted target board","#193f47");
    const brass = finish("Gold edging","#efb75a");
    solid(booth,"Brass board frame","box",brass,[0,2.65,-7.02],[7.16,3.28,.12]);
    solid(booth,"Balloon panel","box",wood,[0,2.65,-6.92],[7.00,3.12,.09]);
    const decor=dressBalloonStall(app,booth,group,solid,finish,brass);
    // Latex and knot in one mesh, drawn instanced: one draw call per colour however many balloons.
    // Instance matrices are booth-local: the engine multiplies them by the entity's world matrix.
    const device=app.graphicsDevice;
    const balloonMesh=(()=>{
        const sphere=new SphereGeometry({latitudeBands:14,longitudeBands:20}), knot=new ConeGeometry({heightSegments:1,capSegments:10});
        const g=new Geometry(), base=sphere.positions.length/3;
        const kp=[...knot.positions].map((v,i)=>i%3===0?v*.15:i%3===1?v*.15/1.16-.5:v*.15/.78);
        g.positions=[...sphere.positions,...kp];g.normals=[...sphere.normals,...knot.normals];g.uvs=[...sphere.uvs,...knot.uvs];
        g.indices=[...sphere.indices,...[...knot.indices].map(i=>i+base)];
        return Mesh.fromGeometry(device,g);
    })();
    const looks=[...paints,black].map(mat=>{
        const e=group(booth,"Balloons · "+mat.name);
        const mi=new MeshInstance(balloonMesh,mat);
        e.addComponent("render",{type:"asset"});e.render.meshInstances=[mi];
        const vb=new VertexBuffer(device,VertexFormat.getDefaultInstancingFormat(device),128,{usage:BUFFER_DYNAMIC});
        mi.setInstancing(vb);mi.instancingCount=0;mi.cull=false;
        return {mi,vb,data:new Float32Array(128*16)};
    });
    const targets=layout().map((t,i)=>({...t,up:true,look:(i*5+Math.floor(i/11)*3)%paints.length,
        matrix:new Mat4().setTRS(new Vec3(t.x,t.y,boardZ),Quat.IDENTITY,new Vec3(t.width,t.width*1.16,t.width*.78))}));
    // Rewrites every colour's instance list after a pop or a fresh wall.
    function redraw(){
        const counts=looks.map(()=>0);
        targets.forEach((t,i)=>{
            if(!t.up)return;
            const k=wall && wall.black.has(i)?paints.length:t.look, look=looks[k];
            look.data.set(t.matrix.data,counts[k]++*16);
        });
        looks.forEach((look,k)=>{look.vb.setData(look.data);look.mi.instancingCount=counts[k];});
    }

    const dart=group(world,"Flying carnival dart");
    solid(dart,"Shaft","box",brass,[0,0,0],[.017,.017,.21]);
    for(const angle of [45,-45]) solid(dart,"Flight","box",paints[0],[0,0,.09],[.084,.012,.08]).setLocalEulerAngles(0,0,angle);
    dart.enabled=false;
    // Every dart gets its own flight colour, kept when it sticks.
    const paintFins=(d,mat)=>{for(const f of d.children)if(f.name==="Flight")f.render.meshInstances[0].material=mat;};
    let fins=paints[0], lastFins=-1;
    // Darts in the air; each throw takes one from this pool.
    const airborne=[];
    const flyer=()=>{const d=dart.clone();world.addChild(d);return d;};
    const freeFlyers=[];

    // Darts left in the board or on the floor, recycled oldest first.
    const spent=[];
    function leaveDart(position,direction){
        let d=spent.length>=36?spent.shift():dart.clone();
        if(!d.parent)world.addChild(d);
        d.enabled=true;d.setPosition(position);d.lookAt(position.clone().add(direction));paintFins(d,fins);
        spent.push(d);return d;
    }
    const clearDarts=()=>{for(const d of spent)d.enabled=false;};

    // Paper tickets that fly out of ticket balloons.
    const sheet=document.createElement("canvas");sheet.width=256;sheet.height=128;
    const c=sheet.getContext("2d");
    c.fillStyle="#d8402c";c.fillRect(0,0,256,128);
    c.strokeStyle="#ffe7b8";c.lineWidth=5;c.setLineDash([10,6]);c.strokeRect(14,14,228,100);
    c.fillStyle="#ffe7b8";c.textAlign="center";c.font="bold 34px Georgia";c.fillText("ADMIT",128,58);c.fillText("ONE",128,96);
    c.fillStyle="#7a1d14";for(const x of [0,256])for(const y of [0,128]){c.beginPath();c.arc(x,y,16,0,Math.PI*2);c.fill();}
    const ticketTexture=new Texture(app.graphicsDevice,{name:"Prize ticket",mipmaps:true,srgb:true});ticketTexture.setSource(sheet);
    const ticketPaper=finish("Prize ticket paper","#ffffff",.2);ticketPaper.diffuseMap=ticketTexture;ticketPaper.update();

    // Short-lived flying bits: confetti, tickets and dull darts.
    const confetti=[...Array(96)].map((_,i)=>{
        const p=solid(world,"Confetti","box",paints[i%paints.length],[0,0,0],[.07,.004,.045]);p.enabled=false;return {entity:p};
    });
    const tickets=[...Array(6)].map(()=>{
        const p=solid(world,"Flying prize ticket","box",ticketPaper,[0,0,0],[.36,.18,.004]);p.enabled=false;return {entity:p};
    });
    const loose=[];   // bits in the air: {entity, v, spin, life, drag, onLand}
    const spread=(r)=>(Math.random()*2-1)*r;
    function launch(bit,from,v,life,drag){
        bit.entity.enabled=true;bit.entity.setPosition(from);
        bit.entity.setEulerAngles(Math.random()*360,Math.random()*360,Math.random()*360);
        loose.push({entity:bit.entity,v,spin:new Vec3(spread(720),spread(720),spread(720)),life,drag});
    }
    let nextConfetti=0;
    function burstConfetti(at){
        for(let i=0;i<48;i++){
            const bit=confetti[nextConfetti++%confetti.length];
            const dir=new Vec3(spread(1),Math.random()*1.2-.2,Math.random()*.8+.2).normalize();
            launch(bit,at,dir.mulScalar(2+Math.random()*3),1.6+Math.random()*.8,2.4);
        }
    }
    let nextTicket=0;
    function throwTickets(at,count){
        for(let i=0;i<count;i++){
            const bit=tickets[nextTicket++%tickets.length];
            launch(bit,at,new Vec3(spread(.9)+(i-(count-1)/2)*.6,3.4+Math.random(),2.2+Math.random()),2.2,.7);
        }
    }

    let state="idle",deadline,popped,score,streak,bestStreak=0,found,blackPops,dull,feedback,wall,confettiLeft,charging=false,power=0;
    redraw();
    function start(){
        audio.sfx("roundStart");
        state="playing";
        deadline=performance.now()+roundMilliseconds;
        popped=score=streak=bestStreak=found=blackPops=dull=0;confettiLeft=confettiPerRound;
        feedback="Aim high · hold LMB for power, release to throw";grounded();charging=false;power=0;
        refillWall();
    }
    function refillWall(){
        wall=dealWall(targets.length,Math.random,confettiLeft,targets.map(t=>t.size));
        confettiLeft=0;
        for(const t of targets)t.up=true;redraw();
        clearDarts();
    }
    // Hold LMB to fill the strength bar; the throw leaves on release.
    function charge(){if(state==="playing" && performance.now()<deadline){charging=true;power=0;}}
    function cancelCharge(){charging=false;power=0;}
    function release(eye,aim,focus){
        if(!charging)return;
        charging=false;
        if(state!=="playing" || performance.now()>=deadline){power=0;return;}
        const throwing=throwProfile(power);
        const ray=aim.clone().sub(eye);
        const end=ray.mulScalar((boardZ-eye.z)/ray.z).add(eye);
        // Release error is uniform over a disk, measured in metres at the board.
        const angle=Math.random()*Math.PI*2;
        const error=Math.sqrt(Math.random())*(.23-.095*focus)*throwing.errorScale;
        end.x+=Math.cos(angle)*error;
        end.y+=Math.sin(angle)*error-throwing.drop;
        // Too weak: it nose-dives onto the booth floor short of the board.
        if(throwing.short)end.set(end.x,floorY,boardZ+2.2+Math.random()*2.5);
        audio.sfx?.("dartFlutter",{vel:Math.min(1,power+.2)});
        const from=eye.clone().add(new Vec3(.18,-.22,-.45));
        const d=freeFlyers.pop()||flyer();d.enabled=true;d.setPosition(from);d.lookAt(end);
        let pick=Math.floor(Math.random()*(paints.length-1));if(pick>=lastFins)pick++;lastFins=pick;
        paintFins(d,paints[pick]);
        airborne.push({entity:d,from,end,time:0,seconds:throwing.seconds,rise:(.55+Math.random()*.18)*Math.min(1,.4+power),
            fins:paints[pick],dull:Math.random()<dullChance,dullPops:throwing.dullPops,short:throwing.short,zone:throwing.zone});
        power=0;
    }
    const grounded=()=>{for(const f of airborne){f.entity.enabled=false;freeFlyers.push(f.entity);}airborne.length=0;};
    // Sticks a dart in the pegboard, or the back wall when it sails past the board.
    function stick(p,direction){
        const local=p.x-dartX, onBoard=Math.abs(local)<3.58 && p.y>1.01 && p.y<4.29;
        const face=onBoard?boardFace:backdropFace, s=(face-p.z)/direction.z;
        const tip=p.clone().add(direction.clone().mulScalar(s));
        leaveDart(tip.sub(direction.clone().mulScalar(.085)),direction);
    }
    function land(flight,p,direction){
        fins=flight.fins;
        if(flight.short){
            feedback="Too weak! It fell short";streak=0;audio.dartImpact(false);
            const d=leaveDart(p.clone(),direction);d.setEulerAngles(0,Math.random()*360,90);return;
        }
        const wild=flight.zone==="red"?" (too hard)":"";
        const index=targets.findIndex(b=>b.up && Math.hypot((p.x-dartX-b.x)/(b.width*.5),(p.y-b.y)/(b.width*.58))<=1);
        if(index<0){feedback="Miss"+wild;streak=0;audio.dartImpact(false);audio.sfx?.("dartThunk",{delay:.03});stick(p,direction);return;}
        const b=targets[index];
        if(flight.dull && Math.random()>=flight.dullPops){
            dull++;audio.bounce();audio.sfx?.("rubberStretch");
            if(Math.random()<.5){
                // Bounces off the latex and drops to the booth floor.
                feedback="Dull dart! It bounced off";
                const d=leaveDart(p.clone(),direction);
                loose.push({entity:d,v:new Vec3(spread(.7),.8+Math.random()*.6,1.6+Math.random()*.8),spin:new Vec3(spread(900),spread(200),spread(900)),life:9,drag:0,dart:true});
            }else{
                // Skids round the balloon's edge and sticks in the board beside it.
                feedback="Dull dart! It slid off";
                const side=Math.sign(p.x-dartX-b.x)||1;
                const skid=new Vec3(dartX+b.x+side*(b.width*.5+.035),p.y-.06-Math.random()*.08,p.z);
                const tilted=direction.clone();tilted.x+=side*.35;tilted.normalize();
                stick(skid,tilted);
            }
            return;
        }
        // Small balloons blown tight shrug off a dart that is not near the middle.
        const offset=Math.hypot((p.x-dartX-b.x)/(b.width*.5),(p.y-b.y)/(b.width*.58));
        if(wall.tough.has(index) && glancesOff(offset,Math.random())){
            audio.bounce();audio.sfx?.("rubberStretch");feedback="Tough little one! It glanced off";
            const side=Math.sign(p.x-dartX-b.x)||1, tilted=direction.clone();tilted.x+=side*.45;tilted.normalize();
            stick(new Vec3(dartX+b.x+side*(b.width*.5+.03),p.y-.04,p.z),tilted);return;
        }
        b.up=false;redraw();
        const at=new Vec3(p.x,b.y,boardZ+.1);
        if(wall.black.has(index)){
            ({score,streak}=scorePop(score,streak,b.size,{black:true}));blackPops++;
            feedback="Black balloon! −"+penalty;
        }else{
            const bonus=wall.bonus.has(index), count=wall.tickets.get(index)||0, s=scorePop(score,streak,b.size,{bonus});
            ({score,streak}=s);popped++;found+=count;bestStreak=Math.max(bestStreak,streak);
            feedback=(flight.dull?"Dull dart, thrown hard enough! ":"")+"Pop! +"+(s.points-s.streakBonus)+(s.streakBonus?" · Streak +100":"")+(bonus?" · Confetti +"+confettiPoints+"!":"")+(count?" · "+count+(count>1?" tickets!":" ticket!"):"");
            if(bonus)burstConfetti(at);
            if(count)throwTickets(at,count);
            if(bonus||count){audio.celebrate();audio.sfx?.("bonusPing",{delay:.25});}
        }
        audio.dartImpact(true,b.size);
        if(b.size===2)audio.sfx?.("squeakPop",{delay:.01});
        audio.sfx?.("dartThunk",{delay:.05,vel:.5});
        stick(p,direction);
        if(!targets.some((t,i)=>t.up && !wall.black.has(i)))refillWall();
    }
    const spin=new Vec3();
    function tick(dt){
        dt=Math.min(dt,.05);
        for(let i=loose.length-1;i>=0;i--){
            const bit=loose[i], e=bit.entity;
            bit.life-=dt;
            bit.v.y-=gravity*(bit.dart?1:.35)*dt;
            bit.v.mulScalar(Math.max(0,1-bit.drag*dt));
            const p=e.getPosition().clone().add(bit.v.clone().mulScalar(dt));
            if(bit.dart && p.y<=floorY){
                // A bounced dart comes to rest on its side on the floor.
                p.y=floorY;e.setPosition(p);e.setEulerAngles(0,Math.random()*360,90);loose.splice(i,1);continue;
            }
            e.setPosition(p);
            spin.copy(bit.spin).mulScalar(dt);e.rotateLocal(spin.x,spin.y,spin.z);
            if(bit.life<=0 || p.y<floorY){if(!bit.dart)e.enabled=false;loose.splice(i,1);}
        }
        if(charging)power=Math.min(1,power+dt/chargeSeconds);
        for(let i=airborne.length-1;i>=0;i--){
            const flight=airborne[i], d=flight.entity;
            flight.time+=dt;
            const t=Math.min(1,flight.time/flight.seconds), p=new Vec3().lerp(flight.from,flight.end,t);
            p.y+=flight.rise*4*t*(1-t);
            d.setPosition(p);
            const tangent=flight.end.clone().sub(flight.from);
            tangent.y+=4*flight.rise*(1-2*t);
            d.lookAt(p.clone().add(tangent));
            if(t<1)continue;
            airborne.splice(i,1);d.enabled=false;freeFlyers.push(d);
            land(flight,p,tangent.normalize());
        }
        // A dart released before the buzzer still counts when it lands.
        if(state==="playing" && performance.now()>=deadline && !airborne.length){state="results";charging=false;power=0;}
        const left=state==="playing"?(deadline-performance.now())/1000:state==="results"?0:roundMilliseconds/1000;
        decor.tick(dt,left,state==="playing"&&left<10);
    }
    const reset=()=>{
        grounded();charging=false;power=0;clearDarts();
        for(const bit of loose)bit.entity.enabled=false;loose.length=0;
        wall=null;for(const t of targets)t.up=true;redraw();
    };
    const fmt=n=>n.toLocaleString("en-US");
    return {start,tick,charge,get stats(){return {score,tickets:prizeTickets(score)+found,stats:{popped,streak:bestStreak,black:blackPops,found}};},release,cancelCharge,get charging(){return charging;},get power(){return power;},matchCounter:decor.matchCounter,restyle:decor.restyle,get state(){return state;},
        get hud(){return [Math.max(0,Math.ceil((deadline-performance.now())/1000))+"s",popped+" popped",fmt(score)+" pts",found+" tickets found",feedback].join("  ·  ");},
        get result(){
            const tier=prizeTickets(score);
            return "Time up · "+popped+" popped"+(blackPops?" · "+blackPops+" black":"")+" · "+fmt(score)+" pts · "+tier+" prize tickets + "+found+" found = "+(tier+found)+" tickets";
        },
        leave(){state="idle";reset();},
        destroy(){decor.destroy();booth.destroy();dart.destroy();for(const d of [...airborne.map(f=>f.entity),...freeFlyers])d.destroy();for(const d of spent)d.destroy();
            for(const b of [...confetti,...tickets])b.entity.destroy();ticketTexture.destroy();
            for(const m of [...paints,black,wood,brass,ticketPaper])m.destroy();}};
}
