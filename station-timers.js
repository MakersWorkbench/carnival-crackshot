import {Texture} from "playcanvas";
import {LANES,FROG_X} from "./football-pass.mjs";
import { liveCanvas } from "./memory-trim.js";

// Each clock costs one plane. Idle stations share a texture for each duration.
// Only the selected lane flips. Both Mallard clocks mirror the same display.
export function mountTimers(app,world,group,solid,finish,games,controller){
    const root=group(world,"Station timers"), faces=new Map(), clocks=[];
    function face(key,n){
        if(faces.has(key))return faces.get(key);
        const canvas=document.createElement("canvas");canvas.width=384;canvas.height=144;
        const ctx=canvas.getContext("2d"),tex=new Texture(app.graphicsDevice,{name:"Split flaps",srgb:true,mipmaps:true});
        const material=finish("Station timer","#ffffff",.12);
        function draw(previous,next,t){
            ctx.fillStyle="#c49a53";ctx.fillRect(0,0,384,144);
            ctx.fillStyle="#34231d";ctx.fillRect(5,5,374,134);
            ctx.font="bold 112px monospace";ctx.textAlign="center";ctx.textBaseline="middle";
            ctx.fillStyle="#ffe6ac";ctx.fillText(":",133,67);
            const digits=s=>String(Math.floor(s/60))+String(s%60).padStart(2,"0");
            const old=digits(previous),now=digits(next);
            [64,202,316].forEach((x,i)=>{
                function flap(d,top,scale){
                    ctx.save();ctx.translate(x,72);ctx.scale(1,scale);
                    ctx.beginPath();ctx.rect(-51,top?-60:1,102,59);ctx.clip();
                    ctx.fillStyle=top?"#252729":"#101317";ctx.fillRect(-51,-60,102,120);
                    ctx.fillStyle="#fff3cd";ctx.fillText(d,0,3);ctx.restore();
                }
                flap(now[i],true,1);flap(t<.5?old[i]:now[i],false,1);
                if(old[i]!==now[i] && t<1)flap(t<.5?old[i]:now[i],t<.5,Math.abs(Math.cos(t*Math.PI)));
            });
        }
        draw(n,n,1);tex.setSource(liveCanvas(canvas));
        material.diffuseMap=material.emissiveMap=tex;material.emissive.set(.65,.65,.65);material.update();
        const f={material,tex,draw,n,t:1};faces.set(key,f);return f;
    }
    function add(id,x,y,z,yaw=0,lane=null,duration=60,width=1.44){
        const game=id==="mallard"?null:games.find(g=>g.id===id);
        const idle=face(duration,duration);
        const panel=solid(root,id+" timer","plane",idle.material,[x,y,z],[width,1,width*.375]);
        panel.setLocalEulerAngles(90,yaw,0);
        clocks.push({game,panel,id,idle,lane,duration,current:idle});
    }
    add("beaver",-40.7,2.64,22.1,180);
    add("mallard",-9.32,3.83,-1.35,80);
    add("mallard",-.68,3.83,-1.35,-80);
    add("bottle",30.2,2.95,25.25,180);
    add("dinedash",-40.5,3.32,34.36);
    [-3,0,3].forEach((dx,i)=>{
        add("bombsaway",-9.6+dx,3.14,30.93,0,i);
        add("backroad",-19.9+dx,4.66,30.73,0,i,60,1.2);
        add("griddarts",-30.2+dx,.86,33.64,0,i,60,1.02);
        add("football",LANES[i],3.32,30.74,0,i);
        add("frogbog",FROG_X+dx*3.1/3,2.12,33.2,0,i,90);
    });
    [-3.45,-1.15,1.15,3.45].forEach((dx,i)=>add("axemarks",-39.9-dx,.97,69.53,180,i,45,1.28));
    const live=face("active",60);
    return {
        tick(dt){
            let seconds=null;
            for(const c of clocks){
                const g=c.game, state=g?g.state:controller.round.phase;
                const active=(state==="playing"||state==="results")&&(c.lane===null||g?.lane===c.lane);
                const display=active?live:c.idle;
                if(c.current!==display){c.panel.render.material=display.material;c.current=display;}
                if(active)seconds=state==="results"?0:Math.max(0,Math.min(c.duration,Math.ceil(g?g.seconds:controller.round.remaining)));
            }
            if(seconds===null)return;
            if(seconds!==live.n){live.prev=live.n;live.t=seconds===live.n-1?0:.99;live.n=seconds;}
            if(live.t<1){live.t=Math.min(1,live.t+dt/.24);live.draw(live.prev,live.n,live.t);live.tex.upload();}
        },
        destroy(){root.destroy();for(const f of faces.values()){f.material.destroy();f.tex.destroy();}}
    };
}
