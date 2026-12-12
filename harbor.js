import { Asset, Vec3 } from "playcanvas";
import { batchStatic } from "./static-batch.js";
import { instanceRenders } from "./instance-draw.js";
import {dressBooth,BOOTHS} from "./midway-dress.js";
import duckUrl from "./models/duckpin.glb?url";
import seaUrl from "./models/broadside.glb?url";
import {card,rack,advance,HEAD} from "./duckpin.mjs";

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function mountHarbor(app,world,group,solid,paint,fetchModel,audio,duck){
    const x=duck?-19.3:-9,z=62.55, counterZ=z-4.65;
    const title=duck?"What The Duck?":"Broadside",id=duck?"duckpin":"broadside";
    const root=group(world,title), resources=[];
    root.setLocalPosition(x,0,z);
    root.setLocalEulerAngles(0,180,0);
    // Midway Two finishing: slats, inlays, posters, prize battens and bunting (midway-dress.js).
    resources.push(dressBooth(app,root,BOOTHS[id],fetchModel));
    const url=duck?duckUrl:seaUrl,filename=duck?"duckpin.glb":"broadside.glb";
    const asset=new Asset(title,"container",{url,filename});
    const loaded=fetchModel(url).then(blob=>new Promise((resolve,reject)=>{
        asset.file={url:blob,filename};
        asset.once("error",reject);
        asset.once("load",()=>{
            const model=asset.resource.instantiateRenderEntity();
            root.addChild(model);
            // Broadside's plain life rings give way to the modelled rings and anchors on its counter front (midway2-props.glb).
            if(!duck)for(const e of model.find(n=>n.name==="Life ring"))e.enabled=false;
            // Fill under the canopy without adding lights to the entire avenue.
            const finishes=new Set(model.findComponents("render").flatMap(r=>r.meshInstances.map(mi=>mi.material)));
            for(const m of finishes){
                if(m.emissiveMap||m.emissive.r+m.emissive.g+m.emissive.b>0)continue;
                m.emissive.copy(m.diffuse);
                m.emissiveMap=m.diffuseMap;
                m.emissiveIntensity=.27;
                m.update();
            }
            if(!duck)fitFleet(model);
            resolve();
        });
        app.assets.add(asset);app.assets.load(asset);
    }));
    function coat(name,color){
        const m=paint(name,color);m.emissive.copy(m.diffuse);m.emissiveIntensity=.37;m.update();resources.push(m);return m;
    }
    const white=coat("Porcelain","#fff9d7"),red=coat("Cherry","#ca282d"),blue=coat("Cobalt","#2475cc"),
        ink=coat("Pitch","#141528"),gold=coat("Gilt","#ffb021");
    const box=(p,m,...args)=>solid(p,m.name,"box",m,args.slice(0,3),args.slice(3));
    const orb=(p,m,...args)=>solid(p,m.name,"sphere",m,args.slice(0,3),args.slice(3));
    const eye=new Vec3(),look=new Vec3(),views=[],fleet=[];
    const ball=orb(root,duck?red:ink,0,0,0,.125,.125,.125);
    let lane=0,state,projectile,score,hits,ships,rolls,thrown,charging,power,pins,cycle,clock=0,message;
    // Broadside's aim circle swells and shrinks at random. Its radius is how far the shot can stray, as a slope
    // (metres off per metre out), so the circle on screen covers exactly where the ball can go.
    const SPREAD_MIN=.004,SPREAD_MAX=.03;
    let wobble=.5,wobbleGoal=.5,wobbleWait=0;
    const spread=()=>duck?0:SPREAD_MIN+(SPREAD_MAX-SPREAD_MIN)*wobble;
    function pick(px){
        lane=duck?clamp(Math.round((x-px)/1.85),-2,2)*1.85:0;
        eye.set(x-lane,duck?1.24:2.57,counterZ);
        look.set(eye.x,duck?1.42:1.72,z+(duck?HEAD:3.6));
    }
    if(duck){
        for(let l=-2;l<=2;l++){
            const set=[];
            for(const p of rack()){
                const g=group(root,"Duckpin");
                orb(g,white,0,.074,0,.1048,.146,.1048);
                orb(g,white,0,.204,0,.066,.0746,.066);
                solid(g,"Neck","cylinder",white,[0,.15,0],[.046,.081,.046]);
                solid(g,"Band","cylinder",red,[0,.154,0],[.048,.022,.048]);
                const cup=solid(root,"Guide","cylinder",gold,[l*1.85+p.x,.896,-p.d],[.124,.045,.124]);
                const cord=box(root,white,l*1.85+p.x,.67,-p.d,.003,.45,.003);
                g.setLocalPosition(l*1.85+p.x,.2,-p.d);
                set.push({g,cord,cup});
            }
            views.push(set);
        }
    }else{
        for(let row=0;row<3;row++)for(let i=0;i<2;i++){
            const g=group(root,"Packet ship"),holes=[];
            for(let j=0;j<3;j++){
                const h=group(g,"Impact");
                orb(h,gold,0,0,0,.211,.211,.024);orb(h,ink,0,0,.014,.18,.18,.024);
                holes.push(h);
            }
            fleet.push({g,row,holes,d:1.36+2.37*row,y:.83+1.14*row,phase:row*1.93,track:i});
        }
    }
    let cannon,wick,flash,sparks=[],kick=0;
    const burn=.55;
    function fitFleet(model){
        // Collect each material group from the Blender export into one moving prop.
        function prop(prefix){
            const pivot=group(root,prefix+" pivot");
            // Quantized exports keep the mesh on a child of the named transform.
            for(const node of model.find(e=>e.name.startsWith(prefix)))node.reparent(pivot);
            if(!pivot.children.length)throw Error("Missing scenery "+prefix);
            return pivot;
        }
        for(let row=0;row<3;row++){
            const original=prop("Galleon"+row);
            for(const ship of fleet.filter(s=>s.row===row)){
                const copy=original.clone();
                ship.g.addChild(copy);
                if(row===1)copy.setLocalScale(-1,1,1);
            }
            original.destroy();
        }
        cannon=prop("Thunder");
        cannon.setLocalPosition(0,1.31,2.53);
        for(const side of [-1,1]){
            const copy=cannon.clone();root.addChild(copy);
            copy.setLocalPosition(side*2.85,1.31,2.53);
            copy.setLocalEulerAngles(9,side*12,0);
        }
        wick=solid(cannon,"Braided wick","cylinder",gold,[0,.23,.2],[.018,.15,.018]);
        const fire=coat("Ember","#ff9d21");fire.emissiveIntensity=5;fire.update();
        sparks=Array.from({length:16},()=>orb(cannon,fire,0,0,0,.009,.009,.009));
        flash=orb(cannon,fire,0,0,-.88,.46,.46,.41);
        animateCannon(0);
    }
    function aimCannon(dx,dy){
        cannon?.setLocalEulerAngles(Math.atan2(dy,Math.hypot(1,dx))*180/Math.PI,-Math.atan(dx)*180/Math.PI,0);
    }
    function animateCannon(dt){
        if(!cannon)return;
        const f=(projectile?.fuse||0)/burn;
        kick=Math.max(0,kick-dt*3.6);
        cannon.setLocalPosition(0,1.31,2.53+.105*kick);
        flash.enabled=kick>.76;
        const len=.15*(f||1);
        wick.enabled=!projectile||f>0;
        wick.setLocalEulerAngles(0,0,-32);
        wick.setLocalPosition(.085+.265*len,.16+.424*len,.24);
        wick.setLocalScale(.015,len,.015);
        sparks.forEach((s,i)=>{
            s.enabled=f>0;
            if(!f)return;
            const t=(clock*8+i*.377)%1;
            s.setLocalPosition(.085+.53*len+.12*t*Math.cos(i*9),.16+.848*len+.21*t-.11*t*t,.24+.075*t*Math.sin(i*9));
            const r=.019*(1-t);
            s.setLocalScale(r,r,r);
        });
    }
    const hull=[[-.86,.27],[-.8,-.06],[-.65,-.212],[-.42,-.26],[.46,-.26],[.71,-.13],[.94,.18],[.55,.135],[.45,.08],[-.37,.08],[-.53,.27]];
    function onHull(x,y){
        let inside=false;
        for(let i=0,j=hull.length-1;i<hull.length;j=i++){
            const [a,b]=hull[i],[c,d]=hull[j];
            if((b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b))inside=!inside;
        }
        return inside;
    }
    function clearShip(s){
        s.sink=0;s.damage=[];s.g.enabled=true;
        s.holes.forEach(h=>h.enabled=false);
    }
    function reset(){
        state="idle";charging=ball.enabled=false;message="";
        score=hits=ships=thrown=power=cycle=0;projectile=null;rolls=[];pins=rack();
        fleet.forEach(clearShip);
        kick=0;aimCannon(0,.12);animateCannon(0);
        if(duck)drawPins();
    }
    function drawPins(){
        const full=cycle>0&&(card(rolls).fresh||card(rolls).done);
        const home=rack();
        pins.forEach((p,i)=>{
            const {g,cord,cup}=views[lane/1.85+2][i];
            const lift=cycle>0&&(p.down||full)?clamp((1-cycle)*3,0,1):0;
            const rise=full?Math.min(lift,cycle*3):lift;
            const xx=lane+p.x+(home[i].x-p.x)*lift,zz=-p.d+(p.d-home[i].d)*lift;
            const yy=.2+.645*(p.removed&&full?Math.min(1,cycle*3):rise);
            g.enabled=cord.enabled=!p.removed||full;
            g.setLocalPosition(xx,yy+(p.down?.052*(1-lift):0),zz);
            g.setLocalEulerAngles(p.down?-90*(1-lift):0,0,0);
            const top=cup.getLocalPosition(),head=g.getLocalPosition().clone();
            g.getLocalRotation().transformVector(new Vec3(0,.23,0),head).add(g.getLocalPosition());
            const delta=top.clone().sub(head),length=delta.length();
            cord.setLocalPosition(head.add(top).mulScalar(.5));
            cord.setLocalScale(.003,length,.003);
            cord.setLocalEulerAngles(Math.atan2(delta.z,delta.y)*180/Math.PI,0,-Math.atan2(delta.x,Math.hypot(delta.y,delta.z))*180/Math.PI);
        });
    }
    function pinContact(ballHit,speed){
        audio.sfx(ballHit?"duckImpact":"duckClack",{vel:clamp(speed/(ballHit?8:4),.32,1.15),pitch:.92+Math.random()*.16});
    }
    function roll(dt){
        const b=projectile;
        b.time+=dt;
        const wasGutter=b.gutter;
        advance(b.bodies,dt,pinContact);
        if(!wasGutter&&b.gutter)audio.sfx("duckGutter",{dur:(HEAD+1.33-b.d)/Math.max(2,b.w)});
        for(const p of pins){
            if(p.down&&!p.sounded){
                p.sounded=true;
                audio.sfx("duckFall",{vel:clamp(Math.hypot(p.v,p.w)/4,.45,1)});
            }
        }
        if(!b.pit&&b.d>=HEAD+1.33){
            b.pit=true;
            audio.sfx("duckPit");
        }
        ball.setLocalPosition(lane+b.x,b.gutter?.164:.2625,-b.d);
        ball.enabled=b.d<HEAD+1.33;
        const follow=clamp(b.d-.55,0,HEAD-1.2);
        eye.set(x-lane,1.24-.048*follow,counterZ+follow*1.15);
        look.y=1.42-1.13*follow/(HEAD-1.2);
        if(b.d<HEAD+1.7&&b.time<2.8)return;
        b.settle+=dt;
        if(b.settle<.65)return;
        const n=pins.filter(p=>p.down&&!p.removed).length;
        rolls.push(n);
        const c=card(rolls);
        score=c.score*10;
        message=b.gutter?"Gutter":n===10?"Strike!":n+" down";
        if(n||c.fresh||c.done)audio.sfx("duckLift");
        audio.sfx("duckReturn");
        if(n===10)audio.sfx("goldBell",{delay:.17});
        cycle=1;projectile=null;ball.enabled=false;
    }
    function sail(dt){
        for(const s of fleet){
            // Two synchronized carriages per rail reverse before the side walls.
            const phase=(clock*(.77+.28*s.row)+s.phase)%9.64;
            const travel=2.41-Math.abs(phase-4.82);
            s.x=(s.row===1?-1:1)*(travel+(s.track?1.18:-1.18));
            if(s.sink){
                s.sink+=dt;
                if(s.sink>1)s.g.enabled=false;
                if(s.sink>2.15)clearShip(s);
            }
            s.g.setLocalPosition(s.x,s.y-Math.min(1,s.sink)*1.38,-s.d);
            s.g.setLocalEulerAngles(0,0,-Math.min(1,s.sink)*43);
            if(!s.sink)s.g.enabled=true;
        }
        const b=projectile;
        if(!b)return;
        if(b.fuse>0){
            const remaining=b.fuse;
            b.fuse=Math.max(0,remaining-dt);
            if(b.fuse)return;
            audio.sfx("broadsideBoom");kick=1;ball.enabled=true;message="";
            dt-=remaining;
        }
        const old=b.d;
        b.time+=dt;b.d+=dt*b.speed;
        const position=d=>[b.dx*(d+2.53),1.31+b.dy*(d+2.53)-4.905*((d+2.53)/b.speed)**2];
        const [xx,yy]=position(b.d);
        ball.setLocalPosition(xx,yy,-b.d);
        for(const s of fleet){
            if(s.sink||old>=s.d||b.d<s.d)continue;
            const [u,v]=position(s.d),a=u-s.x,h=v-s.y;
            if(!onHull(s.row===1?-a:a,h)||s.damage.some(([m,n])=>Math.hypot(m-a,n-h)<.09))continue;
            const hole=s.holes[s.damage.length];
            hole.enabled=true;hole.setLocalPosition(a,h,.079);
            s.damage.push([a,h]);hits++;
            let points=50;
            if(s.damage.length===3){s.sink=.001;ships++;points+=(s.row+1)*100;}
            score+=points;message=(s.sink?"Sunk +":"Hit +")+points;
            audio.sfx(s.sink?"goldBell":"scorePop");
            projectile=null;break;
        }
        if(b.d>7||yy<0||Math.abs(xx)>4.72){projectile=null;if(!message)message="Miss";}
        if(!projectile){ball.enabled=false;if(thrown===18)state="results";}
    }
    pick(x);reset();
    function tick(dt){
        clock+=dt;
        if(charging)power=Math.min(1,power+dt*1.12);
        if(!duck){
            wobbleWait-=dt;
            if(wobbleWait<=0){wobbleGoal=Math.random();wobbleWait=.22+Math.random()*.4;}
            wobble+=(wobbleGoal-wobble)*Math.min(1,dt*7);
            sail(dt);animateCannon(dt);return;
        }
        if(projectile){
            const steps=Math.ceil(dt*240);
            for(let j=0;j<steps&&projectile;j++)roll(dt/steps);
            drawPins();
        }else if(cycle){
            const previous=cycle;
            cycle=Math.max(0,cycle-dt*1.18);
            if(previous>1/3&&cycle<=1/3){
                const c=card(rolls);
                if(c.fresh||c.done)audio.sfx("duckSet");
            }
            if(!cycle){
                const c=card(rolls);
                if(c.fresh||c.done)pins=rack();
                else for(const p of pins){
                    if(p.down)p.removed=p.out=true;
                    p.v=p.w=0;
                }
                pick(x-lane);
                if(c.done)state="results";
            }
            drawPins();
        }
    }
    // Once every model and prop is in: one draw per material for the booth, the pins, ships, cords, ball and aimed cannon left
    // alone since tick() moves or hides them. Each duckpin's four parts become two (porcelain and band) under its own group.
    function still(){
        const moving=new Set([ball,cannon,...views.flat().flatMap(p=>[p.g,p.cord]),...fleet.map(s=>s.g)]);
        batchStatic(app,title+" static",[...root.children],e=>moving.has(e));
        for(const {g} of views.flat())batchStatic(app,"Duckpin static",[...g.children]);
        // Fifty pins of one shape and their cords: drawn as copies, two calls for the pins and one for the
        // cords, while drawPins() still moves and hides each pin and cord on its own.
        if(duck)instanceRenders(app,"Duckpins",root,views.flat().flatMap(({g,cord})=>[...g.children,cord]),{sameShape:true});
        // Each ship's hull and rigging merge under the ship; the impact holes stay apart since hits show them one by one.
        for(const {g,holes} of fleet){const shown=new Set(holes);batchStatic(app,"Ship static",[...g.children],e=>shown.has(e));}
    }
    return {id,title,x,eye,look,counterZ,loaded,pick,tick,still,reach:4.96,fov:duck?33:46,
        get standX(){return eye.x;},get state(){return state;},
        leave(){reset();pick(x-lane);},start(){reset();state="playing";audio.sfx("roundStart");},
        charge(){if(state==="playing"&&!projectile&&!cycle){charging=true;power=0;message="";}},
        cancelCharge(){charging=false;power=0;},
        get charging(){return charging;},get power(){return power;},get spread(){return spread();},
        get powerLabel(){return duck?"Aim left or right · release to roll":"Lead the hull · hold for speed";},
        point(origin,aim){
            if(duck||projectile)return;
            const scale=8.38/(aim.z-origin.z);
            aimCannon((origin.x-aim.x)*scale/6.26,(1.26+(aim.y-origin.y)*scale)/6.26);
        },
        release(origin,aim){
            if(!charging)return;
            let dx=(origin.x-aim.x)/(aim.z-origin.z),dy=(aim.y-origin.y)/(aim.z-origin.z);
            if(!duck){
                // Anywhere inside the aim circle, evenly over its area.
                const r=spread()*Math.sqrt(Math.random()),a=Math.random()*Math.PI*2;
                dx+=r*Math.cos(a);dy+=r*Math.sin(a);
            }
            thrown++;charging=false;ball.enabled=true;
            if(duck){
                const speed=6+6*power;
                projectile={ball:true,x:0,d:0,v:speed*dx*(HEAD+4.65)/HEAD,w:speed,m:1.65,r:.0625,time:0,settle:0};
                projectile.bodies=[projectile,...pins.filter(p=>!p.removed)];
                audio.sfx("duckRoll",{vel:speed/10,dur:HEAD/speed});
            }else{
                const vx=dx*8.38/6.26,vy=(1.26+dy*8.38)/6.26;
                aimCannon(vx,vy);
                projectile={time:0,d:-1.71,dx:vx,dy:vy,speed:11+14*power,fuse:burn};
                ball.enabled=false;message="Fuse lit";audio.sfx("fuse");
            }
            power=0;
        },
        get hud(){
            const c=card(rolls);
            return (duck?"Frame "+c.frame+" / 10 · Roll "+Math.min(3,c.ball)+" · "+c.score+" bowling":score+" pts · "+ships+" sunk · "+(18-thrown)+" left")+"   "+message;
        },
        get result(){
            const prizes=["Cutlass","Pirate ship","Kraken"].slice(0,Math.floor(ships/2));
            return (duck?score/10+" bowling · ":prizes.length?prizes.join(" + ")+" · ":"")+score+" pts · "+Math.floor(score/100)+" tickets";
        },
        get stats(){return {score,stats:duck?{bowling:score/10,thrown}:{hits,ships,thrown},extra:{prize:this.result}};},
        destroy(){root.destroy();app.assets.remove(asset);asset.unload();resources.forEach(r=>r.destroy());}
    };
}
