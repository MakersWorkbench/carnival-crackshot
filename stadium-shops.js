import {countryside,runner} from "./shop-paint.js";
import {Asset,Color,Texture} from "playcanvas";
import modelUrl from "./models/stadium-shops.glb?url";
import {dressBooth,BOOTHS} from "./midway-dress.js";

const themes={
    dinedash:["#971022","#ffbc8b","Georgia,serif"],
    griddarts:["#142d29","#ef963b","Rockwell,Georgia,serif"],
    backroad:["#222226","#ff9b17","Arial Black,sans-serif"],
    bombsaway:["#293322","#ebbc53","Stencil,Impact,sans-serif"]
};
const shared=new WeakMap();
export function dressShop(app,root,id,group,solid,finish,fetchModel){
    let pack=shared.get(app);
    if(!pack){
        const asset=new Asset("Stadium Shops","container",{url:modelUrl,filename:"stadium-shops.glb"});
        const ready=fetchModel(modelUrl).then(url=>new Promise((resolve,reject)=>{
            asset.file={url,filename:"stadium-shops.glb"};
            asset.once("error",reject);
            asset.once("load",()=>resolve(asset.resource.instantiateRenderEntity()));
            app.assets.add(asset);app.assets.load(asset);
        }));
        const chase=[],steady=matchMedia("(prefers-reduced-motion: reduce)");
        let time=0;
        const animation=app.on("update",dt=>{
            time=(time+dt)%1.55;
            for(const [phase,m] of chase){
                const wave=.5+.5*Math.cos(2*Math.PI*(phase/6-time/1.55));
                m.emissiveIntensity=steady.matches?2.4:.52+4.4*wave*wave;
                m.update();
            }
        });
        ready.then(()=>{
            for(const entry of asset.resource.materials){
                const m=entry.resource??entry;
                if(m.name.startsWith("Marquee chase lamps "))chase.push([Number(m.name.slice(-1)),m]);
                if(m.name==="Marquee letter lamps"){
                    m.emissive.set(1,.71,.33);m.emissiveIntensity=5;m.update();
                }
            }
        });
        pack={asset,ready,count:0,animation};shared.set(app,pack);
    }
    pack.count++;
    const loaded=pack.ready.then(model=>{
        const parts=model.find(e=>e.name.startsWith(id+" ")&&e.render);
        if(!parts.length)throw Error("Missing booth "+id);
        for(const part of parts){
            part.reparent(root);part.setLocalPosition(0,0,0);
        }
    });
    const [bg,accent,font]=themes[id],grid=id==="griddarts";
    const resources=[];
    function art(name,w,h,pos,size,draw,glow=.78,parent=root){
        const c=document.createElement("canvas");c.width=w;c.height=h;
        draw(c.getContext("2d",{willReadFrequently:true}),w,h);
        const tex=new Texture(app.graphicsDevice,{name,srgb:true,anisotropy:4});tex.setSource(c);
        const m=finish(name,"#ffffff",.35);
        m.diffuseMap=m.emissiveMap=tex;m.emissive.set(glow,glow,glow);m.update();
        resources.push(m,tex);return solid(parent,name,"box",m,pos,size);
    }
    const air=id==="bombsaway",road=id==="backroad";
    const rug=art("Worn woven runner",1024,480,[0,.094,air?.9:id==="dinedash"?1.36:-.27],[air?4.01:5.6,air?3.36:id==="dinedash"?3.11:5.66,.021],
        (c,w,h)=>runner(id,c,w,h),.23);
    rug.setLocalEulerAngles(-90,0,0);
    // A second bound mat covers the worn boards on the approach side.
    solid(root,"Walkup runner","box",rug.render.material,[0,.066,5.5],[6.87,2.35,.021])
        .setLocalEulerAngles(-90,0,0);
    if(road){
        const mural=art("Painted county road",2048,1024,[0,2.52,-7.081],[9.58,4.9,.03],countryside,.59);
        for(const side of [-1,1]){
            solid(root,"Pasture panorama","box",mural.render.material,[side*4.749,2.52,-1.41],[11.31,4.9,.029])
                .setLocalEulerAngles(0,-side*90,0);
        }
    }
    for(const [y,z,range,power] of [[5.87,5.99,4.95,1.65],[4.1,-2.15,4.5,.97]]){
        const wash=group(root,"Marquee spill");wash.setLocalPosition(0,y,z);
        wash.addComponent("light",{type:"omni",color:new Color(1,.76,.48),range,intensity:power});
    }
    function placard(text,pos,width,height,field,ink){
        art(text,768,160,pos,[width,height,.022],(c,w,h)=>{
            c.fillStyle=field;c.fillRect(0,0,w,h);
            c.strokeStyle=c.fillStyle=ink;c.lineWidth=5;c.strokeRect(7,7,w-14,h-14);
            c.font="900 98px "+font;c.textAlign="center";c.textBaseline="middle";
            c.fillText(text,w/2,84,700);
        },.48);
    }
    if(air||road||grid){
        placard(air?"★  ARMY AIR FORCES  ★":road?"◀   COUNTY ROUTE 08   ▶":"ALLEY   •   NO PARKING",
            [0,.477,4.158],3.21,.58,bg,air?"#eee1b2":accent);
        for(const side of [-1,1]){
            placard(air?(side<0?"50   •   SMALL":"100   •   GRAND"):road?(side<0?"ROAD WORK":"DETOUR  ▶"):(side<0?"25 DARTS":"60 SECONDS"),
                [side*2.57,.477,4.158],1.65,.42,road?"#ff9610":grid?"#d6caa8":"#444936",air?"#ffdc83":"#251e17");
        }
    }
    if(air){
        for(const x of [-3,0,3]){
            placard("★   FIELD  0"+(x/3+2)+"   ★",[x,2.52,-6.81],2.43,.51,"#394638","#f3da97");
            for(const side of [-1,1])placard("U.S.  ★",[x+side*.59,1.84,-6.81],.93,.23,"#394638","#bcb28a");
        }
    }
    for(const x of [-3.55,3.55,0]){
        const light=group(root,"Warm booth wash");
        light.setLocalPosition(x,x?3.26:3.8,x?3.07:-.93);
        light.addComponent("light",{type:"omni",color:new Color(1,.82,.62),range:x?5.4:7,intensity:(grid)?1.55:2.6});
    }
    // Midway Two finishing: slat wainscot, counter inlay, prize battens (midway-dress.js).
    resources.push(dressBooth(app,root,BOOTHS[id],fetchModel));
    return {loaded,art,destroy(){
        resources.forEach(r=>r.destroy());
        if(--pack.count===0){
            pack.animation.off();pack.ready.then(m=>m.destroy());app.assets.remove(pack.asset);pack.asset.unload();shared.delete(app);
        }
    }};
}
