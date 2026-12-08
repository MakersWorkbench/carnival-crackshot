import { Color, Texture, Vec3 } from "playcanvas";
import { mountFlipClock } from "./balloon-clock.js";

// Original illustrated paper bills and painted silk, shared by both sides of the stall.
export function dressBalloonStall(app, booth, group, solid, finish, brass) {
    const textures=[], materials=[];
    function painted(name,width,height,draw){
        const sheet=document.createElement("canvas");
        sheet.width=width;sheet.height=height;
        draw(sheet.getContext("2d"));
        const texture=new Texture(app.graphicsDevice,{name,mipmaps:true,srgb:true});
        texture.setSource(sheet);textures.push(texture);
        const mat=finish(name,"#ffffff",.18);
        mat.diffuseMap=texture;mat.update();materials.push(mat);return mat;
    }
    // Repeatable faded ink, foxing and scratches.
    let seed=448;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    function weather(ctx,w,h,count){
        for(let i=0;i<count;i++){
            ctx.fillStyle=i%3?"rgba(60,37,22,.13)":"rgba(244,218,166,.48)";
            ctx.fillRect(random()*w,random()*h,1+random()*5,1+random()*2);
        }
    }
    const panel=painted("Weathered pegboard",768,320,c=>{
        c.fillStyle="#29514b";c.fillRect(0,0,768,320);
        for(let x=9;x<768;x+=14)for(let y=9;y<320;y+=14){
            c.fillStyle="#122f2d";c.fillRect(x,y,2,3);c.fillStyle="#6e8270";c.fillRect(x,y+3,2,1);
        }
        weather(c,768,320,8500);
    });
    solid(booth,"Pocked balloon wall","box",panel,[0,2.65,-6.86],[7,3.12,.055]);
    for(const side of [-1,1]){
        const ink=side<0?"#284d80":"#325f96";
        // A bright lithograph: sunset sky, hills, clouds and a fleet of striped balloons.
        const poster=painted("Flight poster "+side,512,768,c=>{
            const night=side>0;
            c.fillStyle="#efd7a2";c.fillRect(0,0,512,768);
            const sky=c.createLinearGradient(0,110,0,600);
            if(night){sky.addColorStop(0,"#1b2a5e");sky.addColorStop(.55,"#5a3f8c");sky.addColorStop(1,"#f08a5d");}
            else{sky.addColorStop(0,"#5fb3d9");sky.addColorStop(.6,"#a9dcea");sky.addColorStop(1,"#ffd9a0");}
            c.fillStyle=sky;c.fillRect(30,110,452,500);
            if(night){c.fillStyle="#fff4cf";for(let i=0;i<60;i++){c.fillRect(30+random()*452,110+random()*240,2,2);}
                c.beginPath();c.arc(400,180,34,0,Math.PI*2);c.fill();c.fillStyle="#5a3f8c";c.beginPath();c.arc(386,172,30,0,Math.PI*2);c.fill();}
            else{c.fillStyle="#ffe48a";c.beginPath();c.arc(392,190,46,0,Math.PI*2);c.fill();
                c.strokeStyle="rgba(255,228,138,.6)";c.lineWidth=5;for(let i=0;i<12;i++){const a=i*Math.PI/6;c.beginPath();c.moveTo(392+Math.cos(a)*56,190+Math.sin(a)*56);c.lineTo(392+Math.cos(a)*76,190+Math.sin(a)*76);c.stroke();}}
            // Rolling hills.
            [["#3f8a5a",520],["#2f6d4a",560]].forEach(([col,y],i)=>{c.fillStyle=night?["#2b3f55","#1d2c40"][i]:col;c.beginPath();c.moveTo(30,610);
                for(let x=30;x<=482;x+=8)c.lineTo(x,y+Math.sin(x/(60+i*25)+i)*22);c.lineTo(482,610);c.fill();});
            const cloud=(x,y,k)=>{c.fillStyle=night?"rgba(220,210,240,.55)":"#ffffff";for(const [dx,dy,r] of [[0,0,26],[-28,8,20],[28,8,22],[12,-14,20]]){c.beginPath();c.arc(x+dx*k,y+dy*k,r*k,0,Math.PI*2);c.fill();}};
            cloud(110,200,1);cloud(300,440,.8);cloud(420,330,.6);
            const balloon=(x,y,r,cols)=>{
                for(let i=0;i<6;i++){const w=r*(1-i/6);c.fillStyle=cols[i%cols.length];c.beginPath();
                    c.moveTo(x,y+r*1.25);c.bezierCurveTo(x-w*1.9,y+r*.1,x-w*1.05,y-r*1.1,x,y-r*1.1);
                    c.bezierCurveTo(x+w*1.05,y-r*1.1,x+w*1.9,y+r*.1,x,y+r*1.25);c.fill();}
                c.fillStyle="rgba(255,255,255,.25)";c.beginPath();c.ellipse(x-r*.4,y-r*.45,r*.18,r*.38,-.4,0,Math.PI*2);c.fill();
                c.strokeStyle="#3a2a1c";c.lineWidth=Math.max(1,r/30);
                for(const dx of [-1,1]){c.beginPath();c.moveTo(x+dx*r*.28,y+r*1.18);c.lineTo(x+dx*r*.18,y+r*1.5);c.stroke();}
                c.fillStyle="#b07a3e";c.fillRect(x-r*.2,y+r*1.48,r*.4,r*.28);c.fillStyle="#7a4f26";c.fillRect(x-r*.2,y+r*1.48,r*.4,r*.06);
            };
            balloon(410,420,22,["#3d9c63","#f6e7c4"]);balloon(90,330,30,["#f0c24a","#d8423a"]);
            balloon(300,250,26,night?["#f08aa6","#fff2d6"]:["#9b5aa8","#f6e7c4"]);
            balloon(220,330,92,night?["#f0c24a","#284d80","#e2574c"]:["#e2574c","#f6e7c4","#3c6fc0"]);
            // Ribbon banner title.
            c.fillStyle="#b8322c";c.beginPath();c.moveTo(14,40);c.lineTo(498,40);c.lineTo(480,72);c.lineTo(498,104);c.lineTo(14,104);c.lineTo(32,72);c.fill();
            c.fillStyle="#fff2d6";c.textAlign="center";c.font="bold 50px Georgia";c.fillText(side<0?"SKY REGATTA":"NIGHT FLIGHT",256,90);
            c.strokeStyle=ink;c.lineWidth=9;c.strokeRect(30,110,452,500);
            c.fillStyle=ink;c.font="bold 36px Georgia";c.fillText(side<0?"GRAND ANNUAL ASCENT":"MOONLIGHT DERBY",256,668);
            c.font="italic 24px Georgia";c.fillText(side<0?"Twelve balloons · one sky":"Lanterns lit at dusk",256,712);
            c.strokeStyle="#b8322c";c.lineWidth=4;c.strokeRect(10,10,492,748);
            weather(c,512,768,9000);
        });
        // Hung flat on the side wall, clear of the battens, and lit by a little brass lamp.
        const bill=group(booth,"Framed ballooning bill");
        bill.setLocalPosition(side*4.66,2.85,-.9);bill.setLocalEulerAngles(0,-side*90,0);
        solid(bill,"Rubbed gilt frame","box",brass,[0,0,0],[1.5,2.18,.08]);
        solid(bill,"Lithographed flight bill","box",poster,[0,0,.05],[1.38,2.06,.03]);
        for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]])solid(bill,"Frame rosette","sphere",brass,[dx*.75,dy*1.09,.05],[.12,.12,.06]);
        solid(bill,"Picture lamp arm","cylinder",brass,[0,1.2,.14],[.025,.26,.025]).setLocalEulerAngles(70,0,0);
        solid(bill,"Picture lamp hood","cylinder",brass,[0,1.25,.27],[.5,.05,.12]);
        const lamp=group(bill,"Picture lamp glow");lamp.setLocalPosition(0,1.05,.5);
        lamp.addComponent("light",{type:"omni",color:new Color(1,.82,.58),range:2.4,intensity:1.3,castShadows:false});
        const silk=painted("Striped balloon silk "+side,256,128,c=>{
            for(let i=0;i<16;i++){c.fillStyle=i%2?ink:"#edc554";c.fillRect(i*16,0,16,128);}
            weather(c,256,128,850);
        });
        const ornament=group(booth,"Hot air balloon lantern");ornament.setLocalPosition(side*3.95,5.95,2.65);
        solid(ornament,"Silk envelope","sphere",silk,[0,0,0],[1.08,1.28,1.08]);
        for(const x of [-.115,.115])solid(ornament,"Basket rope","cylinder",brass,[x,-.65,0],[.018,.35,.018]);
        solid(ornament,"Gondola","box",brass,[0,-.85,0],[.30,.20,.25]);
    }
    // Bills for the other games on the midway, in the same lithographed style.
    const bills=[
        ["MALLARD LAKE","SHOOTING GALLERY","#2b5c55",(c)=>{
            c.strokeStyle="#cfe2d4";c.lineWidth=5;for(let r=0;r<4;r++){c.beginPath();for(let x=40;x<=340;x+=10)c.lineTo(x,330+r*26+Math.sin(x/18+r)*6);c.stroke();}
            c.fillStyle="#f0c24a";c.beginPath();c.ellipse(185,270,78,44,0,0,Math.PI*2);c.fill();
            c.beginPath();c.arc(250,215,34,0,Math.PI*2);c.fill();c.fillStyle="#e3772e";c.beginPath();c.moveTo(278,210);c.lineTo(318,222);c.lineTo(278,230);c.fill();
            c.fillStyle="#1d2a28";c.beginPath();c.arc(258,205,6,0,Math.PI*2);c.fill();
            c.strokeStyle="#f3e3bd";c.lineWidth=4;c.beginPath();c.arc(120,170,38,0,Math.PI*2);c.moveTo(70,170);c.lineTo(170,170);c.moveTo(120,120);c.lineTo(120,220);c.stroke();}],
        ["SPLASH & DASH","WATER RACE","#2a59ad",(c)=>{
            for(let i=0;i<3;i++){c.fillStyle=["#d8423a","#f0c24a","#3d9c63"][i];c.fillRect(60,170+i*80,40+i*70,40);
                c.fillStyle="#f3e3bd";c.beginPath();c.arc(120+i*70,190+i*80,22,0,Math.PI*2);c.fill();}
            c.strokeStyle="#bfe3f2";c.lineWidth=9;c.beginPath();c.moveTo(330,140);c.quadraticCurveTo(250,120,190,190);c.stroke();
            c.fillStyle="#bfe3f2";for(let i=0;i<9;i++){c.beginPath();c.arc(185+Math.cos(i)*24,192+Math.sin(i*2)*20,5,0,Math.PI*2);c.fill();}}],
        ["PAPER PUNCH","SHARPSHOOTER","#8a2f2a",(c)=>{
            c.fillStyle="#f3e3bd";c.fillRect(102,135,180,250);
            c.strokeStyle="#8a2f2a";c.lineWidth=4;for(const r of [80,58,36]){c.beginPath();c.arc(192,260,r,0,Math.PI*2);c.stroke();}
            c.fillStyle="#8a2f2a";c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?12:28;c.lineTo(192+Math.cos(a)*r,260+Math.sin(a)*r);}c.fill();
            c.fillStyle="#2a2420";for(const [x,y] of [[170,240],[214,250],[196,282],[180,268]]){c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();}}],
        ["GRAND ASCENSION","EVERY EVENING","#284d80",(c)=>{
            for(const [x,y,r,col] of [[130,230,60,"#d8423a"],[260,190,46,"#f0c24a"],[220,320,32,"#3d9c63"]]){
                for(let i=0;i<4;i++){c.fillStyle=i%2?"#f3e3bd":col;c.beginPath();c.ellipse(x,y,r*(1-i*.25),r*1.2,0,0,Math.PI*2);c.fill();}
                c.fillStyle="#b07a3e";c.fillRect(x-r*.2,y+r*1.35,r*.4,r*.3);}}]
    ];
    bills.forEach(([title,sub,ink,art],i)=>{
        const sheet=painted("Midway bill "+title,384,576,c=>{
            c.fillStyle="#e2c68f";c.fillRect(0,0,384,576);
            c.fillStyle=ink;c.fillRect(22,96,340,370);
            c.strokeStyle=ink;c.lineWidth=7;c.strokeRect(12,12,360,552);
            c.textAlign="center";c.font="bold "+(title.length>12?34:42)+"px Georgia";c.fillText(title,192,70);
            art(c);
            c.fillStyle=ink;c.font="bold 27px Georgia";c.fillText(sub,192,512);
            c.font="italic 19px Georgia";c.fillText("on the midway tonight",192,545);
            weather(c,384,576,9000);
        });
        const side=i%2?1:-1, z=i<2?-2.62:-5.7;
        const bill=group(booth,"Midway bill");bill.setLocalPosition(side*4.7,2.75,z);bill.setLocalEulerAngles(0,-side*90,0);
        solid(bill,"Gilt frame","box",brass,[0,0,0],[1.0,1.44,.06]);
        solid(bill,"Printed bill","box",sheet,[0,0,.035],[.92,1.36,.02]);
    });
    // Warm pools of light like the Paper Punch stall: the counter, the board, and the prize shelves.
    const lights=[["Marquee and counter fill",0,4.15,4.4,7,2.3,[1,.76,.49]],
        ["Balloon board wash",0,4.3,-4.4,7.5,3.5,[1,.86,.66]],
        ["Left prize shelf footlight",-3.7,2.6,-2.4,4.6,2.6,[1,.8,.55]],
        ["Right prize shelf footlight",3.7,2.6,-2.4,4.6,2.6,[1,.8,.55]],
        ["Canopy glow",0,4.5,-.6,6,1.5,[1,.82,.6]]];
    for(const [name,x,y,z,range,intensity,c] of lights){
        const l=group(booth,name);l.setLocalPosition(x,y,z);
        l.addComponent("light",{type:"omni",color:new Color(...c),range,intensity,castShadows:false});
    }
    const top=solid(booth,"Polished walnut throwing counter","box",brass,[0,1.401,3.45],[9.92,.055,1.10]);

    // Bulbs: a chasing marquee border around the board and festoon strings under the canopy.
    // Static, so each material batches into one draw call.
    const batch=app.batcher.addGroup("Pop It bulbs",false,40);
    const glow=hex=>{const m=finish("Pop It bulb "+hex,"#000000",.6);m.emissive.fromString(hex);m.emissiveIntensity=2.4;m.update();materials.push(m);return m;};
    const chase=[glow("#ffd9a0"),glow("#ffd9a0")], string=glow("#ffcf8a");
    const wire=finish("Bulb wire","#2a2420",.3);materials.push(wire);
    const lamp=(mat,p,r=.055)=>{const b=solid(booth,"Bulb","sphere",mat,p,[r,r*1.15,r]);b.render.batchGroupId=batch.id;return b;};
    // A blue border behind the chase bulbs sets the board apart from the yellow wall.
    const border=finish("Pop It bulb border blue","#1f4384",.45);materials.push(border);
    solid(booth,"Bulb border trim","box",brass,[0,2.65,-7.17],[7.98,4.08,.06]);
    solid(booth,"Bulb border","box",border,[0,2.65,-7.12],[7.82,3.92,.08]);
    let n=0;
    for(let i=0;i<19;i++){
        const x=-3.6+i*.4;
        if(Math.abs(x)>.95)lamp(chase[n++%2],[x,4.43,-7.04]);
        lamp(chase[n++%2],[x,.87,-7.04]);
    }
    for(const side of [-1,1])for(let i=0;i<9;i++)lamp(chase[n++%2],[side*3.72,1.15+i*.4,-7.04]);
    const strand=(a,b,sag,count,mat,flag)=>{
        let last;
        for(let i=0;i<=count;i++){
            const t=i/count, p=a.map((v,k)=>v+(b[k]-v)*t);p[1]-=sag*4*t*(1-t);
            if(flag)flag(p,i);else lamp(mat,[p[0],p[1]-.07,p[2]],.05);
            if(last){
                const mid=p.map((v,k)=>(v+last[k])/2), len=Math.hypot(...p.map((v,k)=>v-last[k]));
                const seg=solid(booth,"Strand wire","cylinder",wire,mid,[.012,len,.012]);
                seg.lookAt(...booth.getPosition().clone().add(new Vec3(...p)).toArray());seg.rotateLocal(90,0,0);
                seg.render.batchGroupId=batch.id;
            }
            last=p;
        }
    };
    for(const side of [-1,1])strand([side*4.5,4.6,1.5],[side*4.5,4.6,-6.9],.32,17,string);
    // Pennant bunting across the canopy.
    const pennants=["#2d5fb4","#f2c94a","#d8423a"].map(c=>{const m=finish("Pennant "+c,c,.25);m.cull=0;m.update();materials.push(m);return m;});
    strand([-4.6,4.62,1],[4.6,4.62,1],.38,16,null,(p,i)=>{
        if(i===16)return;
        const f=solid(booth,"Pennant","cone",pennants[i%3],[p[0]+.29,p[1]-.2,p[2]],[.34,.34,.02]);
        f.setLocalEulerAngles(180,0,0);f.render.batchGroupId=batch.id;
    });

    // Hot air balloon rug laid wall to wall over the booth floor (floor at y .17, counter front at z ~2.95).
    const rug=painted("Hot air balloon rug",1536,1664,c=>drawBalloonRug(c,1536,1664,random,weather));
    rug.diffuseMap.anisotropy=8;rug.gloss=.06;rug.update();
    solid(booth,"Hot air balloon rug","box",rug,[0,.172,-2.165],[9.44,.006,10.23]);

    // The counter: dart cups along both ends, loose darts, a roll of prize tickets and a tent card.
    // Static, so the cups and darts batch into a few draw calls.
    const counterBatch=app.batcher.addGroup("Pop It counter darts",false,40);
    const onCounter=e=>{e.render.batchGroupId=counterBatch.id;return e;};
    const counterTop=1.4285;
    const tin=finish("Galvanized dart tin","#a9b0b3",.62);tin.useMetalness=true;tin.metalness=.7;tin.update();materials.push(tin);
    const enamel=(hex)=>{const m=finish("Dart cup enamel "+hex,hex,.7);materials.push(m);return m;};
    const flights=["#ed4766","#ffb82c","#428de3","#69d8ac"].map(c=>{const m=finish("Spare flight "+c,c,.5);materials.push(m);return m;});
    function dartModel(parent,name,k){
        const d=group(parent,name);
        onCounter(solid(d,"Shaft","cylinder",brass,[0,-.04,0],[.011,.2,.011]));
        for(const r of [0,90])onCounter(solid(d,"Flight","box",flights[k%4],[0,.07,0],[.05,.06,.005])).setLocalEulerAngles(0,r,0);
        return d;
    }
    // [x, z, radius, height, body, band]
    const cups=[[-2.05,3.25,.17,.2,tin,null],[-3.55,3.3,.15,.22,enamel("#2d5fb4"),"#f6e6bf"],[-2.8,3.65,.13,.17,enamel("#d8423a"),"#f6e6bf"],
        [2.95,3.3,.15,.2,enamel("#f2c94a"),"#2d5fb4"],[3.65,3.6,.17,.22,tin,null],[-1.0,3.6,.12,.16,enamel("#3a9c8e"),"#f6e6bf"],
        [.75,3.5,.13,.18,enamel("#d8423a"),"#f2c94a"]];
    cups.forEach(([x,z,r,h,body,band],c)=>{
        onCounter(solid(booth,"Dart cup","cylinder",body,[x,counterTop+h/2,z],[r,h,r]));
        onCounter(solid(booth,"Dart cup rim","cylinder",brass,[x,counterTop+h-.006,z],[r+.012,.014,r+.012]));
        if(band){const m=enamel(band);onCounter(solid(booth,"Dart cup band","cylinder",m,[x,counterTop+h*.55,z],[r+.004,.03,r+.004]));}
        const count=6+(c*3)%4;
        for(let i=0;i<count;i++){
            const a=i*2.4+c, lean=8+(i*7)%9;
            const d=dartModel(booth,"Spare dart",i+c);
            d.setLocalPosition(x+Math.cos(a)*r*.3,counterTop+h-.01+.1,z+Math.sin(a)*r*.3);
            d.setLocalEulerAngles(Math.sin(a)*lean,0,Math.cos(a)*lean);
        }
    });
    // Single darts left lying on the counter: resting on their flights with the tip touching the wood.
    for(const [x,z,yaw,k] of [[-3.8,3.05,20,0],[-2.6,3.7,-35,1],[-.55,3.15,75,2],[.1,3.2,-12,3],[.95,3.0,140,1],[2.7,3.6,-60,2],[3.75,3.0,30,0],[-1.6,3.0,100,3]]){
        const holder=group(booth,"Loose dart");holder.setLocalPosition(x,counterTop+.026,z);holder.setLocalEulerAngles(0,yaw,0);
        dartModel(holder,"Loose dart",k).setLocalEulerAngles(0,0,77);
    }
    const roll=finish("Prize ticket roll","#c9302c",.4);materials.push(roll);
    const ticketRoll=solid(booth,"Ticket roll","cylinder",roll,[2.25,1.52,3.3],[.18,.11,.18]);ticketRoll.setLocalEulerAngles(90,0,0);
    solid(booth,"Ticket roll core","cylinder",brass,[2.25,1.52,3.3],[.06,.12,.06]).setLocalEulerAngles(90,0,0);
    const card=painted("Pop It tent card",512,256,c=>{
        c.fillStyle="#f6e6bf";c.fillRect(0,0,512,256);
        c.strokeStyle="#2d5fb4";c.lineWidth=12;c.strokeRect(10,10,492,236);
        c.fillStyle="#d8423a";c.textAlign="center";c.font="bold 70px Georgia";c.fillText("60 SECONDS",256,105);
        c.fillStyle="#2d5fb4";c.font="bold 36px Georgia";c.fillText("UNLIMITED DARTS",256,160);
        c.fillStyle="#3a2a1c";c.font="italic 26px Georgia";c.fillText("mind the black ones",256,210);
        weather(c,512,256,900);
    });
    const tent=group(booth,"Tent card");tent.setLocalPosition(1.6,1.53,3.2);
    for(const s of [-1,1]){const leaf=solid(tent,"Card face","box",card,[0,0,s*.04],[.42,.21,.008]);leaf.setLocalEulerAngles(-s*20,0,0);}

    // Board-and-batten walls: worn yellow slats, a scuffed kickboard and grime on the paint.
    const slat=painted("Worn yellow batten",64,512,c=>{
        c.fillStyle="#e0ad3a";c.fillRect(0,0,64,512);
        for(let x=0;x<64;x+=3){c.fillStyle="rgba(120,70,20,"+(.04+random()*.08)+")";c.fillRect(x,0,1+random()*2,512);}
        // Chips through to bare wood, thicker low down where boots scuff it.
        for(let i=0;i<260;i++){const y=Math.pow(random(),.6)*512;c.fillStyle=i%4?"#9c6a3c":"#6d4526";c.fillRect(random()*64,y,2+random()*8,1+random()*5);}
        const dirt=c.createLinearGradient(0,0,0,512);dirt.addColorStop(0,"rgba(60,40,20,.25)");dirt.addColorStop(.25,"rgba(60,40,20,0)");
        dirt.addColorStop(.8,"rgba(60,40,20,.08)");dirt.addColorStop(1,"rgba(50,32,16,.5)");c.fillStyle=dirt;c.fillRect(0,0,64,512);
        weather(c,64,512,1400);
    });
    const kick=painted("Scuffed kickboard",512,64,c=>{
        c.fillStyle="#4a2a22";c.fillRect(0,0,512,64);
        for(let i=0;i<500;i++){c.fillStyle=i%3?"rgba(20,10,8,.35)":"rgba(170,120,80,.35)";c.fillRect(random()*512,random()*64,2+random()*14,1+random()*2);}
        c.fillStyle="#c99a4e";c.fillRect(0,0,512,4);
    });
    const slats=app.batcher.addGroup("Pop It wall slats",false,60);
    const batten=(p,size,mat=slat)=>{solid(booth,"Wall batten","box",mat,p,size).render.batchGroupId=slats.id;};
    for(const side of [-1,1]){
        for(let z=3.1;z>-7.3;z-=.32)batten([side*4.763,2.66,z],[.03,4.5,.075]);
        for(let x=3.95;x<4.8;x+=.32)batten([side*x,2.66,-7.335],[.075,4.5,.03]);
        batten([side*4.72,.3,-2.1],[.05,.3,10.9],kick);
    }
    batten([0,.3,-7.3],[9.5,.3,.05],kick);
    // Grime over the clean yellow: soft mottling in any orientation, so the Blender UVs don't matter.
    const grime=document.createElement("canvas");grime.width=grime.height=256;
    {const c=grime.getContext("2d");c.fillStyle="#ffffff";c.fillRect(0,0,256,256);
        for(let i=0;i<220;i++){const x=random()*256,y=random()*256,rad=6+random()*30, g=c.createRadialGradient(x,y,0,x,y,rad);
            g.addColorStop(0,"rgba(120,90,60,"+(.05+random()*.1)+")");g.addColorStop(1,"rgba(120,90,60,0)");c.fillStyle=g;
            for(const dx of [-256,0,256])for(const dy of [-256,0,256])c.fillRect(x+dx-rad,y+dy-rad,rad*2,rad*2);}
        for(let i=0;i<900;i++){c.fillStyle="rgba(90,60,30,.12)";c.fillRect(random()*256,random()*256,1+random()*3,1);}}
    const grimeTexture=new Texture(app.graphicsDevice,{name:"Wall grime",mipmaps:true,srgb:true});grimeTexture.setSource(grime);textures.push(grimeTexture);

    // Plush hot air balloons, clouds and stars hung from the canopy, plus plush balloon prizes on the shelves.
    const plushBatch=app.batcher.addGroup("Pop It plush",false,60);
    const fuzz=(name,a,b)=>painted(name,256,128,c=>{
        for(let i=0;i<16;i++){c.fillStyle=i%2?a:b;c.fillRect(i*16,0,16,128);}
        for(let i=0;i<2600;i++){c.fillStyle=i%2?"rgba(255,255,255,.08)":"rgba(0,0,0,.07)";c.fillRect(random()*256,random()*128,1,2);}
        c.fillStyle="rgba(0,0,0,.12)";for(let i=0;i<16;i++)c.fillRect(i*16,0,1,128);   // stitched seams
    });
    const silks=[["#e2574c","#f6e7c4"],["#3c6fc0","#f4cc4f"],["#3a9c8e","#f4a64a"],["#9b5aa8","#f6e7c4"],["#f08aa6","#fff2d6"],["#f4cc4f","#e2574c"]]
        .map(([a,b])=>fuzz("Plush balloon fabric "+a,a,b));
    const felt=(name,hex,gloss=.12)=>{const m=finish(name,hex,gloss);materials.push(m);return m;};
    const bead=felt("Plush bead eye","#17120f",.85), blush=felt("Plush cheek","#f28b8b"), wicker=felt("Plush wicker basket","#b9834b"),
        cordFelt=felt("Plush rope","#e9d6ae"), cloudFelt=felt("Plush cloud","#f7f1e6",.08), starFelt=felt("Plush star","#f6c94a",.15),
        hang=felt("Hanging string","#3a2f26",.3);
    const ceiling=4.95;
    const plush=(e)=>{e.render.batchGroupId=plushBatch.id;return e;};
    const p3=(parent,name,type,mat,pos,size)=>plush(solid(parent,name,type,mat,pos,size));
    const faceCamera=(g,x,z)=>g.setLocalEulerAngles(0,Math.atan2(-x,6.5-z)*180/Math.PI,0);
    function face(g,s,y=0,z=.45){
        for(const dx of [-1,1]){
            p3(g,"Bead eye","sphere",bead,[dx*s*.16,y+s*.05,s*z],[s*.1,s*.11,s*.07]);
            p3(g,"Cheek","sphere",blush,[dx*s*.28,y-s*.08,s*(z-.06)],[s*.12,s*.07,s*.04]);
        }
        p3(g,"Smile","sphere",bead,[0,y-s*.07,s*(z+.01)],[s*.07,s*.03,s*.03]);
    }
    function plushBalloon(name,x,y,z,s,k,hung){
        const g=group(booth,name);g.setLocalPosition(x,y,z);faceCamera(g,x,z);
        p3(g,"Plush envelope","sphere",silks[k%silks.length],[0,0,0],[s,s*1.08,s]);
        p3(g,"Plush skirt","cone",silks[k%silks.length],[0,-s*.56,0],[s*.46,s*.22,s*.46]).setLocalEulerAngles(180,0,0);
        face(g,s);
        for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]])p3(g,"Plush rope","cylinder",cordFelt,[dx*s*.12,-s*.77,dz*s*.12],[s*.035,s*.24,s*.035]);
        p3(g,"Plush basket","cylinder",wicker,[0,-s*.98,0],[s*.36,s*.24,s*.36]);
        p3(g,"Basket rim","cylinder",cordFelt,[0,-s*.86,0],[s*.39,s*.04,s*.39]);
        if(hung){const top=y+s*.54, len=ceiling-top;p3(g,"Hanging string","cylinder",hang,[0,s*.54+len/2,0],[.008,len,.008]);}
    }
    [[-3.4,4.15,1.2,.5],[-1.3,4.3,1.6,.4],[1.1,4.2,1.3,.45],[3.3,4.1,1.0,.52],[-2.6,4.5,-1.6,.36],[2.6,4.5,-1.7,.38],
        [-3.9,4.4,-.2,.34],[3.9,4.45,-.4,.32],[-4.05,4.45,-5.9,.3],[4.05,4.45,-5.9,.3]]
        .forEach(([x,y,z,s],i)=>plushBalloon("Hanging plush hot air balloon",x,y,z,s,i,true));
    for(const [x,y,z,s] of [[-.2,4.45,.2,.34],[-2.0,4.7,-1.9,.3],[2.1,4.7,-2.2,.3],[.6,4.55,-1.8,.28]]){
        const g=group(booth,"Hanging plush cloud");g.setLocalPosition(x,y,z);faceCamera(g,x,z);
        for(const [dx,dy,r] of [[0,.04,1],[-.42,-.06,.72],[.42,-.06,.75],[-.2,-.1,.7],[.22,-.1,.7]])p3(g,"Cloud puff","sphere",cloudFelt,[dx*s,dy*s,0],[r*s*.7,r*s*.6,r*s*.55]);
        face(g,s*.6,0,.48);
        p3(g,"Hanging string","cylinder",hang,[0,(ceiling-y)/2+s*.2,0],[.008,ceiling-y-s*.4,.008]);
    }
    for(const [x,y,z,s] of [[-1.0,4.6,-.6,.3],[1.4,4.75,-1.2,.26],[-2.9,4.5,-1.3,.26],[-.8,4.75,-2.0,.24],[3.6,4.3,1.9,.24]]){
        const g=group(booth,"Hanging plush star");g.setLocalPosition(x,y,z);faceCamera(g,x,z);
        p3(g,"Star middle","sphere",starFelt,[0,0,0],[s*.5,s*.5,s*.3]);
        for(let i=0;i<5;i++){const a=i*72, arm=group(g,"Star arm");arm.setLocalEulerAngles(0,0,a);
            p3(arm,"Star point","cone",starFelt,[0,s*.36,0],[s*.3,s*.34,s*.22]);}
        face(g,s*.5,0,.32);
        p3(g,"Hanging string","cylinder",hang,[0,(ceiling-y)/2+s*.25,0],[.008,ceiling-y-s*.5,.008]);
    }
    // Prizes: one big plush hot air balloon to a shelf (a balloon stands about 1.64x its size tall,
    // so .62 just clears the 1.15 m shelf spacing; the top shelf has headroom for a bigger one).
    let prize=2;
    for(const side of [-1,1])for(const shelf of [1.5,2.65,3.8]){
        const s=shelf>3?.74:.62;
        plushBalloon("Plush hot air balloon prize",side*4.23,shelf+.05+s*1.1,-3.75,s,prize++,false);
    }
    // The prize stands on the boardwalk either side of the booth (midway_avenue.py): stepped shelves at x ±6,
    // .8 m apart and 1.82 m wide, packed three across (.6 m apart, inside the corner posts at ±.95):
    // .44 balloons on the two lower shelves and .5 on the open top shelf, under the hood.
    for(const side of [-1,1])for(const [shelf,z,s] of [[.62,2.0,.44],[1.42,1.85,.44],[2.22,1.74,.5]])for(let j=-1;j<=1;j++)
        plushBalloon("Plush hot air balloon prize",side*6+j*.6,shelf+.03+s*1.1,z,s,prize++,false);

    const clock=mountFlipClock(app,booth,group,solid,finish,brass);
    let chaseTime=0;
    const steady=window.matchMedia("(prefers-reduced-motion: reduce)");
    // The yellow and blue enamels from the Blender shell, repainted clean.
    const clean={"Pop It sun yellow enamel":finish("Pop It clean yellow","#eab83e",.42),
        "Pop It cobalt canvas":finish("Pop It clean cobalt","#2a59ad",.3),
        "Pop It blue sign enamel":finish("Pop It clean sign blue","#1f4384",.5)};
    materials.push(...Object.values(clean));
    const yellow=clean["Pop It sun yellow enamel"];yellow.diffuseMap=grimeTexture;yellow.update();
    return {
        matchCounter(material){top.render.meshInstances[0].material=material;},
        restyle(mi){
            const key=Object.keys(clean).find(k=>mi.material.name.startsWith(k));
            if(key)mi.material=clean[key];
        },
        tick(dt,seconds,hurry){
            clock.show(seconds);clock.tick(dt);
            chaseTime=(chaseTime+dt*(hurry?2.6:1))%1;
            const on=steady.matches||chaseTime<.5;
            chase[0].emissiveIntensity=on?3.4:.55;chase[1].emissiveIntensity=steady.matches||!on?3.4:.55;
            chase[0].update();chase[1].update();
        },
        destroy(){clock.destroy();materials.forEach(m=>m.destroy());textures.forEach(t=>t.destroy());}
    };
}

