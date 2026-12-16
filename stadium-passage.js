import { Color, Texture } from "playcanvas";
import { brushes } from "./shop-paint.js";
import { passageCenter, wallOffset } from "./passage-visibility.mjs";

// Continuous scenic drops, painted in the same palette as the old ticket stock.
// Apply the scenic paint palette at runtime, preserving the supplied mark and its alpha.
function printLogo(c,image) {
    const stamp=document.createElement("canvas");
    const w=stamp.width=840,h=stamp.height=Math.round(w*image.naturalHeight/image.naturalWidth);
    const ctx=stamp.getContext("2d");
    ctx.drawImage(image,0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h),data=pixels.data;
    for(let i=0;i<data.length;i+=4){
        const blue=Math.min(1,Math.max(0,(data[i+2]-data[i]-14)/144));
        data[i]=255;data[i+1]=238-71*blue;data[i+2]=181-126*blue;
    }
    ctx.putImageData(pixels,0,0);
    c.drawImage(stamp,2048-w/2,568-h/2,w,h*1.077);
}

function paint(east,logo) {
    const sheet=document.createElement("canvas"), w=sheet.width=4096,h=sheet.height=1024;
    const c=sheet.getContext("2d"), {patch,oval,wear,rand}=brushes(c,east?573:835);
    const ink="#14273a", butter="#ffdf93", red="#bc392d", teal="#177276", gold="#eba442";
    function rect(color,x,y,a,b){ c.fillStyle=color;c.fillRect(x,y,a,b); }
    function ring(color,x,y,r,l){
        c.strokeStyle=color;c.lineWidth=l;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.stroke();
    }
    function star(x,y,r,color){
        const pts=[];
        for(let i=0;i<10;i++){
            const a=Math.PI*i/5, s=i%2?r*.43:r;
            pts.push(x+s*Math.sin(a),y-s*Math.cos(a));
        }
        patch(color,...pts);
    }
    const sky=c.createLinearGradient(0,0,0,920);
    sky.addColorStop(0,east?"#14304d":"#204352");sky.addColorStop(.49,east?"#815273":"#408989");sky.addColorStop(1,"#f39250");
    rect(sky,0,0,w,h);
    for(let i=0;i<60;i++){
        const ray=a=>[2048+Math.cos(a)*3000,600+Math.sin(a)*3000];
        patch("#fff4ae17",2048,600,...ray(i*.105),...ray(i*.105+.047));
    }
    for(let i=0;i<230;i++)star(rand()*w,rand()*650,3+rand()*11,butter);
    for(let i=0;i<39;i++){
        const x=rand()*w,y=490+rand()*325;
        for(let j=-2;j<=2;j++)oval("#ffcb8888",x+j*51,y,93,65-24*Math.abs(j));
    }
    function tent(x,y,r){
        rect(ink,x-r,y-150,2*r,160);
        rect(ink,x-4,y-r-188,8,122);
        patch(red,x,y-r-190,x+139,y-r-165,x,y-r-129);
        for(let i=-6;i<6;i++){
            const a=i*r/6,b=(i+1)*r/6,color=i%2?butter:red;
            const peak=t=>y-105-r*(1-Math.sqrt(Math.abs(t/r)));
            patch(color,x+a,y-90,x+a,peak(a),x+b,peak(b),x+b,y-90);
            oval(color,x+(a+b)/2,y-91,r/12+1,32);
            rect(i%2?gold:red,x+a,y-53,9,66);
            oval(butter,x+(a+b)/2,y-87,7,7);
        }
    }
    function wheel(x,r){
        const y=845-r;
        patch(ink,x-r*.64,935,x,y-40,x+r*.64,935,x+r*.47,935,x,y+95,x-r*.47,935);
        for(const radius of [r,r-28,r*.53])ring(ink,x,y,radius,13);
        ring(gold,x,y,r-13,8);
        for(let i=0;i<24;i++){
            const a=i*Math.PI/12,u=x+r*Math.cos(a),v=y+r*Math.sin(a);
            patch(ink,x-6,y-6,u-3,v+3,u+3,v-3,x+6,y+6);
            if(i%2===0){
                oval(ink,u,v+32,46,47);
                rect(butter,u-33,v+13,66,29);
                patch(i%4?red:teal,u-44,v+39,u+44,v+39,u+29,v+74,u-29,v+74);
                oval(gold,u,v,46,11);
            }
        }
        oval(red,x,y,69,69);ring(butter,x,y,69,6);star(x,y,54,butter);
    }
    for(let x=30;x<w;x+=145)tent(x,947,85+rand()*110);
    wheel(east?690:3410,316);
    tent(east?3390:680,944,527);
    for(const x of [235,1195,2900,3860]){
        const y=235+rand()*200;
        patch(ink,x-61,y+30,x+61,y+30,x+17,y+154,x-17,y+154);
        for(const [rx,col] of [[86,red],[61,butter],[31,teal]]) {
            oval(col,x,y,rx,92);
            patch(col,x-rx*.92,y+33,x+rx*.92,y+33,x+rx*.2,y+118,x-rx*.2,y+118);
        }
        rect(gold,x-21,y+139,42,31);
    }
    // Letterpress medallion with a rolled ribbon and pinstriped border.
    for(const [r,col] of [[319,ink],[307,gold],[296,red],[283,ink]])oval(col,2048,563,r*1.94,r);
    for(let i=-3;i<=3;i++)star(2048+75*i,357+6*i*i,i?16:30,gold);
    c.textAlign="center";c.lineJoin="round";
    function type(t,size,y,color,shadow){
        c.font="900 "+size+"px Georgia,serif";c.strokeStyle=shadow;c.lineWidth=10;
        c.strokeText(t,2048,y+6,1220);c.fillStyle=color;c.fillText(t,2048,y,1220);
    }
    if(east){
        type("CARNIVAL",144,553,butter,red);
        for(const s of [-1,1])patch(red,2048+s*395,630,2048+s*680,585,2048+s*615,684,2048+s*681,752,2048+s*395,766);
        rect(gold,1558,596,980,166);rect(red,1566,604,964,150);
        type("CRACKSHOT",131,722,butter,"#782932");
    } else {
        if(logo)printLogo(c,logo);
        else {type("THE MAKERS",106,550,butter,red);type("WORKBENCH",102,680,butter,red);}
        for(let i=-2;i<=2;i++)star(2048+65*i,772-4*i*i,i?14:23,gold);
    }
    for(let j=0;j<8;j++) for(let i=0;i<10;i++){
        const x=j*512+i*51.2, y=t=>34+113*Math.sin(t*Math.PI/10);
        patch([gold,red,butter,teal][(i+j)%4],x,y(i),x+51,y(i+1),x+25,y(i+.5)+70);
        oval(butter,x,y(i),8,8);
    }
    for(const y of [0,944]){
        rect(ink,0,y,w,80);
        for(const dy of [11,63])rect(gold,0,y+dy,w,5);
        for(let x=32;x<w;x+=128){oval(gold,x,y+38,13,13);oval("#241915",x,y+38,8,8);}
    }
    for(let x=0;x<w;x++){
        const f=Math.sin(x*.043)+Math.cos(x*.017)+Math.sin(x*.135)*.3;
        rect(f>0?"rgba(255,221,154,"+f*.047+")":"rgba(20,9,3,"+-f*.078+")",x,0,1,h);
    }
    for(let y=0;y<h;y+=4)rect("#28170914",0,y,w,1);
    wear(w,h);
    return sheet;
}

