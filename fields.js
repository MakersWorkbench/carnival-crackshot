import {flock,drift,rings,faceScore} from "./field-motion.mjs";
import { Asset,Vec3,Texture,VertexIterator } from "playcanvas";
import {batchStatic} from "./static-batch.js";
import {instanceRenders} from "./instance-draw.js";
import {fieldPrize,ticketsFor} from "./stats.mjs";
import {drawPoster} from "./midway-dress.js";
import pondURL from "./models/luckyducks.glb?url";
import rangeURL from "./models/onpoint.glb?url";

// The original perimeter has a tent and a tree centered near (25,79).
// Move those vertices together, leaving the packed midway asset intact.
export function clearRange(midway){
    const seen=new Set();
    for(const name of ["Midway skyline surfaces","Fairground perimeter surfaces","Gallery and boardwalk surfaces"]){
        for(const r of midway.findByName(name)?.findComponents("render")??[]){
            for(const {mesh,material} of r.meshInstances){
                const gallery=name.startsWith("Gallery");
                if(gallery&&!/Aged ivory canvas|Oxide red enamel/.test(material.name))continue;
                const vb=mesh.vertexBuffer;
                if(seen.has(vb))continue;
                seen.add(vb);
                const it=new VertexIterator(vb),pos=[];
                it.readData("POSITION",pos);
                for(let i=0;i<pos.length;i+=3){
                    // Gallery vertices use Blender axes and a translated origin.
                    const wx=gallery?pos[i]-3.71:pos[i],wz=gallery?pos[i+1]-2.05:pos[i+2];
                    const tree=name.startsWith("Fairground")&&wx>3.5&&wx<32&&wz>56&&wz<88;
                    // The pine by lane three begins at z=59. Its entire canopy must clear z=84.85.
                    if(tree)pos[i+2]+=wz<68?31:21;
                    else if(Math.hypot(wx-25,wz-79)<7)pos[i+(gallery?1:2)]+=21;
                }
                it.writeData("POSITION",pos,vb.numVertices);it.end();
            }
        }
    }
}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const stages=["Stationary","Swing","Crossing","Retreat","Pop-up spin"];
const tau=Math.PI*2;
// Lucky Ducks: a one-minute round, and the three gold ducks hidden in the flock.
const ROUND=60,BIG=[100,150,300];
export function mountFields(app,world,group,solid,finish,fetchModel,audio,pond){
    const x=pond?32.2:16.75,z=62.55,counterZ=z-4.65;
    const id=pond?"luckyducks":"onpoint",title=pond?"Lucky Ducks":"On Point";
    const root=group(world,title),live=group(root,"Moving pieces"),resources=[];
    root.setLocalPosition(x,0,z);root.setLocalEulerAngles(0,180,0);
    const url=pond?pondURL:rangeURL,filename=id+".glb",asset=new Asset(title,"container",{url,filename});
    const loaded=fetchModel(url).then(blob=>new Promise((resolve,reject)=>{
        asset.file={url:blob,filename};asset.once("error",reject);
        asset.once("load",()=>{
            const model=asset.resource.instantiateRenderEntity();root.addChild(model);
            for(const m of new Set(model.findComponents("render").flatMap(r=>r.meshInstances.map(mi=>mi.material)))){
                if(m.emissiveMap||m.emissive.r+m.emissive.g+m.emissive.b)continue;
                m.emissiveVertexColor=m.diffuseVertexColor;
                m.emissive.copy(m.diffuse);m.emissiveMap=m.diffuseMap;m.emissiveIntensity=.38;m.update();
            }
            const prizes=model.find(e=>e.name.startsWith("Garland "));
            // On Point keeps its prizes in front of the carriage rails (they start at z -1.93).
            for(const depth of pond?[-2.35,-4.9]:[1.45,-1.05]){
                const row=group(root,"Prize rail");row.setLocalPosition(0,pond?.45:.3,depth);
                for(const e of prizes)row.addChild(e.clone());
            }
            if(pond){
                const duck=model.findByName("Duck template");
                for(const item of ducks)item.d.addChild(duck.clone());
                duck.enabled=false;
                for(const e of model.find(e=>e.name.startsWith("Rig ")))e.reparent(hook);
            }
            resolve();
        });
        app.assets.add(asset);app.assets.load(asset);
    }));
    function paint(color){
        const m=finish(title+color,color);resources.push(m);m.emissive.copy(m.diffuse);m.emissiveIntensity=.59;m.update();return m;
    }
    function print(name,w,h,draw){
        const c=document.createElement("canvas");c.width=w;c.height=h;draw(c.getContext("2d"),w,h);
        const t=new Texture(app.graphicsDevice,{name,srgb:true,anisotropy:8});resources.push(t);t.setSource(c);
        const m=paint("#ffffff");m.diffuseMap=m.emissiveMap=t;m.update();return m;
    }
    const part=(p,type,m,pos,size)=>solid(p,m.name,type,m,pos,size);
    const box=(p,m,...args)=>part(p,"box",m,args.slice(0,3),args.slice(3));
    const puff=(p,m,...args)=>part(p,"sphere",m,args.slice(0,3),args.slice(3));
    const gold=paint("#ffcd43"),orange=paint("#ef7022"),dark=paint("#26181b"),oak=paint("#88471e"),cream=paint("#fff2bd");
    const eye=new Vec3(x,pond?2.25:1.68,counterZ),look=new Vec3(x,pond?.59:1.94,z+(pond?1.2:7));
    const spacing=pond?2.64:5.2;
    const offsets=[-spacing,0,spacing],waiting=[];
    let lane=1;
    // Fourth row faces -Z. Local right runs toward decreasing world X.
    const nearest=px=>clamp(Math.round((x-px)/spacing)+1,0,2);
    function pick(px){
        lane=nearest(px);
        const offset=offsets[lane];
        eye.x=x-offset;
        look.x=pond?x-offset*.45:eye.x;
        if(!pond){
            live.setLocalPosition(offset,0,0);
            waiting.forEach((e,i)=>e.enabled=i!==lane);
        }
    }
    for(const [i,offset] of offsets.entries()){
        const plaque=print(title+" station "+(i+1),512,192,(c,w,h)=>{
            c.fillStyle="#efbc52";c.fillRect(0,0,w,h);
            c.fillStyle=pond?"#10473e":"#54172c";c.fillRect(7,7,w-14,h-14);
            c.textAlign="center";c.fillStyle="#fff3cc";c.font="bold 83px Georgia";
            c.fillText((pond?"POND ":"LANE ")+(i+1),256,123);
        });
        box(root,oak,offset,.4,3.954,1.37,.52,.055);
        part(root,"plane",plaque,[offset,.4,3.987],[1.31,1,.48]).setLocalEulerAngles(90,0,0);
        // Matching position markers are visible when standing at the counter.
        part(root,"plane",plaque,[offset,.854,3.8],[.58,1,.214]);
    }
    let state,clock=0,charging,power,shot,stage,used,hits,values,delay,message,wind,elapsed;
    let ripple=0,chirp=0,peep=0,selected=null,timeLeft=ROUND,catchLen=0,revealAt=-1;
    // Every duck is numbered 1-99 and 101-130 except three gold ones: 100, 150 and 300.
    const ducks=pond?flock():[],stamps=new Map();
    const stamp=value=>stamps.get(value)??stamps.set(value,print("Stamp "+value,128,128,c=>{
        const big=BIG.includes(value);
        c.fillStyle=big?"#ffbe20":"#fff0b0";c.fillRect(0,0,128,128);
        if(big){c.strokeStyle="#9a3a12";c.lineWidth=8;c.strokeRect(6,6,116,116);}
        c.fillStyle=big?"#7a1d0e":"#351d19";c.textAlign="center";c.textBaseline="middle";
        c.font="bold "+[0,88,70,52][String(value).length]+"px Georgia";c.fillText(String(value),64,68);
    })).get(value);
    let hook,catching,bow,target,arrow,pose,rig,flag,clockFace;
    const stuck=[],vanes=[];
    let lastX=0,lastY=1.87,startX=0,startY=1.87,advancing=false,travel=-5.55,fromZ=-5.55;
    // Carriage motion last frame, for the rail, rope and spring sounds.
    let moveX=0,moveZ=-5.55,moveVx=0,moveVz=0,rumble=0,lastCycle=0;
    function clearHits(){for(const a of stuck)a.node.destroy();stuck.length=0;}
    const feathers=["#ff4250","#39daff","#82db40","#ffc337","#bf67ec","#fff7ee"].map(paint);
    const runner=print("woven field",512,512,c=>{
        c.fillStyle=pond?"#526035":"#948044";c.fillRect(0,0,512,512);
        for(let i=0;i<20000;i++){
            c.fillStyle=["#fff9a936","#2c1e124c","#6b862f55"][i%3];c.fillRect(Math.random()*512,Math.random()*512,1,Math.random()*12);
        }
        c.strokeStyle="#ead180";c.lineWidth=3;c.strokeRect(7,6,498,500);c.strokeRect(14,14,484,484);
    });
    for(const offset of pond?[0]:offsets){
        for(let j=0;j<(pond?2:5);j++)part(root,"plane",runner,[offset,.058,.2-5*j],[pond?9.2:5.17,1,5]);
    }
    if(pond){
        const mural=print("Flynn Farms",1536,540,farm);
        part(root,"plane",mural,[0,1.8,-7.13],[9.45,1,3.35]).setLocalEulerAngles(90,0,0);
        const water=print("Reflected sky",1024,1024,c=>{
            const g=c.createLinearGradient(0,0,0,1024);g.addColorStop(0,"#244537");g.addColorStop(.54,"#4ca5a4");g.addColorStop(1,"#1b5957");
            c.fillStyle=g;c.fillRect(0,0,1024,1024);
            for(let i=0;i<5200;i++){c.fillStyle=i%2?"#d2ffdf44":"#072d352e";c.fillRect(Math.random()*1024,Math.random()*1024,Math.random()*47,2);}
        });
        box(root,oak,0,.29,-1.95,6.85,.48,9.1);
        part(root,"plane",water,[0,.54,-1.95],[6.67,1,8.92]);
        const pad=paint("#7ba939");
        for(let i=0;i<38;i++){
            const a=(i%2?1:-1)*(2.7+.42*Math.sin(i*5)),b=2.2-i*.217;
            puff(root,pad,a,.555,b,.49,.036,.38);
            if(i%4===0)for(let k=0;k<6;k++)puff(root,cream,a+.07*Math.cos(k),.6,b+.07*Math.sin(k),.105,.09,.106);
        }
        for(const item of ducks){
            const d=item.d=group(live,"Rubber duck");
            d.setLocalScale(item.size,item.size,item.size);
            item.mark=part(d,"plane",cream,[0,-.045,0],[.19,1,.19]);
            item.mark.setLocalEulerAngles(180,0,0);item.mark.enabled=false;
        }
        hook=group(live,"Pond hook");
        clockFace=flipClock();
        counterTackle();
        // Posters for other games on the side walls, between the timbers and above the rushes.
        const frame=paint("#3b2414");
        for(const [px,pz,yaw,poster] of [[-4.75,-.75,90,"axe"],[-4.75,-2.55,90,"soccer"],[4.75,-.75,-90,"broadside"],[4.75,-2.55,-90,"tired"]]){
            const w=.78,h=1.05,g=group(root,"Poster "+poster);
            g.setLocalPosition(px,2.95,pz);g.setLocalEulerAngles(0,yaw,0);
            box(g,frame,0,0,.012,w+.08,h+.08,.024);
            part(g,"plane",print("Poster "+poster,512,Math.round(512*h/w),(c,cw,ch)=>drawPoster(poster,c,cw,ch)),[0,0,.036],[w,1,h]).setLocalEulerAngles(90,0,0);
        }
    }else{
        const steel=paint("#56606a"),twine=paint("#ab7331"),tip=paint("#becbd5");
        const straw=print("Bound straw",1024,1024,c=>{
            c.fillStyle="#be802e";c.fillRect(0,0,1024,1024);
            const inks=["#fbd02e","#ffdf5b","#d2342b","#e24f36","#237297","#388aab","#202633","#333942","#e1d8b8","#fff2cb"];
            for(let j=rings.length-1;j>=0;j--){
                c.fillStyle=inks[j];c.beginPath();c.arc(512,512,rings[j]*512,0,tau);c.fill();
            }
            for(let i=0;i<55000;i++){
                const a=Math.random()*tau,r=Math.sqrt(Math.random())*512;
                c.beginPath();c.arc(512,512,r,a,a+.04+Math.random()*.14);
                c.strokeStyle=i%2?"#ffe4a337":"#421b0a32";c.lineWidth=1+Math.random()*2;c.stroke();
            }
            for(const r of rings){
                c.beginPath();c.arc(512,512,r*512,0,tau);c.strokeStyle="#351f11";c.lineWidth=6;c.stroke();
            }
            for(let i=0;i<54;i++){
                c.save();c.translate(512,512);c.rotate(i*tau/54);c.fillStyle="#653415";c.fillRect(450,-4,63,8);
                c.fillStyle="#ffdea0";c.fillRect(452,-2,60,4);c.restore();
            }
        });
        const master=group(live,"Overhead carrier");
        for(const offset of offsets){
            for(const s of [-1,1]){
                // The carrier lowers the disc through this slot between pop-ups.
                box(root,dark,offset,.061,-5.55+s*.16,2.29,.004,.32);
                box(root,twine,offset,.069,-5.55+s*.33,2.38,.021,.04);
                box(root,gold,offset+s*1.16,.067,-5.55,.04,.017,.68);   // top 4 mm under the twine: their corner overlaps shared a top plane
                const railX=offset+s*2.5;
                box(root,steel,railX,5.02,-11.78,.11,.16,19.7);
                box(root,gold,railX,4.93,-11.78,.14,.035,19.7);
                for(let j=0;j<6;j++)box(root,oak,railX,5.24,-2.45-3.7*j,.18,.43,.17);
                if(offset!==0)continue;
                box(master,steel,s*2.5,4.86,0,.24,.19,.54);
                for(const dz of [-.16,.16])part(master,"cylinder",gold,[s*2.5,4.94,dz],[.19,.28,.19]).setLocalEulerAngles(0,0,90);
            }
        }
        // A bridge travels in depth. Its trolley, lift and swivel stay attached in every event.
        box(master,oak,0,4.83,0,5.17,.18,.23);
        for(const h of [4.74,4.93])box(master,gold,0,h,0,5.16,.03,.26);
        const cart=group(master,"Cross slide");
        box(cart,steel,0,0,0,.57,.32,.38);
        for(const s of [-1,1])part(cart,"cylinder",gold,[s*.179,.094,.206],[.115,.05,.115]).setLocalEulerAngles(90,0,0);
        const hinge=group(cart,"Pendulum joint");
        part(hinge,"cylinder",gold,[0,-.055,.224],[.174,.105,.174]).setLocalEulerAngles(90,0,0);
        const sleeve=box(hinge,steel,0,-.42,0,.161,.84,.136);
        const piston=box(hinge,tip,0,-1,0,.089,2,.08);
        const head=group(master,"Swivel bearing");
        part(head,"cylinder",gold,[0,0,0],[.29,.18,.29]);
        part(head,"cylinder",dark,[0,-.127,0],[.114,.16,.114]);
        target=group(master,"Straw round");
        box(target,oak,0,.959,0,.22,.18,.21);
        part(target,"cylinder",straw,[0,0,0],[2,.23,2]).setLocalEulerAngles(90,0,0);
        for(let i=0;i<5;i++)part(target,"cylinder",i%2?twine:gold,[0,0,(i-2)*.043],[2.008,.024,2.008]).setLocalEulerAngles(90,0,0);
        for(let i=0;i<32;i++){
            const a=i*tau/32;
            box(target,twine,Math.sin(a)*.99,Math.cos(a)*.99,0,.026,.052,.244).setLocalEulerAngles(0,0,-360*i/32);
        }
        rig=(tx,ty,tz,swing,yaw)=>{
            master.setLocalPosition(0,0,tz);
            const base=swing?0:tx,drop=4.72-ty-1.16;
            cart.setLocalPosition(base,4.72,0);
            const len=Math.hypot(tx-base,drop);
            hinge.setLocalEulerAngles(0,0,Math.atan2(tx-base,drop)*180/Math.PI);
            sleeve.setLocalPosition(0,-.38,0);
            piston.setLocalScale(.089,len,.084);piston.setLocalPosition(0,-len/2,0);
            head.setLocalPosition(tx,ty+1.16,0);
            target.setLocalPosition(tx,ty,0);target.setLocalEulerAngles(0,yaw*180/Math.PI,0);
        };
        rig(0,1.87,-5.55,false,0);
        for(const offset of offsets){
            const spare=master.clone();spare.name="Waiting lane";
            spare.findByName("Straw round").name="Idle target";
            root.addChild(spare);spare.setLocalPosition(offset,0,-5.55);
            batchStatic(app,"Idle carriage",[...spare.children]);waiting.push(spare);
        }
        flag=box(live,orange,0,3,0,.45,.09,.05);
        bow=group(live,"Longbow");
        const maple=print("Honey maple grain",128,512,c=>{
            const tint=c.createLinearGradient(0,0,128,0);
            ["#976139","#d39a57","#efc28a","#cd8f48","#976139"].forEach((v,i)=>tint.addColorStop(i/4,v));
            c.fillStyle=tint;c.fillRect(0,0,128,512);
            for(let i=0;i<110;i++){
                c.strokeStyle=i%3?"#773a152e":"#ffeab458";
                c.beginPath();
                for(let y=0;y<=512;y+=8)c.lineTo(i*1.17+3*Math.sin(y*.014+i*.18)+Math.sin(i+y*.05),y);
                c.stroke();
            }
        });
        maple.emissiveIntensity=.18;maple.update();
        const iron=paint("#596270");
        iron.emissiveIntensity=.13;iron.gloss=.65;iron.update();
        arrow=group(live,"Tournament arrow");
        part(arrow,"cylinder",maple,[0,0,.31],[.015,.62,.015]).setLocalEulerAngles(90,0,0);
        part(arrow,"cone",iron,[0,0,-.046],[.034,.094,.034]).setLocalEulerAngles(-90,0,0);
        part(arrow,"cylinder",iron,[0,0,.008],[.021,.023,.021]).setLocalEulerAngles(90,0,0);
        for(let i=0;i<3;i++){
            const vane=box(arrow,orange,0,0,.545,.005,.052,.102);
            vane.setLocalEulerAngles(0,0,i*60);vanes.push(vane);
        }
        for(const z of [.485,.602])part(arrow,"cylinder",dark,[0,0,z],[.017,.012,.017]).setLocalEulerAngles(90,0,0);

        // The two strings share the moving tail of the displayed arrow.
        const limbs=[-1,1].map(sign=>({
            sign,string:box(bow,cream,0,0,0,1,1,1),
            sections:Array.from({length:12},(_,i)=>box(bow,i===2||i===11?gold:i<2?dark:oak,0,0,0,1,1,1))
        }));
        const deg=180/Math.PI;
        function span(e,x,y,z,u,v,w,r){
            const dx=u-x,dy=v-y,dz=w-z,len=Math.hypot(dx,dy,dz);
            e.setLocalPosition((x+u)/2,(y+v)/2,(z+w)/2);
            e.setLocalScale(r,r,len+r*.24);
            e.setLocalEulerAngles(-Math.asin(dy/len)*deg,Math.atan2(dx,dz)*deg,0);
        }
        pose=(ax,ay,draw,carry,aim)=>{
            const gripX=-.162+.86*ax,gripY=1.63+.86*ay;
            bow.setLocalPosition(gripX,gripY,3.79);
            const depth=.205+.355*draw;
            // Point the arrow straight at the aimed spot (the tip runs along -s).
            const dx=aim.x-gripX,dy=aim.y-gripY,dz=aim.z-3.79;
            const yaw=Math.atan2(-dx,-dz),pitch=Math.atan2(dy,Math.hypot(dx,dz));
            const sx=Math.sin(yaw)*Math.cos(pitch),sy=-Math.sin(pitch),sz=Math.cos(yaw)*Math.cos(pitch);
            const nx=.026+depth*sx,ny=depth*sy,nz=depth*sz;
            for(const {sign,string,sections} of limbs){
                let x=0,y=0,z=0;
                for(let i=0;i<sections.length;i++){
                    const bend=(.49+.63*draw)*Math.pow(i/11,1.35);
                    const u=x+sign*.011*Math.cos(bend),v=y+sign*.043*Math.cos(bend),w=z+.044*Math.sin(bend);
                    span(sections[i],x,y,z,u,v,w,.029-i*.00145);
                    x=u;y=v;z=w;
                }
                span(string,x,y,z,nx,ny,nz,.0024);
            }
            if(carry){
                arrow.setLocalPosition(gripX+nx-.62*sx,gripY+ny-.62*sy,3.79+nz-.62*sz);
                arrow.setLocalEulerAngles(pitch*deg,yaw*deg,0);
            }
        };
    }
    function nextColor(){
        const tail=feathers[Math.floor(Math.random()*feathers.length)];
        for(const e of vanes)e.render.material=tail;
    }
    // A split-flap clock on the back wall: two digits, each a fixed top and bottom half and a flap
    // hinged across the middle that falls toward the player when the second changes.
    function flipClock(){
        const W=.56,H=.8,gap=.012,face=-7.008;
        const halves=[0,1].map(half=>Array.from({length:10},(_,n)=>print("Flip "+n+(half?" low":" high"),128,92,(c,w,h)=>{
            c.fillStyle="#1d1a1c";c.fillRect(0,0,w,h);
            c.fillStyle="#fff0c8";c.font="bold 160px Arial Narrow, Arial, sans-serif";c.textAlign="center";c.textBaseline="middle";
            c.fillText(String(n),w/2,(half?0:h)+4);
            c.fillStyle="#00000055";c.fillRect(0,half?0:h-5,w,5);
        })));
        const panel=paint("#2b1a12"),brass=paint("#d9a441");
        box(live,panel,0,2.78,-7.07,1.48,1.22,.1);
        for(const [bx,by,bw,bh] of [[0,3.38,1.56,.06],[0,2.18,1.56,.06],[-.77,2.78,.06,1.26],[.77,2.78,.06,1.26]])box(live,brass,bx,by,-7.06,bw,bh,.13);
        const label=print("Flip clock label",256,64,(c,w,h)=>{
            c.fillStyle="#d9a441";c.fillRect(0,0,w,h);c.fillStyle="#2b1a12";c.font="bold 40px Georgia";c.textAlign="center";c.textBaseline="middle";c.fillText("SECONDS",w/2,h/2+2);
        });
        box(live,brass,0,3.56,-7.08,.6,.18,.06);
        part(live,"plane",label,[0,3.56,-7.038],[.54,1,.135]).setLocalEulerAngles(90,0,0);
        const digits=[-.3,.3].map(dx=>{
            const g=group(live,"Flip digit");g.setLocalPosition(dx,2.78,face);
            const card=(p,m,y,z,flip)=>{const e=part(p,"plane",m,[0,y,z],[W,1,H/2-gap]);e.setLocalEulerAngles(flip?-90:90,0,0);return e;};
            const top=card(g,halves[0][6],H/4,0),low=card(g,halves[1][6],-H/4,0);
            const flap=group(g,"Flap"),front=card(flap,halves[0][6],H/4,.012),back=card(flap,halves[1][6],H/4,-.012,true);
            flap.enabled=false;
            part(g,"cylinder",brass,[0,0,.02],[.018,W+.06,.018]).setLocalEulerAngles(0,0,90);
            return {shown:6,next:6,t:1,top,low,flap,front,back};
        });
        const set=(d,n)=>{
            if(n===d.next)return;
            d.front.render.material=halves[0][d.next];d.back.render.material=halves[1][n];
            d.top.render.material=halves[0][n];d.low.render.material=halves[1][d.next];
            d.shown=d.next;d.next=n;d.t=0;d.flap.enabled=true;d.flap.setLocalEulerAngles(0,0,0);
        };
        return {
            show(sec){set(digits[0],Math.floor(sec/10)%10);set(digits[1],sec%10);},
            tick(dt){
                for(const d of digits){
                    if(d.t>=1)continue;
                    d.t=Math.min(1,d.t+dt/.22);
                    d.flap.setLocalEulerAngles(180*d.t*d.t,0,0);
                    if(d.t>=1){d.flap.enabled=false;d.low.render.material=halves[1][d.next];}
                }
            }
        };
    }
    // Cane poles and loose hooks lying on the bar, kept behind the pond markers.
    function counterTackle(){
        const cane=paint("#c99a52"),cork=paint("#9c6b3c"),brass=paint("#e0b04a"),steel=paint("#b9c0c6"),red=paint("#c8322c");
        const top=.845;
        for(const [px,pz,yaw,len] of [[1.32,3.2,7,1.55],[-1.36,3.27,-9,1.45],[3.55,3.12,-4,1.2],[-3.6,3.15,5,1.2]]){
            const g=group(root,"Cane pole");g.setLocalPosition(px,top,pz);g.setLocalEulerAngles(0,yaw,0);
            part(g,"cylinder",cork,[-len/2+.14,.021,0],[.042,.28,.042]).setLocalEulerAngles(0,0,90);
            part(g,"cylinder",cane,[.14,.013,0],[.026,len-.28,.026]).setLocalEulerAngles(0,0,90);
            for(let k=0;k<4;k++)part(g,"cylinder",brass,[-len/2+.42+k*(len-.5)/4,.017,0],[.034,.012,.034]).setLocalEulerAngles(0,0,90);
            part(g,"cylinder",brass,[-len/2+.33,.036,0],[.07,.03,.07]).setLocalEulerAngles(90,0,0);
        }
        // Each hook lies flat: a shank, a curled bend of short links and a red bead at the eye.
        const hooks=[[.62,3.42,20],[.82,3.24,-62],[-.55,3.36,140],[-.74,3.2,75],[2.02,3.4,-30],[-2.08,3.31,200],[2.2,3.18,110],[-1.95,3.18,-15],[3.05,3.38,60],[-3.1,3.4,-120]];
        for(const [hx,hz,yaw] of hooks){
            const g=group(root,"Loose hook");g.setLocalPosition(hx,top+.005,hz);g.setLocalEulerAngles(0,yaw,0);
            part(g,"cylinder",steel,[0,0,0],[.009,.09,.009]).setLocalEulerAngles(0,0,90);
            for(let k=0;k<5;k++){
                const a=(k+.5)*Math.PI/5,r=.022,link=group(g,"Hook bend");
                link.setLocalPosition(.045+r*Math.sin(a),0,r-r*Math.cos(a));link.setLocalEulerAngles(0,-a*57.3,0);
                part(link,"cylinder",steel,[0,0,0],[.009,.016,.009]).setLocalEulerAngles(0,0,90);
            }
            puff(g,red,-.048,.004,0,.018,.018,.018);
        }
    }
    function reset(){
        clearHits();advancing=false;travel=fromZ=-5.55;moveZ=NaN;moveVx=moveVz=0;
        state="idle";power=delay=elapsed=stage=used=hits=0;charging=false;shot=catching=null;message="";wind=.2;timeLeft=ROUND;revealAt=-1;
        values=pond?[]:[0,0,0,0,0];
        if(pond){
            hook.enabled=false;
            const bag=[...Array.from({length:ducks.length-BIG.length+1},(_,i)=>i+1).filter(n=>n!==100),...BIG];
            for(const item of ducks){
                item.out=false;item.mark.enabled=false;item.d.setLocalScale(item.size,item.size,item.size);item.d.enabled=true;item.value=bag.splice(Math.floor(Math.random()*bag.length),1)[0];
                item.mark.render.material=stamp(item.value);
            }
            clockFace?.show(ROUND);
        }else{bow.enabled=arrow.enabled=false;nextColor();}
    }
    pick(x);reset();
    // Where the camera ray crosses the target's plane, in the lane's local frame.
    function aimAt(o,a){
        const f=(4.65-travel)/(a.z-o.z);
        return {x:(o.x-a.x)*f,y:o.y+(a.y-o.y)*f,z:travel+.105};
    }
    function point(o,a){
        if(state!=="playing")return;
        if(pond){
            const slope=(a.y-o.y)/(a.z-o.z);
            const f=(1.03-o.y)/Math.min(-.001,a.y-o.y);
            let hx=clamp(x-o.x-(a.x-o.x)*f,-3,3),hy=1.03,hz=clamp(z-o.z-(a.z-o.z)*f,-6.3,2.25);
            let best=Infinity;selected=null;
            for(const item of ducks){
                if(item.out)continue;
                const q=item.d.getLocalPosition(),depth=z-q.z-.09*item.size-o.z;
                const ux=x-o.x-(a.x-o.x)*depth/(a.z-o.z),uy=o.y+slope*depth;
                const cy=q.y+.49*item.size;
                const miss=Math.hypot(ux-q.x,uy-cy)/item.size;
                if(miss<.122&&miss<best){
                    best=miss;selected=item;hx=ux;hy=uy;hz=q.z+.09*item.size;
                }
            }
            hook.setLocalPosition(hx-.055,hy+.48*(1-power),hz);
        }else{
            if(!shot)pose((o.x-a.x)/8,(a.y-o.y)/8,power,arrow.enabled,aimAt(o,a));
        }
    }
    function fishing(dt){
        if(state==="playing"){
            if((ripple-=dt)<=0){audio.sfx("pondLapping");ripple=.65+Math.random()*.24;}
            if((chirp-=dt)<=0){audio.sfx("pondCricket");chirp=1.7+Math.random()*3;}
            if((peep-=dt)<=0){audio.sfx("duckPeep",{vel:.5+Math.random()*.4,pitch:.9+Math.random()*.25});peep=1.5+Math.random()*2.5;}
            const before=Math.ceil(timeLeft);
            timeLeft=Math.max(0,timeLeft-dt);
            const sec=Math.ceil(timeLeft);
            if(sec!==before){
                if(sec<=5&&sec>0)audio.sfx("tick");
                if(!sec){
                    audio.sfx("buzzer");charging=false;power=0;hook.enabled=false;message="Time!";
                    if(!catching)state="results";
                }
            }
        }
        clockFace.show(state==="idle"?ROUND:Math.ceil(timeLeft));
        clockFace.tick(dt);
        if(revealAt>=0&&delay<=revealAt){
            if(BIG.includes(catching?.value))audio.sfx("bigReveal",{vel:1,big:catching.value===300});
            revealAt=-1;
        }
        drift(ducks,Math.min(dt,.05),clock);
        for(const {i,d,out,x:px,z:pz,vx,phase} of ducks){
            if(out)continue;
            d.setLocalPosition(px,.573+.018*Math.sin(clock*3+phase),pz);
            d.setLocalEulerAngles(0,34*vx+9*Math.sin(clock+phase),3*Math.sin(clock*2+i));
        }
        if(catching){
            const d=catching.d,t=clamp((catchLen-delay)*2.2,0,1),u=t*t*(3-2*t);
            const size=catching.size*(1-u)+u;
            d.setLocalScale(size,size,size);
            d.setLocalPosition(catching.x*(1-u)+offsets[lane]*(1-.55*2/5.85)*u,
                .573+1.077*u+.28*Math.sin(Math.PI*t),catching.z*(1-u)+2.65*u);
            d.setLocalEulerAngles(-97*u,0,0);
            if(!delay){
                d.enabled=false;catching=null;
                if(timeLeft<=0)state="results";else hook.enabled=true;
            }
        }
    }
    function range(dt){
        for(const a of stuck){
            a.age+=dt;
            a.node.setLocalEulerAngles(9+14*Math.exp(-6*a.age)*Math.sin(a.age*73),a.angle,0);
        }
        if(state==="results")return;
        if(advancing&&!delay){
            startX=lastX;startY=lastY;clearHits();stage++;elapsed=used=hits=0;advancing=false;
            audio.sfx("winch");fromZ=travel;message=stages[stage];delay=.56;
        }
        const a=.69*Math.sin(elapsed*1.75),cycle=elapsed%2.55;
        const endX=stage===1?2.96*Math.sin(a):stage===2?2.28*Math.sin(elapsed*1.57):0;
        const lift=clamp(Math.min(cycle,2.55-cycle)/.63,0,1);
        const endY=stage===1?4.72-2.96*Math.cos(a):stage===4?-1.07+3.24*lift*lift*(3-2*lift):1.87;
        const dest=stage===3?-8-Math.min(4,used)*3.048:-5.55;
        const u=clamp(1-delay/.56,0,1);
        const blend=stage&&used===0?u*u*(3-2*u):1;
        const tx=lastX=startX+(endX-startX)*blend;
        const ty=lastY=startY+(endY-startY)*blend;
        const tz=travel=fromZ+(dest-fromZ)*u*u*(3-2*u);
        const yaw=stage===4?tau*clamp((cycle-.7)/1.12,0,1):0;
        rig(tx,ty,tz,stage===1,yaw);
        if(dt>0&&moveZ===moveZ){
            const vx=(tx-moveX)/dt,vz=(tz-moveZ)/dt,speed=Math.hypot(vx,vz);
            const was=Math.sign(moveVx);
            if(speed>.35&&(rumble-=dt)<=0){audio.sfx("railRoll",{vel:clamp(speed/3,.3,1),pitch:.85+speed*.06});rumble=.24;}
            if(stage===1&&was&&Math.sign(vx)!==was)audio.sfx("ropeCreak",{vel:.7});
            if(stage===2&&was&&Math.sign(vx)!==was)audio.sfx("railStop",{vel:.6});
            if(Math.abs(vz)<.05&&Math.abs(moveVz)>.6)audio.sfx("railStop",{vel:.8});
            if(stage===4&&cycle<lastCycle)audio.sfx("popSpring");
            if(stage===4&&lastCycle<.7&&cycle>=.7)audio.sfx("spinWhirr");
            moveVx=Math.abs(vx)>.05?vx:moveVx;moveVz=vz;
        }
        moveX=tx;moveZ=tz;lastCycle=cycle;
        flag.setLocalPosition(-2.81+wind,3.54,-4.6);
        flag.setLocalEulerAngles(0,0,wind*68);
        if(!shot)return;
        shot.age+=dt;
        const snap=.068;
        const q=Math.min(1,shot.age/snap);
        const time=Math.max(0,shot.age-snap);
        const draw=q<1?shot.draw*Math.cos(q*Math.PI/2):-shot.draw*.13*Math.sin(time*90)*Math.exp(-19*time);
        pose(shot.ax,shot.ay,draw,!shot.start,shot.aim);
        if(q<1)return;
        if(!shot.start){
            shot.start=arrow.getLocalPosition().clone();
            shot.rotation=arrow.getLocalEulerAngles().clone();
        }
        const t=Math.min(1,time/(shot.duration-snap));
        const p=shot.start,r=shot.rotation;
        const dxFly=shot.x-p.x,dyFly=shot.y-p.y,dzFly=tz+.105-p.z;
        const turn=1-Math.pow(1-t,10);
        arrow.setLocalPosition(p.x+dxFly*t,p.y+dyFly*t+.8*t*(1-t),p.z+dzFly*t);
        arrow.setLocalEulerAngles(r.x*(1-turn)+turn*Math.atan2(dyFly+.8*(1-2*t),-dzFly)*57.296,
            r.y*(1-turn)-turn*Math.atan2(dxFly,-dzFly)*57.296,0);
        if(t<1)return;
        const dx=shot.x-tx,dy=shot.y-ty;
        const n=shot.y>.08?faceScore(dx,dy,yaw):0;
        const width=Math.cos(yaw);
        if(shot.y>.08&&Math.abs(width)>=.095&&Math.hypot(dx/width,dy)<=1){
            const node=arrow.clone();target.addChild(node);
            const side=Math.sign(Math.cos(yaw));
            node.setLocalPosition(dx/Math.cos(yaw),dy,side*.105);
            stuck.push({node,age:0,angle:(side>0?0:180)+12});
            audio.sfx("strawStrike",{vel:.8+.04*n});
        }else audio.sfx("rangeMiss");
        arrow.enabled=false;
        values[stage]+=n;used++;if(n)hits++;
        message=n?"+"+n:"Miss";
        shot=null;delay=.66;fromZ=travel;wind=Math.random()*.76-.38;
        if(stage===4&&hits===3){state="results";return;}
        if(stage===3&&used<5)audio.sfx("winch");
        if(stage<4&&used===5){advancing=true;message="Next · "+stages[stage+1];}
    }
    function tick(dt){
        clock+=dt;if(used||!stage||!delay)elapsed+=dt;delay=Math.max(0,delay-dt);
        if(charging)power=Math.min(1,power+dt*(pond?3:1.25));
        if(pond)fishing(dt);
        else{
            if(!delay&&!shot&&!arrow.enabled&&state==="playing"&&!advancing){arrow.enabled=true;nextColor();}
            range(dt);
        }
    }
    const total=()=>values.reduce((a,b)=>a+b,0);
    return {id,x,title,eye,look,counterZ,loaded,tick,point,pick,stationName:px=>title+" · "+(pond?"Pond ":"Lane ")+(nearest(px)+1),get standX(){return eye.x;},fov:pond?49:36,reach:pond?4.94:9.94,
        still(){
            batchStatic(app,title+" static",[...root.children],e=>e===live||waiting.includes(e));
            // 132 ducks, one mesh: drawn as copies in one call, still moved and hidden one by one.
            // Prize stamps stay apart: reset() repaints each one.
            if(pond)instanceRenders(app,"Pond ducks",live,ducks.flatMap(item=>item.d.children.filter(c=>c!==item.mark).flatMap(c=>c.find(e=>e.render))));
        },
        start(){reset();state="playing";if(pond)hook.enabled=true;else bow.enabled=arrow.enabled=true;audio.sfx("roundStart");},
        leave:reset,get state(){return state;},get charging(){return charging;},get power(){return power;},
        green:pond?[.81,1]:[.78,1],get powerLabel(){return pond?"Lower hook · release on a loop":"Draw · release in green";},
        charge(){if(state==="playing"&&!delay&&!shot&&(!pond||timeLeft>0)){charging=true;power=0;message="";}},
        cancelCharge(){charging=false;power=0;},
        release(o,a){
            if(!charging)return;
            point(o,a);charging=false;
            if(pond){
                catching=power>=.78?selected:null;
                audio.sfx("pondSplash",{vel:catching?.7:.45});
                if(catching){
                    const big=BIG.includes(catching.value);
                    catching.out=true;catching.mark.enabled=true;
                    hook.enabled=false;values.push(catching.value);delay=catchLen=big?1.8:1.1;revealAt=catchLen-.42;
                    message=(big?"Gold duck! +":"+")+catching.value;
                    audio.sfx("duckCatch");audio.sfx("duckQuack",{delay:.12,pitch:1/catching.size});
                }else{message="Try again";audio.sfx("rimTock");}
            }else{
                const distance=4.65-travel,f=distance/(a.z-o.z);
                shot={age:0,draw:power,ax:(o.x-a.x)/8,ay:(a.y-o.y)/8,aim:aimAt(o,a),duration:.2+distance*.012,x:(o.x-a.x)*f+wind*distance/12,y:o.y+(a.y-o.y)*f-(1-power)*distance*.13};
                audio.sfx("bowLoose");
            }
            power=0;
        },
        get hud(){return (pond?"Pond ":"Lane ")+(lane+1)+" · "+(pond?(timeLeft>59?"1:00":"0:"+String(Math.ceil(timeLeft)).padStart(2,"0"))+" · Ducks "+values.length:"R"+(stage+1)+" "+stages[stage]+" · "+(stage===4?hits+"/3 hits":(5-used)+" left")+" · Wind "+(wind<0?"←":"→")+Math.round(Math.abs(wind)*10))+"   ·   "+total()+" pts   "+message;},
        get result(){return total()+" pts · "+(fieldPrize(id,total())||"No prize")+" · "+ticketsFor(id,total())+" tickets";},
        get stats(){return {score:total(),stats:pond?{ducks:values.length,best:Math.max(0,...values)}:Object.fromEntries(["still","swing","cross","retreat","pop"].map((key,i)=>[key,values[i]])),extra:{prize:this.result}};},
        destroy(){root.destroy();app.assets.remove(asset);asset.unload();resources.forEach(r=>r.destroy());}
    };
}

