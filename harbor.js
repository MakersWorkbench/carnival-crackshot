import { Asset, Vec3, Plane, Texture, StandardMaterial, BLEND_NORMAL, PIXELFORMAT_SRGBA8, ADDRESS_CLAMP_TO_EDGE } from "playcanvas";
import { batchStatic } from "./static-batch.js";
import { instanceRenders } from "./instance-draw.js";
import {dressBooth,BOOTHS} from "./midway-dress.js";
import duckUrl from "./models/duckpin.glb?url";
import seaUrl from "./models/broadside.glb?url";
import {card,rack,advance,HEAD} from "./duckpin.mjs";
import { liveCanvas } from "./memory-trim.js";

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
    const eye=new Vec3(),look=new Vec3(),views=[],fleet=[],debris=[];
    // Shot-damage decal: SCAR_M metres of ship (centred on its origin) painted at SCAR_PX pixels.
    const SCAR_M=[2.04,.62],SCAR_PX=[1024,311];
    // Sea-ports: ships run on a track u from ENTER inside one wall to ENTER past the other, are cut away by world
    // clip planes at |x| = PORT, and keep at least GAP between centres (a hull and its bowsprit are 2.1 long).
    const ENTER=5.95,SPAN=11.9,GAP=2.45,PORT=4.69;
    const lanes=[0,1,2].map(()=>({wait:0,extra:0}));
    const ball=orb(root,duck?red:ink,0,0,0,.125,.125,.125);
    let impact,impactTime=0;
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
        // Three packet ships per row sail out of one sea-port and in at the other. Rows 0 and 2 run bow-first to +x,
        // row 1 the other way. Each ship carries one canvas decal for its shot damage, cut to the hull outline.
        for(let row=0;row<3;row++)for(let i=0;i<3;i++){
            const g=group(root,"Packet ship");
            const canvas=document.createElement("canvas");canvas.width=SCAR_PX[0];canvas.height=SCAR_PX[1];
            const tex=new Texture(app.graphicsDevice,{name:"Shot damage",width:SCAR_PX[0],height:SCAR_PX[1],format:PIXELFORMAT_SRGBA8,
                mipmaps:true,addressU:ADDRESS_CLAMP_TO_EDGE,addressV:ADDRESS_CLAMP_TO_EDGE});
            tex.setSource(liveCanvas(canvas));
            const m=new StandardMaterial();m.name="Shot damage";
            m.diffuseMap=m.emissiveMap=m.opacityMap=tex;m.opacityMapChannel="a";
            m.emissive.set(1,1,1);m.emissiveIntensity=.3;m.gloss=.15;
            m.blendType=BLEND_NORMAL;m.depthWrite=false;m.update();
            resources.push(m,tex);
            const scar=solid(g,"Shot damage","plane",m,[0,0,.062],[SCAR_M[0],1,SCAR_M[1]]);
            scar.setLocalEulerAngles(90,0,0);scar.enabled=false;
            fleet.push({g,row,i,scar,canvas,tex,d:1.36+2.37*row,y:.71+1.14*row,dir:row===1?-1:1,base:.72*[1,1.07,1.15][row],
                u:0,v:0,on:false,sink:0,damage:[],x:0,bob:0,tilt:0});
        }
        // Pooled hit debris: torn planks and splinters in the hull's coat and bare wood, and white-hot sparks.
        const wood=coat("Splinter","#e3bf86"),coats=["#c12e20","#134976","#086956"].map((c,k)=>coat("Plank "+k,c));
        const spark=coat("Shot spark","#ffae35");
        spark.emissiveIntensity=4.5;spark.update();
        const core=coat("Impact core","#fff1ab");
        core.emissiveIntensity=6;core.update();
        impact=orb(root,core,0,0,0,.01,.01,.01);
        impact.enabled=false;
        for(let k=0;k<54;k++){const e=box(root,wood,0,0,0,.01,.01,.01);e.enabled=false;debris.push({e,life:0,spark:false,wood,coats});}
        for(let k=0;k<36;k++){const e=orb(root,spark,0,0,0,.01,.01,.01);e.enabled=false;debris.push({e,life:0,spark:true});}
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
        clipShips();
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
    // World clip planes so a ship vanishes exactly at the sea-port in each side wall (the booth faces -z).
    const clips=[new Plane(new Vec3(1,0,0),PORT-x),new Plane(new Vec3(-1,0,0),x+PORT)];
    function clipShips(){
        for(const s of fleet)for(const r of s.g.findComponents("render"))for(const mi of r.meshInstances)mi.clippingPlanes=clips;
    }
    // Splintered cannon-ball damage, painted into the ship's decal and clipped to its hull so it never shows off the ship.
    function drawDamage(s){
        const [W,H]=SCAR_PX,c=s.canvas.getContext("2d");
        c.clearRect(0,0,W,H);
        s.scar.enabled=s.damage.length>0;
        if(s.damage.length){
            const px=(a,h)=>[(a/SCAR_M[0]+.5)*W,(.5-h/SCAR_M[1])*H];
            c.save();c.beginPath();
            hull.forEach(([a,h],k)=>{const [u,v]=px(s.dir*a,h);k?c.lineTo(u,v):c.moveTo(u,v);});
            c.closePath();c.clip();
            for(const [a,h,seed] of s.damage)splinter(c,...px(a,h),W/SCAR_M[0],seed);
            c.restore();
        }
        s.tex.upload();
    }
    function splinter(c,x,y,scale,seed){
        let k=Math.floor(seed*233280);
        const rnd=()=>(k=(k*9301+49297)%233280)/233280,r=.1*scale,TAU=Math.PI*2;
        // Scorch and powder burn.
        // The game blends in linear light, so a half-alpha stain reads as barely there: these alphas are set high on purpose.
        const burn=c.createRadialGradient(x,y,r*.5,x,y,r*2.5);
        burn.addColorStop(0,"rgba(12,7,3,.98)");burn.addColorStop(.35,"rgba(24,14,7,.9)");burn.addColorStop(.7,"rgba(38,24,12,.6)");burn.addColorStop(1,"rgba(40,26,14,0)");
        c.fillStyle=burn;c.save();c.translate(x,y);c.scale(1.25,.85);c.translate(-x,-y);c.beginPath();c.arc(x,y,r*2.5,0,TAU);c.fill();c.restore();
        // Powder soot blown up the planking above the hole.
        const soot=c.createRadialGradient(x,y-r*1.2,r*.2,x,y-r*1.2,r*1.9);
        soot.addColorStop(0,"rgba(16,10,6,.75)");soot.addColorStop(1,"rgba(16,10,6,0)");
        c.fillStyle=soot;c.beginPath();c.ellipse(x,y-r*1.2,r*1.5,r*1.9,0,0,TAU);c.fill();
        // The shot breaks the hull plank by plank: each plank band snaps at its own length, so the hole is stepped and
        // wider fore and aft (along the grain), never a round disc.
        const band=r*.34,bands=[];
        for(let yy=y-r*.85;yy<y+r*.85;yy+=band){
            const mid=yy+band/2,t=Math.abs(mid-y)/(r*.95),open=Math.sqrt(Math.max(0,1-t*t));
            if(open<.18)continue;
            bands.push({top:yy,bot:yy+band,l:x-r*(.35+rnd()*1.05)*open*1.3,rt:x+r*(.35+rnd()*1.05)*open*1.3});
        }
        // Cracks running out along the plank seams past the break.
        c.strokeStyle="#120a05";c.lineCap="round";
        for(const q of bands)for(const side of [-1,1]){
            if(rnd()<.35)continue;
            const yy=(rnd()<.5?q.top:q.bot)+(rnd()-.5)*band*.2;let xx=side<0?q.l:q.rt;
            c.lineWidth=r*(.05+rnd()*.06);c.beginPath();c.moveTo(xx,yy);let ty=yy;
            for(let j=0;j<3;j++){xx+=side*r*(.2+rnd()*.3);ty+=(rnd()-.5)*r*.08;c.lineTo(xx,ty);}
            c.stroke();
        }
        // Torn fibres at each broken plank end: long thin slivers along the grain, freshly split pale wood with a dark edge.
        for(const q of bands)for(const side of [-1,1]){
            const end=side<0?q.l:q.rt,n=2+Math.floor(rnd()*3);
            for(let i=0;i<n;i++){
                const y0=q.top+band*(i+.15+rnd()*.7)/n,len=r*(.3+rnd()*.7),w=band*(.12+rnd()*.16),tilt=(rnd()-.5)*r*.22;
                const pale=rnd()<.7;
                c.fillStyle=pale?(rnd()<.5?"#f0cf98":"#dcae70"):"#9a6532";
                c.beginPath();c.moveTo(end-side*r*.12,y0-w);c.lineTo(end+side*len,y0+tilt);c.lineTo(end-side*r*.12,y0+w);c.closePath();c.fill();
                c.strokeStyle="rgba(40,22,10,.9)";c.lineWidth=r*.035;c.stroke();
            }
        }
        // The hole: each plank band open between its two broken ends, with a jagged tooth line at each end.
        c.fillStyle="#0a0604";
        for(const q of bands){
            c.beginPath();c.moveTo(q.l,q.top);
            const teeth=3;
            for(let i=1;i<=teeth;i++)c.lineTo(q.l+(i%2?-1:1)*r*(.05+rnd()*.14),q.top+band*i/teeth);
            for(let i=teeth;i>=0;i--)c.lineTo(q.rt+(i%2?1:-1)*r*(.05+rnd()*.14),q.top+band*i/teeth);
            c.closePath();c.fill();
        }
        // Broken frame timber and plank ends showing just inside the hole.
        c.fillStyle="rgba(96,60,30,.95)";
        for(const q of bands){
            if(rnd()<.45)continue;
            const side=rnd()<.5?-1:1,end=side<0?q.l:q.rt,yy=q.top+band*(.25+rnd()*.5);
            c.beginPath();c.moveTo(end,yy-band*.18);c.lineTo(end-side*r*(.2+rnd()*.25),yy+band*(rnd()-.5)*.2);c.lineTo(end,yy+band*.18);c.closePath();c.fill();
        }
    }
    // Wood flies off the hull toward the counter with sparks from the shot; gravity and tumble, then they shrink away.
    function burst(s,x0,y0,z0){
        impactTime=.105;
        impact.setLocalPosition(x0,y0,z0+.035);
        impact.setLocalScale(.23,.23,.08);
        impact.enabled=true;
        let planks=0,chips=0,glints=0;
        for(const p of debris){
            if(p.life>0)continue;
            if(p.spark?glints>=24:planks+chips>=17)continue;
            const big=!p.spark&&planks<4&&chips>=8;
            if(p.spark)glints++;else if(big)planks++;else chips++;
            if(!p.spark)p.e.render.material=big||chips%3===0?p.coats[s.row]:p.wood;
            p.size=p.spark?[.022,.022,.09+Math.random()*.13]:big?[.1+Math.random()*.07,.032,.013]:[.011+Math.random()*.01,.045+Math.random()*.08,.008];
            const a=Math.random()*Math.PI*2,out=p.spark?2.2+Math.random()*3:.8+Math.random()*1.8;
            p.pos=[x0,y0,z0];
            p.vel=[Math.cos(a)*out,(p.spark?.4:1.1)+Math.sin(a)*out*.7+Math.random()*(p.spark?.8:1.6),.5+Math.random()*(p.spark?2.6:1.5)];
            p.rot=[Math.random()*360,Math.random()*360,Math.random()*360];
            p.spin=[(Math.random()-.5)*1400,(Math.random()-.5)*1400,(Math.random()-.5)*1400];
            p.life=p.max=p.spark?.35+Math.random()*.4:.75+Math.random()*.55;
            p.e.setLocalPosition(...p.pos);
            p.e.setLocalScale(...p.size);
            p.e.enabled=true;
        }
    }
    function fly(dt){
        if(impactTime>0){
            impactTime=Math.max(0,impactTime-dt);
            const radius=.23*impactTime/.105;
            impact.setLocalScale(radius,radius,.08);
            impact.enabled=impactTime>0;
        }
        for(const p of debris){
            if(p.life<=0)continue;
            p.life-=dt;
            if(p.life<=0){p.e.enabled=false;continue;}
            p.vel[1]-=(p.spark?3.5:9.8)*dt;
            for(let k=0;k<3;k++){p.pos[k]+=p.vel[k]*dt;p.rot[k]+=p.spin[k]*dt;}
            const f=Math.min(1,p.life/p.max*(p.spark?1.4:3));
            p.e.setLocalPosition(...p.pos);
            // A spark is a hot streak stretched along its flight, not a ball.
            if(p.spark)p.e.setLocalEulerAngles(-Math.atan2(p.vel[1],Math.hypot(p.vel[0],p.vel[2]))*57.2958,Math.atan2(p.vel[0],p.vel[2])*57.2958,0);
            else p.e.setLocalEulerAngles(...p.rot);
            p.e.setLocalScale(p.size[0]*f,p.size[1]*f,p.size[2]*f);
        }
    }
    function launch(s,u){
        s.on=true;s.u=u;s.v=s.base;
    }
    function clearShip(s){
        s.sink=0;s.damage=[];drawDamage(s);
    }
    function reset(){
        state="idle";charging=ball.enabled=false;message="";
        score=hits=ships=thrown=power=cycle=0;projectile=null;rolls=[];pins=rack();
        if(impact){impact.enabled=false;impactTime=0;}
        for(const p of debris){p.life=0;p.e.enabled=false;}
        fleet.forEach(s=>{clearShip(s);s.on=false;});
        if(!duck)for(let row=0;row<3;row++){
            // Two ships already under way in each row, at their own spacing.
            const line=fleet.filter(s=>s.row===row),first=2+Math.random()*2.6;
            launch(line[0],first);launch(line[1],first+GAP+.5+Math.random()*2.3);
            Object.assign(lanes[row],{wait:Math.random()*1.5,extra:Math.random()*2});
        }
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
        fly(dt);
        for(let row=0;row<3;row++){
            // Leader first: each ship picks its own pace now and then, eases toward it, and is held back by the ship
            // ahead so the gap never drops below GAP. A sinking ship stops dead and stays in the way until it is under.
            const line=fleet.filter(s=>s.row===row&&s.on).sort((a,b)=>b.u-a.u);
            let lead=null;
            for(const s of line){
                if(s.sink)s.v=Math.max(0,s.v-dt*1.8);
                else{
                    s.v+=(s.base-s.v)*Math.min(1,dt*.9);
                }
                if(lead){
                    s.v=Math.min(s.v,Math.max(0,lead.v+(lead.u-s.u-GAP)*1.5));
                    s.u=Math.min(s.u+s.v*dt,lead.u-GAP);
                }else s.u+=s.v*dt;
                if(s.u>SPAN)s.on=false;
                lead=s;
            }
            // Next ship out of the port once the last one has a clear lead plus a random extra.
            const lane=lanes[row],last=line.filter(s=>s.on).at(-1);
            lane.wait-=dt;
            const ready=fleet.filter(s=>s.row===row&&!s.on&&!s.sink);
            if(lane.wait<=0&&ready.length&&(!last||last.u>=GAP+lane.extra)){
                launch(ready[Math.floor(Math.random()*ready.length)],0);
                lane.wait=.4+Math.random()*2.4;lane.extra=Math.random()*2.2;
            }
        }
        for(const s of fleet){
            if(s.sink){
                s.sink+=dt;
                if(s.sink>1)s.on=false;
                if(s.sink>2.15)clearShip(s);
            }
            s.x=s.dir*(s.u-ENTER);
            s.g.enabled=s.on&&Math.abs(s.x)<ENTER-.1;
            if(!s.g.enabled)continue;
            // Riding the swell: a bob and a pitch that roll along the row with the ship.
            const sink=Math.min(1,s.sink);
            s.bob=.045*Math.sin(clock*1.9+s.x*1.6+s.row*1.3);
            s.tilt=3.2*Math.sin(clock*1.4+s.x*1.1+s.i*2.1+s.row);
            s.g.setLocalPosition(s.x,s.y+s.bob-sink*1.38,-s.d);
            s.g.setLocalEulerAngles(0,0,s.tilt-s.dir*sink*43);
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
            if(!s.g.enabled||s.sink||old>=s.d||b.d<s.d)continue;
            const [u,v]=position(s.d);
            // Past the sea-port the hull is inside the wall.
            if(Math.abs(u)>PORT-.02)continue;
            // Into the ship's own frame: undo its pitch, then its mirror for the row that sails the other way.
            const a=u-s.x,h=v-s.y-s.bob,t=s.tilt*Math.PI/180;
            const ga=a*Math.cos(t)+h*Math.sin(t),gh=h*Math.cos(t)-a*Math.sin(t);
            if(!onHull(s.dir*ga,gh)||s.damage.some(([m,n])=>Math.hypot(m-ga,n-gh)<.09))continue;
            s.damage.push([ga,gh,Math.random()]);hits++;
            s.scar.setLocalPosition(0,0,.062);drawDamage(s);
            burst(s,u,v,-s.d+.09);
            // Measure height in the unrotated hull, relative to the painted waterline.
            const zone=Math.max(0,Math.min(4,Math.floor((gh+.26)/.106)));
            const points=Math.round((65-12.5*zone)*[1,1.25,1.5][s.row]);
            if(s.damage.length===3){s.sink=.001;ships++;}
            score+=points;message=(s.sink?"Sunk +":"Hit +")+points;
            audio.sfx("hullBreak");
            audio.sfx(s.sink?"goldBell":"scorePop",{delay:.09});
            if(s.sink){audio.sfx("hullSink",{delay:.13});audio.sfx("pondSplash",{delay:.38});}
            projectile=null;break;
        }
        if(b.d>7||yy<0||Math.abs(xx)>4.72){projectile=null;if(!message){message="Miss";audio.sfx("splashHit",{vel:.45});}}
        if(!projectile){ball.enabled=false;if(thrown===20)state="results";}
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
        const moving=new Set([ball,cannon,impact,...views.flat().flatMap(p=>[p.g,p.cord]),...fleet.map(s=>s.g),...debris.map(p=>p.e)]);
        batchStatic(app,title+" static",[...root.children],e=>moving.has(e));
        for(const {g} of views.flat())batchStatic(app,"Duckpin static",[...g.children]);
        // Fifty pins of one shape and their cords: drawn as copies, two calls for the pins and one for the
        // cords, while drawPins() still moves and hides each pin and cord on its own.
        if(duck)instanceRenders(app,"Duckpins",root,views.flat().flatMap(({g,cord})=>[...g.children,cord]),{sameShape:true});
        // Each ship's hull and rigging merge under the ship (shown for the merge, since ships off stage are hidden);
        // the damage decal stays apart since hits repaint it. The merged parts get the sea-port clip planes again.
        for(const s of fleet){const was=s.g.enabled;s.g.enabled=true;batchStatic(app,"Ship static",[...s.g.children],e=>e===s.scar);s.g.enabled=was;}
        if(!duck)clipShips();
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
            return (duck?"Frame "+c.frame+" / 10 · Roll "+Math.min(3,c.ball)+" · "+c.score+" bowling":score+" pts · "+ships+" sunk · "+(20-thrown)+" left")+"   "+message;
        },
        get result(){
            const prizes=["Cutlass","Pirate ship","Kraken"].slice(0,Math.floor(ships/2));
            return (duck?score/10+" bowling · ":prizes.length?prizes.join(" + ")+" · ":"")+score+" pts · "+(duck?Math.floor(score/100):ships>=6?10:ships>=4?4:ships>=2?2:0)+" tickets";
        },
        get stats(){return {score,stats:duck?{bowling:score/10,thrown}:{hits,ships,thrown},extra:{prize:this.result}};},
        destroy(){root.destroy();app.assets.remove(asset);asset.unload();resources.forEach(r=>r.destroy());}
    };
}