// Fold the artwork around the exposed ends at the wider Stadium Walk entrance.
function endPanel(side){
    const sheet=document.createElement("canvas");
    sheet.width=384;sheet.height=1024;
    const c=sheet.getContext("2d"),{wear,patch,oval}=brushes(c,49);
    c.fillStyle="#16283a";c.fillRect(0,0,384,1024);
    for(let x=0;x<384;x+=48)patch(x%96?"#bb3e2d":"#f7ca75",192,600,x,0,x+48,0);
    c.fillStyle="#ac3226";c.fillRect(38,117,308,790);
    c.strokeStyle="#ffd887";c.lineWidth=9;c.strokeRect(38,117,308,790);c.strokeRect(12,12,360,1000);
    c.fillStyle="#ffe2a3";c.textAlign="center";c.font="900 135px Georgia,serif";
    [..."GAMES"].forEach((ch,i)=>c.fillText(ch,192,257+i*124));
    c.save();c.translate(192,831);c.scale(side,1);
    patch("#ffe2a3",-95,-15,25,-15,25,-45,102,0,25,45,25,15,-95,15);
    c.restore();
    for(const x of [64,320])for(let y=150;y<900;y+=48)oval("#ffdf88",x,y,6,6);
    wear(384,1024);
    return sheet;
}

function banner(text){
    const sheet=document.createElement("canvas");
    sheet.width=1536;sheet.height=320;
    const c=sheet.getContext("2d"),{wear,oval,patch}=brushes(c,191);
    c.fillStyle="#16283a";c.fillRect(0,0,1536,320);
    c.strokeStyle="#f1b556";c.lineWidth=10;c.strokeRect(8,8,1520,304);
    c.fillStyle="#a63229";c.fillRect(29,31,1478,258);
    c.strokeStyle="#ffe295";c.lineWidth=4;c.strokeRect(45,46,1446,228);
    for(const x of [134,1402]){
        const pts=[];
        for(let i=0;i<10;i++){
            const a=Math.PI*i/5,r=i%2?29:69;
            pts.push(x+r*Math.sin(a),160-r*Math.cos(a));
        }
        patch("#ffcf65",...pts);
    }
    for(let i=0;i<36;i++)for(const y of [30,290])oval("#ffebae",68+i*40,y,6,6);
    c.textAlign="center";c.font="900 173px Georgia,serif";c.lineJoin="round";
    c.lineWidth=11;c.strokeStyle="#491d21";c.strokeText(text,768,219,1060);
    c.fillStyle="#ffeab2";c.fillText(text,768,212,1060);
    wear(1536,320);
    return sheet;
}