// A woven midway rug: navy border with a gold rope and bunting, a sky field with clouds,
// striped hot air balloons and little stars, then foot-worn wear.
function drawBalloonRug(c,w,h,random,weather){
    c.fillStyle="#7a1f22";c.fillRect(0,0,w,h);
    // Fringe dashes on the short ends.
    c.fillStyle="#ead9b0";
    for(let x=6;x<w;x+=9){c.fillRect(x,0,4,26);c.fillRect(x,h-26,4,26);}
    const b=54;
    c.fillStyle="#1d2f5e";c.fillRect(b-30,b-30+20,w-2*(b-30),h-2*(b-30)-40);
    // Bunting triangles in the border.
    const pennant=["#e2483f","#f3c443","#3f8fd8","#f6ecd2"];
    let k=0;
    const flag=(x,y,rot)=>{c.save();c.translate(x,y);c.rotate(rot);c.fillStyle=pennant[k++%4];
        c.beginPath();c.moveTo(-15,-12);c.lineTo(15,-12);c.lineTo(0,14);c.closePath();c.fill();c.restore();};
    for(let x=b+20;x<w-b;x+=46){flag(x,b+12,0);flag(x,h-b-12,Math.PI);}
    for(let y=b+60;y<h-b-40;y+=46){flag(b+12,y,-Math.PI/2);flag(w-b-12,y,Math.PI/2);}
    // Gold rope frame.
    const inset=b+44;
    c.strokeStyle="#d9a93a";c.lineWidth=12;c.strokeRect(inset,inset,w-2*inset,h-2*inset);
    c.strokeStyle="#8a5f1c";c.lineWidth=2;c.setLineDash([10,8]);c.strokeRect(inset,inset,w-2*inset,h-2*inset);c.setLineDash([]);
    // Sky field.
    const fx=inset+8,fy=inset+8,fw=w-2*fx,fh=h-2*fy;
    const sky=c.createLinearGradient(0,fy,0,fy+fh);
    sky.addColorStop(0,"#6fb6e6");sky.addColorStop(.6,"#a9d8ef");sky.addColorStop(1,"#f6d9a4");
    c.fillStyle=sky;c.fillRect(fx,fy,fw,fh);
    c.save();c.beginPath();c.rect(fx,fy,fw,fh);c.clip();
    // Sunburst rays from the centre.
    c.fillStyle="rgba(255,244,214,.18)";
    for(let i=0;i<24;i+=2){const a=i/24*Math.PI*2,a2=(i+1)/24*Math.PI*2;
        c.beginPath();c.moveTo(w/2,h/2);c.lineTo(w/2+Math.cos(a)*1400,h/2+Math.sin(a)*1400);c.lineTo(w/2+Math.cos(a2)*1400,h/2+Math.sin(a2)*1400);c.closePath();c.fill();}
    // Clouds.
    const cloud=(x,y,s)=>{c.fillStyle="rgba(255,255,255,.9)";
        for(const [dx,dy,r] of [[0,0,1],[-.9,.25,.7],[.9,.25,.75],[-.45,-.35,.7],[.45,-.3,.65]]){c.beginPath();c.arc(x+dx*s,y+dy*s,r*s,0,Math.PI*2);c.fill();}
        c.fillStyle="rgba(150,190,220,.35)";c.fillRect(x-1.5*s,y+.45*s,3*s,.3*s);};
    for(let i=0;i<14;i++)cloud(fx+random()*fw,fy+random()*fh,26+random()*30);
    // Stars.
    const star=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();
        for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}c.closePath();c.fill();};
    for(let i=0;i<40;i++)star(fx+random()*fw,fy+random()*fh,7+random()*9,i%3?"#fff3c4":"#f3c443");
    // Hot air balloons: striped envelope, rigging and a wicker basket.
    const palettes=[["#e2483f","#f6ecd2"],["#f3c443","#e2483f"],["#3f8fd8","#f3c443"],["#5fb37a","#f6ecd2"],["#8f4fb8","#f3c443"],["#ef7d33","#1d2f5e"]];
    const balloon=(x,y,s,p)=>{
        const [a,bb]=palettes[p%palettes.length];
        c.save();c.translate(x,y);
        c.beginPath();c.moveTo(0,1.15*s);
        c.bezierCurveTo(-.55*s,.75*s,-1.05*s,.2*s,-1.0*s,-.35*s);
        c.bezierCurveTo(-.95*s,-1.05*s,.95*s,-1.05*s,1.0*s,-.35*s);
        c.bezierCurveTo(1.05*s,.2*s,.55*s,.75*s,0,1.15*s);c.closePath();
        c.fillStyle=a;c.fill();
        c.save();c.clip();c.fillStyle=bb;
        for(let i=-3;i<=3;i+=2){c.beginPath();c.ellipse(0,0,Math.abs(i)*.3*s+.12*s,1.3*s,0,0,Math.PI*2);c.ellipse(0,0,Math.max(0,(Math.abs(i)-1)*.3*s+.12*s),1.3*s,0,0,Math.PI*2,true);c.fill();}
        c.fillStyle="rgba(255,255,255,.22)";c.beginPath();c.ellipse(-.4*s,-.4*s,.25*s,.45*s,-.3,0,Math.PI*2);c.fill();
        c.fillStyle="rgba(0,0,0,.14)";c.fillRect(-1.2*s,.45*s,2.4*s,.8*s);
        c.restore();
        c.strokeStyle="#4a3420";c.lineWidth=Math.max(1.5,s*.04);c.lineCap="round";
        c.beginPath();c.moveTo(-.38*s,1.0*s);c.lineTo(-.22*s,1.55*s);c.moveTo(.38*s,1.0*s);c.lineTo(.22*s,1.55*s);c.stroke();
        c.fillStyle="#9b6a35";c.fillRect(-.26*s,1.55*s,.52*s,.34*s);
        c.fillStyle="#6d4520";for(let i=0;i<3;i++)c.fillRect(-.26*s,1.6*s+i*.11*s,.52*s,.035*s);
        c.fillStyle="#d9a93a";c.fillRect(-.3*s,1.52*s,.6*s,.06*s);
        c.restore();
    };
    // A big centrepiece flanked by a scattered fleet.
    balloon(w/2,h/2-90,210,0);
    const fleet=[[.24,.2,95,1],[.76,.18,85,2],[.2,.55,80,3],[.8,.52,100,4],[.3,.84,90,5],[.72,.83,80,2],[.5,.12,60,3],[.5,.9,55,1],[.12,.36,48,4],[.88,.7,52,0]];
    for(const [u,v,s,p] of fleet)balloon(fx+u*fw,fy+v*fh,s,p);
    c.restore();
    // Woven texture and foot wear.
    c.fillStyle="rgba(0,0,0,.05)";for(let y=0;y<h;y+=4)c.fillRect(0,y,w,1);
    c.fillStyle="rgba(255,255,255,.035)";for(let x=0;x<w;x+=5)c.fillRect(x,0,1,h);
    // Foot traffic: a faded lane down the middle (attendant fetching darts) and along both ends.
    const blot=(x,y,r,col)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.replace(/[\d.]+\)$/,"0)"));c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);};
    c.save();c.globalCompositeOperation="saturation";
    for(let y=60;y<h;y+=70)blot(w/2+(random()-.5)*120,y,150+random()*80,"rgba(128,128,128,.32)");
    for(let x=60;x<w;x+=80){blot(x,h*.9,170,"rgba(128,128,128,.28)");blot(x,h*.1,120,"rgba(128,128,128,.18)");}
    c.restore();
    for(let y=60;y<h;y+=55)blot(w/2+(random()-.5)*140,y,110+random()*70,"rgba(206,188,156,.16)");
    for(let x=60;x<w;x+=70)blot(x,h*.9+(random()-.5)*60,130,"rgba(198,178,146,.18)");
    // Grubby shoe scuffs scattered along the paths.
    for(let i=0;i<260;i++){
        const lane=random()<.55, x=lane?w/2+(random()-.5)*360:random()*w, y=lane?random()*h:h*.9+(random()-.5)*240;
        c.save();c.translate(x,y);c.rotate((random()-.5)*.9+(lane?0:Math.PI/2));
        c.fillStyle=`rgba(58,40,26,${.05+random()*.07})`;
        c.beginPath();c.ellipse(0,0,11+random()*5,26+random()*8,0,0,Math.PI*2);c.fill();
        c.beginPath();c.ellipse(0,40,10,13,0,0,Math.PI*2);c.fill();
        c.restore();
    }
    // Crushed pile: short dull streaks where the nap has been flattened.
    c.lineCap="round";
    for(let i=0;i<1400;i++){
        const x=random()*w,y=random()*h,a=(random()-.5)*.5+(random()<.5?0:Math.PI/2),l=8+random()*26;
        c.strokeStyle=i%2?"rgba(255,246,226,.07)":"rgba(40,28,18,.07)";c.lineWidth=1+random()*2;
        c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke();
    }
    // Stains: spilled soda, a coffee ring, ground-in gum and a few drips.
    const stain=(x,y,r,col,edge)=>{
        c.save();c.globalCompositeOperation="multiply";
        for(let i=0;i<7;i++){const dx=(random()-.5)*r*.9,dy=(random()-.5)*r*.9,rr=r*(.45+random()*.5);
            c.fillStyle=col;c.beginPath();c.ellipse(x+dx,y+dy,rr,rr*(.7+random()*.4),random()*3,0,Math.PI*2);c.fill();}
        c.restore();
        c.strokeStyle=edge;c.lineWidth=3;c.beginPath();c.ellipse(x,y,r*.95,r*.8,random()*3,0,Math.PI*2);c.stroke();
    };
    stain(w*.36,h*.68,70,"rgba(176,140,104,.22)","rgba(96,62,34,.16)");
    stain(w*.7,h*.33,48,"rgba(170,128,90,.2)","rgba(90,56,30,.14)");
    stain(w*.58,h*.88,90,"rgba(184,150,112,.2)","rgba(100,66,36,.14)");
    stain(w*.15,h*.8,36,"rgba(160,120,86,.22)","rgba(86,52,28,.16)");
    c.strokeStyle="rgba(92,58,30,.28)";c.lineWidth=6;c.beginPath();c.arc(w*.82,h*.86,28,0,Math.PI*1.7);c.stroke();
    for(const [x,y] of [[.44,.47],[.62,.6],[.27,.3],[.53,.93]]){c.fillStyle="rgba(70,62,58,.45)";c.beginPath();c.ellipse(w*x,h*y,9,7,0,0,Math.PI*2);c.fill();}
    for(let i=0;i<40;i++){c.fillStyle="rgba(110,70,40,.18)";c.beginPath();c.arc(w*.36+(random()-.5)*300,h*.68+(random()-.5)*200,2+random()*5,0,Math.PI*2);c.fill();}
    // Faded, threadbare border corners and frayed fringe.
    for(const [x,y] of [[0,0],[w,0],[0,h],[w,h]])blot(x,y,220,"rgba(214,196,164,.28)");
    for(let x=6;x<w;x+=9)if(random()<.18){c.fillStyle="#7a1f22";c.fillRect(x,random()<.5?0:h-26,4,8+random()*18);}
    weather(c,w,h,16000);
}

