import {Vec3} from "playcanvas";
import {awardFor} from "./prizes.mjs";
import { batchStatic } from "./static-batch.js";
import {STADIUM} from "./football-pass.mjs";
import {dressShop} from "./stadium-shops.js";

export function mountFairGame(app,world,group,solid,finish,audio,fetchModel){
    const title="Dine & Dash",id="dinedash",x=-40.5,root=group(world,title);
    root.setLocalPosition(x,0,STADIUM.z);
    const shop=dressShop(app,root,id,group,solid,finish,fetchModel);
    const cream=finish("Bone china","#fff8e9",.83),chrome=finish("Chrome","#bfcdd7",.96);
    const ruby=finish("Cherry","#bc1c34",.6),ink=finish("Willow","#21457c",.55);
    const z=-3.35,plates=[],shards=[],counterZ=STADIUM.counterZ;
    const eye=new Vec3(x,1.82,counterZ),look=new Vec3(x,2.21,STADIUM.z+z);
    function pattern(c,w){
        c.translate(w/2,w/2);
        c.fillStyle="#fff8e8";c.beginPath();c.arc(0,0,255,0,2*Math.PI);c.fill();
        for(const [radius,line,color] of [[241,11,"#be8432"],[228,4,"#203872"],[184,12,"#203872"],[173,3,"#c79642"]]){
            c.beginPath();c.arc(0,0,radius,0,2*Math.PI);c.strokeStyle=color;c.lineWidth=line;c.stroke();
        }
        for(let j=0;j<24;j++){
            c.rotate(Math.PI/12);c.fillStyle="#214784";
            for(const s of [-1,1]){
                c.beginPath();c.ellipse(s*10,207,6,15,s*.68,0,Math.PI*2);c.fill();
            }
            c.fillStyle="#bf3034";c.beginPath();c.arc(0,193,6,0,Math.PI*2);c.fill();
        }
        c.fillStyle="#284576";c.font="italic bold 94px Georgia";c.textAlign="center";c.fillText("O",0,32);
    }
    const face=shop.art("Willow & gilt",512,512,[0,0,0],[1,1,1],pattern,.32);
    const glaze=face.render.material;face.destroy();
    // UVs on the cylinder cap are inset. A transparent square carries the full printed transfer.
    glaze.opacityMap=glaze.diffuseMap;glaze.opacityMapChannel="a";glaze.alphaTest=.5;glaze.update();
    for(const [row,[rx,ry,count]] of [[.393,.236,7],[.283,.283,8],[.206,.206,9]].entries()){
        const shelf=1.32+row*.694;
        solid(root,"Plate rail","box",chrome,[0,shelf,z],[6.66,.071,.45]);
        solid(root,"Red inlay","box",ruby,[0,shelf,z+.23],[6.63,.027,.016]);
        for(let j=0;j<count;j++){
            const px=(j-(count-1)/2)*5.29/(count-1),y=shelf+.035+ry;
            const plate=group(root,"Oscar's porcelain");plate.setLocalPosition(px,y,z);
            solid(plate,"Dish","cylinder",cream,[0,0,0],[rx*2,.06,ry*2]).setLocalEulerAngles(90,0,0);
            solid(plate,"Transfer","box",glaze,[0,0,.032],[rx*2,ry*2,.003]);
            plates.push({plate,px,y,rx,ry,points:1});
        }
        const px=row===1?-3.125:3.125,y=shelf+.165,plate=group(root,"Coffee cup");
        plate.setLocalPosition(px,y,z);
        solid(plate,"Cup","cylinder",cream,[0,0,0],[.256,.26,.256]);
        solid(plate,"Band","cylinder",ink,[0,.091,0],[.26,.022,.26]);
        for(let j=0;j<9;j++){
            const a=j*Math.PI/8;
            solid(plate,"Handle","sphere",cream,[.119+.092*Math.sin(a),.087*Math.cos(a),0],[.049,.05,.045]);
        }
        plates.push({plate,px,y,rx:.152,ry:.13,points:2});
    }
    for(let i=0;i<16;i++)shards.push(solid(root,"Chip","box",i%4?cream:ink,[0,0,0],[.07+i%3*.034,.035,.08]));
    const ball=solid(root,"Throwing ball","sphere",ruby,[0,0,0],[.17,.17,.17]);
    let state,score,hits,thrown,charging,power,age,flight,burst,feedback;
    function reset(){
        state="idle";score=hits=thrown=power=0;charging=false;flight=burst=null;feedback="";
        plates.forEach(p=>p.plate.enabled=true);shards.forEach(s=>s.enabled=false);ball.enabled=false;
    }
    reset();
    // Once every model and prop is in: one draw per material, leaving the plates, shards and ball the game hides and throws.
    const still=()=>{const moving=new Set([...plates.map(p=>p.plate),...shards,ball]);batchStatic(app,title+" static",[...root.children],e=>moving.has(e));
        // Each coffee cup (cup and nine handle beads in cream, one ink band) becomes two draws that still break as one.
        for(const {plate} of plates)if(plate.name==="Coffee cup")batchStatic(app,"Coffee cup static",[...plate.children]);};
    return {id,title,x,eye,look,pick(){},still,standX:x,reach:4.94,counterZ,loaded:shop.loaded,fov:39,
        get state(){return state;},get power(){return power;},get charging(){return charging;},
        get powerLabel(){return charging?"Release to throw":"Hold LMB for power";},
        start(){reset();state="playing";audio.sfx("roundStart");},leave:reset,
        charge(){if(state==="playing"&&!flight&&!charging){age=power=0;charging=true;}},
        cancelCharge(){charging=false;power=0;},
        release(origin,aim){
            if(!charging)return;charging=false;thrown++;
            const scale=(STADIUM.z+z-origin.z)/Math.min(-.01,aim.z-origin.z);
            flight={t:0,dx:origin.x-x+(aim.x-origin.x)*scale,dy:origin.y+(aim.y-origin.y)*scale+(power-.6)*.8};
            ball.enabled=true;audio.sfx("throw");power=0;
        },
        tick(dt){
            if(burst){burst.t+=dt;shards.forEach((s,i)=>{const t=burst.t;
                s.setLocalPosition(burst.x+Math.cos(i*2.4)*t*1.7,burst.y+t*(1+i%4*.45)-5*t*t,z+t*(.3+i%3*.45));
                s.setLocalEulerAngles(i*27+t*260,i*15,t*190);s.enabled=t<.72;});if(burst.t>.72)burst=null;}
            if(charging){age+=dt;power=1-Math.abs(1-age%2);}
            if(!flight)return;
            const f=flight;f.t+=dt;const t=Math.min(1,f.t/.78);
            ball.setLocalPosition(f.dx*t,1.44*(1-t)+f.dy*t+Math.sin(t*Math.PI)*1.08,4.19*(1-t)+z*t);
            if(t<1)return;
            const p=plates.find(p=>p.plate.enabled&&Math.hypot((p.px-f.dx)/(p.rx+.065),(p.y-f.dy)/(p.ry+.065))<1);
            if(p){p.plate.enabled=false;burst={x:p.px,y:p.y,t:0};score+=p.points;hits++;}
            feedback=p?(p.points===2?"Secret coffee bonus! +2":"+1"):"Miss";
            audio.sfx(p?"plateBreak":"ballFloor");ball.enabled=false;flight=null;if(thrown===3)state="results";
        },
        get hud(){return score+" points · "+(3-thrown)+" balls left · "+feedback;},
        get result(){const a=awardFor("dinedash",{score,stats:{}});return score+(score===1?" point · ":" points · ")+(a?a.name+" · "+a.tickets+" tickets":"No prize");},
        get stats(){return {score,stats:{hits,thrown},extra:{prize:this.result}};},
        destroy(){root.destroy();shop.destroy();[cream,chrome,ruby,ink].forEach(m=>m.destroy());}
    };
}
