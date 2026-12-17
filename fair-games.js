import {Vec3,Texture,Mesh,MeshInstance} from "playcanvas";
import {awardFor} from "./prizes.mjs";
import { batchStatic } from "./static-batch.js";
import {STADIUM} from "./football-pass.mjs";
import {dressShop} from "./stadium-shops.js";
import {DINER_TIERS,BALL_R,CENTRE,MEDIUM,THROWS,CUP_BONUS,plateHit,platePoints,shuffledPlateNumbers} from "./dine-dash.mjs";
import {BallPitch,pitchSpeed} from "./ball-pitch.mjs";


export function mountFairGame(app,world,group,solid,finish,audio,fetchModel){
    const title="Dine & Dash",id="dinedash",x=-40.5,root=group(world,title);
    root.setLocalPosition(x,0,STADIUM.z);
    const shop=dressShop(app,root,id,group,solid,finish,fetchModel);
    const device=app.graphicsDevice;
    const cream=finish("Bone china","#fff8e9",.83),chrome=finish("Chrome","#bfcdd7",.96);
    const ruby=finish("Cherry","#bc1c34",.6),ink=finish("Willow","#21457c",.55);
    const z=-3.35,back=-3.3,plates=[],cups=[],shards=[],counterZ=STADIUM.counterZ,owned=[];
    const eye=new Vec3(x,1.82,counterZ),look=new Vec3(x,2.12,STADIUM.z+z);
    // One transfer per number: willow border, gilt bands, the number in the well inside a gilt centre ring.
    function transfer(num){
        const c=document.createElement("canvas");c.width=c.height=512;
        const g=c.getContext("2d");g.fillStyle="#fff8e8";g.fillRect(0,0,512,512);g.translate(256,256);
        for(const [radius,line,color] of [[250,8,"#be8432"],[238,4,"#203872"],[192,10,"#203872"],[181,3,"#c79642"]]){
            g.beginPath();g.arc(0,0,radius,0,2*Math.PI);g.strokeStyle=color;g.lineWidth=line;g.stroke();
        }
        for(let j=0;j<24;j++){
            g.rotate(Math.PI/12);g.fillStyle="#214784";
            for(const s of [-1,1]){g.beginPath();g.ellipse(s*10,214,6,14,s*.68,0,Math.PI*2);g.fill();}
            g.fillStyle="#bf3034";g.beginPath();g.arc(0,200,6,0,Math.PI*2);g.fill();
        }
        g.beginPath();g.arc(0,0,CENTRE*251,0,2*Math.PI);g.strokeStyle="#c79642";g.lineWidth=7;g.stroke();
        g.font="bold 150px Georgia";g.textAlign="center";g.textBaseline="middle";
        g.lineWidth=10;g.strokeStyle="#c79642";g.strokeText(String(num),0,10);g.fillStyle="#1d3c74";g.fillText(String(num),0,10);
        const tex=new Texture(device,{name:"Diner plate "+num,srgb:true,anisotropy:4});tex.setSource(c);
        const m=finish("Diner plate "+num,"#ffffff",.86);m.diffuseMap=tex;m.update();owned.push(m,tex);return m;
    }
    // A china plate turned on the lathe, facing +z: shallow well, rim rising to a rolled edge, foot ring behind.
    // The front takes the transfer by planar UVs; the back maps to the plain cream corner.
    const profile=[[0,.004],[.56,.004],[.64,.01],[.84,.021],[.96,.026],[1,.022],[.995,.014],[.9,.008],[.66,-.003],
        [.6,-.013],[.53,-.013],[.5,-.005],[0,-.005]];
    function plateMesh(R,seg=40){
        const pts=profile.map(([r,zz])=>[r*R,zz]),pos=[],nor=[],uv=[],idx=[];
        const n2=pts.map((p,i)=>{let nx=0,nz=0;
            for(const [a,b] of [[pts[i-1],p],[p,pts[i+1]]]){if(!a||!b)continue;const dr=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dr,dz)||1;nx+=-dz/l;nz+=dr/l;}
            const l=Math.hypot(nx,nz)||1;return [nx/l,nz/l];});
        for(let i=0;i<pts.length;i++)for(let j=0;j<=seg;j++){
            const a=j/seg*Math.PI*2,c=Math.cos(a),s=Math.sin(a),[r,zz]=pts[i],[nr,nz]=n2[i];
            pos.push(r*c,r*s,zz);nor.push(nr*c,nr*s,nz);
            if(nz>0||i<6)uv.push(.5+r*c/(2*R)*.98,.5-r*s/(2*R)*.98);else uv.push(.015,.015);
        }
        const w=seg+1;
        for(let i=0;i<pts.length-1;i++)for(let j=0;j<seg;j++){
            const a=i*w+j,b=(i+1)*w+j;idx.push(a,b,b+1,a,b+1,a+1);
        }
        const mesh=new Mesh(device);mesh.setPositions(pos);mesh.setNormals(nor);mesh.setUvs(0,uv);mesh.setIndices(idx);mesh.update();
        owned.push(mesh);return mesh;
    }
    const numbers=shuffledPlateNumbers(DINER_TIERS.reduce((sum,t)=>sum+t.n,0));
    for(const t of DINER_TIERS){
        const mesh=plateMesh(t.R),spacing=2*t.R+.06,railY=t.y+t.R+.05;
        // tier rail just behind the hooks, its ends in the rack's slanted side posts
        solid(root,"Rack rail","box",chrome,[0,railY,t.z-.035],[5.36,.025,.025]);
        for(let j=0;j<t.n;j++){
            const px=(j-(t.n-1)/2)*spacing;
            solid(root,"Hook","box",chrome,[px,(railY+t.y+t.R)/2,t.z-.022],[.012,railY-t.y-t.R+.012,.012]);
            solid(root,"Hook clip","box",chrome,[px,t.y+t.R-.004,t.z+.004],[.034,.022,.05]);
            const plate=group(root,"Oscar's porcelain");plate.setLocalPosition(px,t.y,t.z);
            const num=numbers.pop();
            plate.addComponent("render",{meshInstances:[new MeshInstance(mesh,transfer(num))]});
            plates.push({plate,px,y:t.y,z:t.z,R:t.R,num,spin:null});
        }
    }
    // Slanted side posts from the floor, through the rail ends, leaning back toward the shelves.
    const [lo,hi]=[DINER_TIERS[0],DINER_TIERS[3]].map(t=>[t.y+t.R+.05,t.z-.035]),slope=(hi[1]-lo[1])/(hi[0]-lo[0]);
    for(const s of [-1,1])solid(root,"Rack post","box",chrome,[s*2.7,1.5,lo[1]+(1.5-lo[0])*slope],[.045,3.05*Math.hypot(1,slope),.045])
        .setLocalEulerAngles(Math.atan(slope)*180/Math.PI,0,0);
    // The old plate shelves keep their rails and carry the spare china: stacks of plates and the coffee cups.
    for(let row=0;row<3;row++){
        const shelf=1.32+row*.694;
        solid(root,"Plate rail","box",chrome,[0,shelf,z],[6.66,.071,.45]);
        solid(root,"Red inlay","box",ruby,[0,shelf,z+.23],[6.63,.027,.016]);
        for(const [k,sx] of [-2.45,-1.25,-.05,1.15,2.35].entries()){
            const h=.07+((k+row)%3)*.035,top=shelf+.0375;
            solid(root,"Plate stack","cylinder",cream,[sx+(row-1)*.18,top+h/2,z-.02],[.3,h,.3]);
            solid(root,"Stack band","cylinder",ink,[sx+(row-1)*.18,top+h*.75,z-.02],[.31,.008,.31]);
        }
        // The secret coffee cups at the shelf ends still break for two points.
        const px=row===1?-3.125:3.125,y=shelf+.165,cup=group(root,"Coffee cup");
        cup.setLocalPosition(px,y,z);
        solid(cup,"Cup","cylinder",cream,[0,0,0],[.256,.26,.256]);
        solid(cup,"Band","cylinder",ink,[0,.091,0],[.26,.022,.26]);
        for(let j=0;j<9;j++){
            const a=j*Math.PI/8;
            solid(cup,"Handle","sphere",cream,[.119+.092*Math.sin(a),.087*Math.cos(a),0],[.049,.05,.045]);
        }
        cups.push({plate:cup,px,y,z,rx:.152,ry:.13});
    }
    for(let i=0;i<16;i++)shards.push(solid(root,"Chip","box",i%4?cream:ink,[0,0,0],[.07+i%3*.034,.035,.08]));
    const ball=solid(root,"Throwing ball","sphere",ruby,[0,0,0],[2*BALL_R,2*BALL_R,2*BALL_R]);
    const pitch=new BallPitch();
    let deadline=0,state,score,hits,cupsBroken,thrown,flight,burst,feedback,sidePull;
    function reset(){
        state="idle";score=hits=cupsBroken=thrown=sidePull=0;pitch.release();flight=burst=null;feedback="";
        plates.forEach(p=>{p.plate.enabled=true;p.spin=null;p.plate.setLocalEulerAngles(0,0,0);});cups.forEach(c=>c.plate.enabled=true);
        shards.forEach(s=>s.enabled=false);ball.enabled=false;
    }
    reset();
    // Once every model and prop is in: one draw per material, leaving the plates, shards and ball the game hides and throws.
    const still=()=>{const moving=new Set([...plates.map(p=>p.plate),...cups.map(c=>c.plate),...shards,ball]);batchStatic(app,title+" static",[...root.children],e=>moving.has(e));
        // Each coffee cup (cup and nine handle beads in cream, one ink band) becomes two draws that still break as one.
        for(const {plate} of cups)batchStatic(app,"Coffee cup static",[...plate.children]);};
    return {id,title,x,eye,look,pick(){},still,standX:x,reach:4.94,counterZ,loaded:shop.loaded,fov:39,
        get seconds(){return (deadline-performance.now())/1000;},get state(){return state;},get power(){return pitch.power;},get charging(){return pitch.charging;},
        showGreen:true,green:[MEDIUM,1],
        get powerLabel(){
            if(!pitch.charging)return "Hold LMB · pull straight down · release";
            if(pitch.power<=MEDIUM)return "Pull past 50%";
            if(Math.abs(sidePull)>.025)return sidePull<0?"Throw veers left":"Throw veers right";
            return "Release to throw";
        },
        start(){reset();deadline=performance.now()+60000;state="playing";audio.sfx("roundStart");},leave:reset,
        charge(){if(state==="playing"&&!flight&&!pitch.charging){sidePull=0;pitch.begin();audio.sfx("windup");}},
        setPull(p){pitch.setPull(p);},
        setSidePull(p){
            if(!pitch.charging)return;
            // Keep the furthest deviation from the starting line, even if the mouse comes back.
            const deviation=Math.max(-1,Math.min(1,p));
            if(Math.abs(deviation)>Math.abs(sidePull))sidePull=deviation;
        },
        cancelCharge(){pitch.release();},
        release(origin,aim){
            if(!pitch.charging)return;
            const power=pitch.release();
            thrown++;
            // Follow the aim ray tier by tier, front (lowest) first; the first plate it meets takes the ball.
            // Strong pitches stay on target even at full pull. Only soft tosses fall short.
            const direction=aim.clone().sub(origin).normalize(),speed=pitchSpeed(power);
            direction.x+=sidePull*.18;
            direction.normalize();
            const timeTo=zz=>(STADIUM.z+zz-origin.z)/(speed*direction.z);
            const at=zz=>{
                const t=timeTo(zz),drop=4.905*t*t*Math.max(0,1-power/MEDIUM);
                return [origin.x-x+direction.x*speed*t,origin.y+direction.y*speed*t-drop];
            };
            let end=null;
            for(const t of DINER_TIERS){
                const [hx,hy]=at(t.z);
                for(const p of plates){
                    if(p.z!==t.z||!p.plate.enabled)continue;
                    const distance=Math.hypot(p.px-hx,p.y-hy);
                    if(end&&distance>=end.distance)continue;
                    const kind=plateHit(distance,p.R,power);
                    if(kind!=="miss")end={dx:hx,dy:hy,z:t.z+.03,p,distance,kind};
                }
                if(end)break;
            }
            if(!end){const [hx,hy]=at(z),c=cups.find(c=>c.plate.enabled&&Math.hypot((c.px-hx)/(c.rx+.065),(c.y-hy)/(c.ry+.065))<1);
                end={dx:hx,dy:hy,z:c?z:back,c};}
            flight={t:0,duration:timeTo(end.z),power,...end};
            ball.setLocalPosition(0,1.44,4.19);
            ball.enabled=true;audio.sfx("throw",{vel:power});
        },
        tick(dt){
            if(burst){burst.t+=dt;shards.forEach((s,i)=>{const t=burst.t;
                s.setLocalPosition(burst.x+Math.cos(i*2.4)*t*1.7,burst.y+t*(1+i%4*.45)-5*t*t,burst.z+t*(.3+i%3*.45));
                s.setLocalEulerAngles(i*27+t*260,i*15,t*190);s.enabled=t<.72;});if(burst.t>.72)burst=null;}
            for(const p of plates)if(p.spin){
                p.spin.t+=dt;const u=Math.min(1,p.spin.t/1.6);
                p.plate.setLocalEulerAngles(0,p.spin.dir*720*(1-(1-u)**3),0);if(u>=1)p.spin=null;
            }
            pitch.tick(dt);
            if(state==="playing"&&!flight&&performance.now()>=deadline){pitch.release();state="results";audio.sfx("buzzer");}
            if(!flight)return;
            const f=flight;f.t+=dt;const t=Math.min(1,f.t/f.duration);
            const height=1.44*(1-t)+f.dy*t+4.905*f.duration**2*t*(1-t);
            ball.setLocalPosition(f.dx*t,height,4.19*(1-t)+f.z*t);
            if(t<1&&height>BALL_R)return;
            const p=f.p,kind=f.c?"cup":f.kind??"miss",pts=f.c?CUP_BONUS:p?platePoints(kind,p.num):0;
            if(f.c){f.c.plate.enabled=false;burst={x:f.c.px,y:f.c.y,z,t:0};score+=pts;cupsBroken++;}
            if(kind==="centre"||kind==="break"){p.plate.enabled=false;p.spin=null;burst={x:p.px,y:p.y,z:p.z,t:0};score+=pts;hits++;}
            else if(kind==="spin")p.spin={t:0,dir:f.dx<p.px?-1:1};
            feedback=kind==="cup"?"Secret coffee bonus! +"+pts:kind==="centre"?"Dead centre! +"+pts:kind==="break"?"Smashed! +"+pts:kind==="spin"?(f.power<=MEDIUM?"Too soft · plate spun":"Glancing hit · plate spun"):"Miss";
            audio.sfx(pts?"plateBreak":kind==="spin"?"chinaSpin":"ballFloor",{cup:kind==="cup"});ball.enabled=false;flight=null;if(thrown===THROWS)state="results";
        },
        get hud(){return score+(score===1?" point · ":" points · ")+(THROWS-thrown)+(thrown===THROWS-1?" ball left":" balls left")+(feedback?" · "+feedback:"");},
        get result(){const a=awardFor("dinedash",{score,stats:{}});return score+(score===1?" point · ":" points · ")+(a?a.name+" · "+a.tickets+" tickets":"No prize");},
        get stats(){return {score,stats:{hits,cups:cupsBroken,thrown},extra:{prize:this.result}};},
        destroy(){root.destroy();shop.destroy();[cream,chrome,ruby,ink].forEach(m=>m.destroy());owned.forEach(o=>o.destroy());}
    };
}