function farm(c,w,h){
    const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,"#599dba");sky.addColorStop(.62,"#ffd58b");sky.addColorStop(1,"#9cbb57");
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    function oval(col,x,y,a,b){c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,0,0,tau);c.fill();}
    oval("#fff2b7",1005,159,84,84);
    for(let j=0;j<3;j++)for(let i=0;i<8;i++)oval(["#689079","#648348","#95a24a"][j],i*253,365+j*57,310,170+53*Math.sin(i+j));
    for(let i=0;i<150;i++)oval(i%2?"#436438":"#315a43",Math.random()*w,287+Math.random()*55,32,Math.random()*97);
    c.fillStyle="#a63927";c.fillRect(326,204,333,190);
    c.fillStyle="#73251e";c.fillRect(419,248,129,146);
    c.strokeStyle="#ffdda1";c.lineWidth=11;
    c.strokeRect(419,248,129,146);
    for(const s of [-1,1]){c.beginPath();c.moveTo(484+s*62,250);c.lineTo(484-s*62,392);c.stroke();}
    c.fillStyle="#393e3a";c.beginPath();c.moveTo(280,211);c.lineTo(492,70);c.lineTo(701,211);c.fill();
    c.fillStyle="#ffedb9";c.font="bold 29px Georgia";c.textAlign="center";c.fillText("FLYNN FARMS",491,191);
    oval("#56847b",942,513,739,86);
    for(let i=0;i<9000;i++){c.fillStyle=i%2?"#fffbc013":"#17291012";c.fillRect(Math.random()*w,Math.random()*h,13,3);}
}
