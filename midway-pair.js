import {Vec3} from "playcanvas";
import { batchStatic } from "./static-batch.js";
import {STADIUM} from "./football-pass.mjs";
import {dressShop} from "./stadium-shops.js";
import {tilt,slope,run,deckY,patterns,slide} from "./drop-zone.mjs";
import {signs,insideSign,roadArt} from "./road-art.js";

const offsets=[-3,0,3];
export function mountMidwayPair(app,world,group,solid,paint,fetchModel,audio,wheel){
    const id=wheel?"backroad":"bombsaway", title=wheel?"Backroad Plinking":"Bombs Away";
    const x=wheel?-19.9:-9.6,root=group(world,title);
    root.setLocalPosition(x,0,STADIUM.z);
    const shop=dressShop(app,root,id,group,solid,paint,fetchModel);
    const trim=paint("Industrial frame",wheel?"#c98d39":"#7f8863");
    const red=paint("Canvas","#b83826"),dark=paint("Wells","#090c0b");
    const centerZ=-3.55,flightTime=.86,releaseZ=3.9-centerZ;
    const plates=[[],[],[]],wheels=[],bags=[],faces=new Map();
    function sign(parent,j,pos,size){
        const label=signs[j];
        if(!faces.has(label)){
            const first=shop.art(label,512,512,pos,[size,size,.008],c=>roadArt(c,j),.45,parent);
            const m=first.render.material;
            m.opacityMap=m.diffuseMap;m.opacityMapChannel="a";m.alphaTest=.5;m.update();
            faces.set(label,m);return first;
        }
        return solid(parent,label,"box",faces.get(label),pos,[size,size,.008]);
    }
    if(wheel){
        for(const side of [-1,1])for(let j=0;j<3;j++){
            const post=group(root,"County marker");post.setLocalPosition(side*4.22,0,2.39-2.45*j);
            post.setLocalEulerAngles(0,-side*36,side*(j-1)*5);
            solid(post,"Post","box",trim,[0,1,0],[.076,2,.08]);
            sign(post,j+(side>0?1:0),[0,2,.06],1.02);
        }
        for(const side of [-1,1])sign(root,0,[side*4.065,2.452,4.264],.49);
    }
    offsets.forEach((at,i)=>{
        if(wheel){
            const hub=group(root,"Wheel "+(i+1));hub.setLocalPosition(at,2.26,-3.2);wheels.push(hub);
            solid(hub,"Axle","sphere",trim,[0,0,0],[.26,.26,.25]);
            for(let j=0;j<8;j++){
                const arm=group(hub,"Spoke "+(j+1));arm.setLocalEulerAngles(0,0,j*45);
                solid(arm,"Rigid arm","box",trim,[0,.53,0],[.08,1.06,.09]);
                const plate=group(arm,"Turning target "+(j+1));
                plate.setLocalPosition(0,1.04,.31);plates[i].push(plate);
                sign(plate,j,[0,0,.005],.6);
                sign(plate,j,[0,0,-.005],.6).setLocalEulerAngles(0,180,0);
            }
        }else{
            const deck=group(root,"Drop zone "+(i+1));
            deck.setLocalPosition(at,deckY,centerZ);deck.setLocalEulerAngles(tilt-90,0,0);
            const face=shop.art("Perforated flight deck",840,1440,[0,0,0],[2.8,4.8,.015],c=>{
                c.fillStyle="#536043";c.fillRect(0,0,840,1440);
                for(let j=0;j<200;j++){
                    c.fillStyle=["#31392166","#a7996155","#21291c44"][j%3];
                    c.beginPath();c.ellipse(j*317%840,j*j*123%1440,40+j%90,18+j%26,j,0,7);c.fill();
                }
                c.strokeStyle="#f4c353";c.lineWidth=8;c.strokeRect(10,10,820,1420);
                c.textAlign="center";c.textBaseline="middle";c.font="900 48px Arial";
                for(const h of patterns[i]){
                    const px=420+h.x*300,py=720+h.z*300,r=h.r*300;
                    c.fillStyle=h.value>=40?"#ffbc42":h.value>=25?"#f6efd3":"#acd3ba";
                    c.beginPath();c.arc(px,py,r+5,0,7);c.fill();
                    c.save();c.translate(px,py-r-24);c.scale(.79,1.05);
                    c.strokeStyle="#181e15";c.lineWidth=9;c.strokeText(h.value,0,0);c.fillText(h.value,0,0);c.restore();
                    c.save();c.beginPath();c.arc(px,py,r,0,7);c.clip();c.clearRect(0,0,840,1440);c.restore();
                }
            },.48,deck);
            const m=face.render.material;m.opacityMap=m.diffuseMap;m.opacityMapChannel="a";m.alphaTest=.5;m.update();
            solid(deck,"Recessed wells","box",dark,[0,0,-.072],[2.8,4.8,.055]);
            for(const side of [-1,1]){
                solid(deck,"Runner","box",trim,[side*1.38,0,-.06],[.053,4.8,.15]);
                solid(root,"Trestle","box",trim,[at+side*1.3,.61,centerZ-2.19],[.11,1.1,.11]);
            }
            const bag=group(root,"Beanbag");
            solid(bag,"Canvas","box",red,[0,0,0],[.19,.047,.19]);
            solid(bag,"Filling","sphere",red,[0,0,0],[.217,.097,.217]);
            bags.push(bag);bag.enabled=false;
        }
    });
    const eye=new Vec3(),look=new Vec3();
    const MAG=20;   // BBs per load: a magazine holds 20 shots, then the gun reloads
    let spin=0,lane=1,state="idle",score=0,hits=0,thrown=0,bulls=0,ammo=MAG,mode=0,deadline=0,reloadEnd=0,angle=0,charging=false,power=0,chargeAt=0,flight=null,message="";
    function pick(px){lane=offsets.reduce((a,b,i)=>Math.abs(x+b-px)<Math.abs(x+offsets[a]-px)?i:a,0);
        eye.set(x+offsets[lane],wheel?1.72:2.95,STADIUM.counterZ);look.set(eye.x,wheel?2.26:deckY,STADIUM.z+(wheel?-3.2:centerZ));}
    pick(x);
    function leave(){state="idle";score=hits=thrown=bulls=spin=angle=reloadEnd=0;ammo=MAG;charging=false;power=0;flight=null;message="";bags.forEach(b=>b.enabled=false);}
    function reload(){if(state==="playing"&&ammo<MAG&&!reloadEnd){reloadEnd=performance.now()+1100;audio.sfx("reloadClicks");}}
    // Once every model and prop is in: one draw per material, leaving the turning wheels and the beanbags.
    const still=()=>{const moving=new Set([...wheels,...bags]);batchStatic(app,title+" static",[...root.children],e=>moving.has(e));
        // Each wheel's arms merge under the wheel, and each spinning target's sign faces under the target.
        const spinning=new Set(plates.flat());
        for(const hub of wheels)batchStatic(app,"Wheel static",[...hub.children],e=>spinning.has(e));
        for(const plate of spinning)batchStatic(app,"Target static",[...plate.children]);};
    const game={id,title,x,eye,look,pick,still,loaded:shop.loaded,reach:4.95,fov:wheel?35:28,counterZ:STADIUM.counterZ,
        get standX(){return eye.x;},get state(){return state;},get mode(){return mode;},setMode(m){mode=m;},reload,
        leave,start(){leave();state="playing";deadline=performance.now()+60000;audio.sfx("roundStart");},
        fire(origin,dir){
            if(state!=="playing"||performance.now()>=deadline||reloadEnd||!ammo)return;
            ammo--;thrown++;if(!ammo)reload();
            
            for(const plate of plates[lane]){
                const normal=plate.forward, center=plate.getPosition();
                const incidence=normal.dot(dir);
                if(Math.abs(incidence)<.20)continue;
                const t=center.clone().sub(origin).dot(normal)/incidence;
                if(t<=0)continue;
                const hit=origin.clone().add(dir.clone().mulScalar(t));
                const d=hit.distance(center);
                const local=plate.getWorldTransform().clone().invert().transformPoint(hit);
                if(!insideSign(plates[lane].indexOf(plate),local.x,local.y))continue;
                const points=d<=.095?50:d<=.205?20:5;
                audio.sfx(points===50?"goldBell":points===20?"ringBrass":"rimTock");
                score+=points;hits++;if(points===50)bulls++;message="+"+points;return hit;
            }
            return null;
        },
        charge(){if(!wheel&&state==="playing"&&!flight&&!charging){charging=true;chargeAt=performance.now();power=0;}},
        cancelCharge(){charging=false;power=0;},get charging(){return charging;},get power(){return power;},
        release(origin,aim){
            if(!charging)return;charging=false;thrown++;
            const grade=slope/run;
            const ratio=(deckY-origin.y-grade*(origin.z-STADIUM.z-centerZ))/
                Math.min(-.001,aim.y-origin.y+grade*(aim.z-origin.z));
            const clamp=v=>Math.max(-8,Math.min(8,v));
            const dx=clamp(origin.x+(aim.x-origin.x)*ratio-eye.x);
            const dz=clamp(origin.z+(aim.z-origin.z)*ratio-STADIUM.z-centerZ)/run+(0.55-power)*2;
            // Carry horizontal impact velocity through touchdown in both axes.
            const carry=.47/flightTime;
            flight={age:0,dx,dz,sx:0,sz:releaseZ,spin:0,turn:0,vx:dx*carry,vz:(dz-releaseZ)*carry,sliding:false};
            bags[lane].enabled=true;audio.sfx("throw");power=0;
        },
        tick(dt){
            if(state!=="playing")return;
            if(wheel){
                const tooth=Math.floor(angle/12);
                const now=performance.now();angle+=dt*26*1.15**bulls;spin+=dt*26*1.05**bulls;wheels[lane].setLocalEulerAngles(0,0,angle);
                if(Math.floor(angle/12)!==tooth)audio.sfx("railRoll",{vel:.55,pitch:.8});
                plates[lane].forEach((plate,j)=>plate.setLocalEulerAngles(0,(spin*(1.55+j*.08)+j*37)%360,0));
                if(reloadEnd&&now>=reloadEnd){ammo=MAG;reloadEnd=0;}
                if(now>=deadline)state="results";return;
            }
            if(performance.now()>=deadline){charging=false;if(!flight){state="results";return;}}
            if(charging)power=1-Math.abs(1-((performance.now()-chargeAt)/850)%2);
            if(!flight)return;
            const f=flight;f.age+=dt;
            const t=Math.min(1,f.age/flightTime);
            if(!f.sliding){f.sx=f.dx*t;f.sz=releaseZ*(1-t)+f.dz*t;}
            const bag=bags[lane];
            if(t===1&&!f.sliding){audio.sfx("bagLand");f.sliding=true;f.direct=patterns[lane].some(h=>Math.hypot(f.sx-h.x,f.sz-h.z)<h.r-.043);}
            const rim=f.rim;
            const points=f.sliding?slide(f,patterns[lane],Math.min(dt,f.age-flightTime)):null;
            if(f.sliding && points===null && !f.scraped){audio.sfx("bagSlide",{delay:.04});f.scraped=true;}
            if(f.rim!==rim)audio.sfx("rimTock",{pitch:.74});
            if(points)audio.sfx("bagLand",{pitch:.65,delay:.13});
            const y=(1-t)*1.48+t*(deckY+.054-slope*(f.sliding?f.sz:f.dz))+Math.sin(t*Math.PI)*1.05;
            bag.setLocalPosition(offsets[lane]+f.sx,y,centerZ+(f.sliding?f.sz*run:releaseZ*(1-t)+f.dz*run*t));
            bag.setLocalEulerAngles(tilt*t,f.turn,0);
            if(points){const earned=Math.round(points*(f.direct?1.25:1));score+=earned;hits++;message=(f.direct?"Direct! +":"+")+earned;audio.sfx("scorePop");}
            else if(points===0)message="Miss";
            if(points!==null){bags[lane].enabled=false;flight=null;if(performance.now()>=deadline)state="results";}
        },
        get seconds(){return (deadline-performance.now())/1000;},get lane(){return lane;},
        get hud(){return score+" points · "+Math.max(0,Math.ceil(this.seconds))+"s · "+(wheel?(reloadEnd?"Reloading":ammo+" BBs"):thrown+" bags")+" · "+message;},
        get result(){return score+" points · "+hits+" hits in "+thrown+" attempts";},
        get stats(){return {score,stats:{hits,thrown},extra:{prize:this.result}};},
        destroy(){root.destroy();shop.destroy();[trim,dark,red].forEach(m=>m.destroy());}
    };
    return game;
}