export function mountPassage(app,world,group,solid,finish){
    const root=group(world,"Stadium Walk • painted passage");
    const iron=finish("Lamp black","#253039"), brass=finish("Patinated brass","#bc8542"), glass=finish("Honey glass","#fff1ba");
    glass.emissive.set(3,2.1,.91);glass.update();
    const resources=[iron,brass,glass];
    for(const [z,yaw,text] of [[19,180,"To Midway 2"],[41.52,0,"To Midway 1"]]){
        const map=new Texture(app.graphicsDevice,{name:text,srgb:true,anisotropy:8});
        map.setSource(banner(text));
        const fabric=finish(text,"#ffffff",.1);
        fabric.diffuseMap=fabric.emissiveMap=map;fabric.emissive.set(.84,.84,.84);fabric.update();
        resources.push(fabric,map);
        solid(root,"Banner rail","box",brass,[-.3,4.56,z],[4.52,.075,.095]);
        solid(root,"Banner backing","box",iron,[-.3,4.08,z],[4.36,.91,.07]);
        solid(root,text,"plane",fabric,[-.3,4.08,z+(yaw?-.04:.04)],[4.36,1,.91]).setLocalEulerAngles(90,yaw,0);
        for(const x of [-2.54,1.94]){
            solid(root,"Post finial","sphere",brass,[x,5.3,z],[.24,.24,.24]);
            for(const y of [3.64,4.53])solid(root,"Post collar","cylinder",brass,[x,y,z],[.21,.14,.21]);
        }
    }
    const wash=group(root,"Mural fill");
    wash.setLocalPosition(-.3,4.2,30.26);
    wash.addComponent("light",{type:"omni",color:new Color(1,.83,.63),range:6.5,intensity:1.35});
    const logo=new Image();
    for(const side of [-1,1]){
        const name=side>0?"Carnival Crackshot":"The Makers Workbench";
        const map=new Texture(app.graphicsDevice,{name,srgb:true,anisotropy:8});
        if(side>0)map.setSource(paint(true));
        else {
            logo.onload=()=>map.setSource(paint(false,logo));
            logo.onerror=()=>map.setSource(paint(false));
            logo.src=new URL("./tmwb-stadium.png",import.meta.url).href;
        }
        const cloth=finish(name,"#ffffff",.09);
        cloth.diffuseMap=cloth.emissiveMap=map;cloth.emissive.set(.42,.42,.42);cloth.update();
        resources.push(cloth,map);
        const wall=passageCenter+side*wallOffset;
        solid(root,name,"box",cloth,[wall,2.62,30.26],[22.58,5.24,.08]).setLocalEulerAngles(0,-side*90,0);
        for(const z of [19,41.52])solid(root,"Canvas upright","cylinder",iron,[wall,2.64,z],[.16,5.28,.16]);
        const endMap=new Texture(app.graphicsDevice,{name:"Games arrow",srgb:true,anisotropy:4});
        endMap.setSource(endPanel(side));
        const panel=finish("Games arrow","#ffffff",.14);
        panel.diffuseMap=panel.emissiveMap=endMap;panel.emissive.set(.56,.56,.56);panel.update();
        resources.push(panel,endMap);
        const width=side>0?1.86:2.28;
        solid(root,"Games arrow","box",panel,[wall+side*width/2,2.62,41.52],[width,5.24,.09]);
        for(const z of [20.2,40.3]){
            const x=wall-side*.31;
            function lathe(mat,y,w,h,shape="cylinder"){
                solid(root,"Street lamp",shape,mat,[x,y,z],[w,h,w]);
            }
            lathe(iron,.31,.36,.62);lathe(iron,1.8,.13,2.5);
            lathe(brass,.61,.38,.08);lathe(brass,2.94,.24,.13);
            lathe(iron,3.05,.46,.1);lathe(glass,3.37,.39,.55);
            for(const dx of [-.15,.15])for(const dz of [-.15,.15])
                solid(root,"Lantern frame","box",iron,[x+dx,3.37,z+dz],[.035,.58,.035]);
            lathe(iron,3.69,.57,.1);lathe(iron,3.86,.59,.29,"cone");lathe(brass,4.02,.11,.14,"sphere");
            const light=group(root,"Amber pool");
            light.setLocalPosition(x-side*.29,3.34,z);
            light.addComponent("light",{type:"omni",color:new Color(1,.71,.41),range:5.5,intensity:1.65});
        }
    }
    return ()=>{logo.onload=logo.onerror=null;root.destroy();for(const r of resources)r.destroy();};
}
