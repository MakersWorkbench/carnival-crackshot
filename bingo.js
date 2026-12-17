import {Texture,Vec3,VertexIterator,ADDRESS_REPEAT} from "playcanvas";
import {batchStatic} from "./static-batch.js";
import {lampSpots} from "./darts-pub.js";
import {drawPoster} from "./midway-dress.js";
import {range,deal,call,lines,settings,launch,step,tilt,ramp,pocketCount,recordCall} from "./bingo.mjs";
import logo from "./textures/bingo-inlay.png?url";
import wood from "./textures/midway2/counter-bingo_color.webp?url";
import woodRough from "./textures/midway2/counter-bingo_rough.webp?url";
import woodNormal from "./textures/midway2/counter-bingo_normal.webp?url";
import slatColor from "./textures/midway2/painted-slat_color.webp?url";
import slatRough from "./textures/midway2/painted-slat_rough.webp?url";
import slatNormal from "./textures/midway2/painted-slat_normal.webp?url";
import { liveCanvas } from "./memory-trim.js";

// The attraction is baked into six shared surfaces. Collapse only its vertices below ground.
export function clearCarousel(midway){
    const seen=new Set();
    for(const r of midway.findByName("Side attractions surfaces")?.findComponents("render")||[]){
        for(const {mesh} of r.meshInstances){
            const vb=mesh.vertexBuffer;
            if(seen.has(vb))continue;
            seen.add(vb);
            const it=new VertexIterator(vb),p=[];it.readData("POSITION",p);
            for(let i=0;i<p.length;i+=3)if(Math.hypot(p[i],p[i+2]-66.8)<3.55)p[i+1]=-5;
            it.writeData("POSITION",p,vb.numVertices);it.end();
        }
    }
}
const tau=Math.PI*2,cream="#fff2bd",pink="#ee3978",mint="#46e5cf",ink="#231631";
function dot(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function word(c,t,x,y,size,color,max=2000){
    c.textAlign="center";c.textBaseline="middle";c.fillStyle=color;
    c.font="900 "+size+"px Arial";c.fillText(t,x,y,max);
}
function card(c,g,i,label,accent){
    c.fillStyle=ink;c.fillRect(0,0,500,600);
    c.fillStyle=accent;c.fillRect(4,4,492,88);
    word(c,label,250,51,53,ink,464);
    const a=g.cards[i],win=lines.find(l=>l.every(j=>g.called.has(a[j])));
    a.forEach((n,j)=>{
        const x=50+j%5*100,y=150+Math.floor(j/5)*100;
        c.fillStyle=win?.includes(j)?"#ffc74c":"#fff6dd";c.fillRect(x-47,y-47,94,94);
        if(g.called.has(n))dot(c,x,y,43,win?.includes(j)?ink:"#db235a");
        word(c,n||"★",x,y+3,60,g.called.has(n)?"white":ink);
    });
}
const OUTLINE="M18 90 L120 66 L155 30 L380 30 Q512 -23 644 30 L869 30 L904 66 L1006 90 L974 183 L919 180 L879 225 L145 225 L105 180 L50 183 Z";
// The same outline as points (sign units, 1024 by 256), for the chase bulbs.
function outlinePoints(step){
    const corners=[[18,90],[120,66],[155,30],[380,30],"Q",[869,30],[904,66],[1006,90],[974,183],[919,180],[879,225],[145,225],[105,180],[50,183],[18,90]];
    const path=[];
    for(const p of corners){
        if(p==="Q"){for(let i=1;i<=24;i++){const t=i/24;path.push([(1-t)**2*380+2*t*(1-t)*512+t*t*644,(1-t)**2*30+2*t*(1-t)*-23+t*t*30]);}}
        else path.push(p);
    }
    const lens=path.slice(1).map((p,i)=>Math.hypot(p[0]-path[i][0],p[1]-path[i][1]));
    const total=lens.reduce((a,b)=>a+b),n=Math.round(total/step),out=[];
    for(let k=0,i=0,start=0;k<n;k++){
        const d=k*total/n;
        while(d>start+lens[i]){start+=lens[i];i++;}
        const t=(d-start)/lens[i],[ax,ay]=path[i],[bx,by]=path[i+1];
        out.push([ax+(bx-ax)*t,ay+(by-ay)*t]);
    }
    return out;
}
function marquee(c,inside){
    c.save();c.scale(2,2);
    const outline=new Path2D(OUTLINE);
    c.fillStyle="#381735";c.fill(outline);c.lineJoin="round";
    for(const [w,color] of [[26,"#48172e"],[18,"#f5a339"],[10,"#ac2345"]]){
        c.strokeStyle=color;c.lineWidth=w;c.stroke(outline);
    }
    // The big front sign's lettering and lamps are built in 3D (channel letters and real bulbs).
    if(!inside){c.restore();return;}
    c.setLineDash([1,18]);c.lineCap="round";c.lineWidth=7;c.strokeStyle=cream;c.stroke(outline);c.setLineDash([]);
    const title=inside?"Champion's Hall BINGO":"BINGO BATTLE";
    c.font=inside?"italic 900 94px Georgia":"900 132px Arial Black, Arial";
    c.textAlign="center";c.textBaseline="middle";c.translate(512,129);
    c.scale(790/c.measureText(title).width,1);
    for(const [width,color,y] of [[19,"#120e29",9],[13,"#ab1c56",7],[8,cream,0]]){
        c.lineWidth=width;c.strokeStyle=color;c.strokeText(title,0,y);
    }
    c.fillStyle=inside?"#137c80":"#cc245f";c.fillText(title,0,0);
    c.restore();
    // Sample the letter interiors for inset lamps.
    const data=c.getImageData(0,0,2048,512).data;
    for(let y=125;y<396;y+=17)for(let x=220;x<1828;x+=17){
        const k=(y*2048+x)*4;
        if(inside?data[k]===19&&data[k+1]===124:data[k]===204&&data[k+1]===36)dot(c,x,y,5,cream);
    }
}
export function mountBingo(app,world,group,solid,finish,audio,getUI){
    const x=1.3,root=group(world,"Bingo Battle"),fixed=group(root,"Champion's Hall"),res=[];
    root.setLocalPosition(x,0,62.55);root.setLocalEulerAngles(0,180,0);
    function mat(color,light=.43){
        const m=finish("Bingo "+color,color);m.emissive.copy(m.diffuse);m.emissiveIntensity=light;m.update();res.push(m);return m;
    }
    const plum=mat("#501535"),teal=mat("#08696e"),dark=mat(ink),gold=mat("#e69a38"),ivory=mat(cream),rose=mat(pink),aqua=mat(mint),blue=mat("#397cef"),lamp=mat("#ffe694",2),oak=mat("#80401e");
    function print(w,h,draw,alpha=false){
        const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
        const c=canvas.getContext("2d"),t=new Texture(app.graphicsDevice,{width:w,height:h,mipmaps:true,anisotropy:8});
        const m=mat("#ffffff",.65);res.push(t);
        draw?.(c);t.setSource(liveCanvas(canvas));m.diffuseMap=m.emissiveMap=t;
        if(alpha){m.opacityMap=t;m.opacityMapChannel="a";m.alphaTest=.45;}
        m.update();return {m,c,refresh(){t.upload();}};
    }
    const part=(p,type,m,...a)=>solid(p,m.name,type,m,a.slice(0,3),a.slice(3));
    const box=(m,...a)=>part(fixed,"box",m,...a);
    const orb=(m,...a)=>part(fixed,"sphere",m,...a);
    const cyl=(m,...a)=>part(fixed,"cylinder",m,...a);
    const panel=(m,X,Y,Z,w,h)=>part(fixed,"plane",m,X,Y,Z,w,1,h).setLocalEulerAngles(90,0,0);
    const load=async(url,art,draw)=>{
        const img=new Image();img.src=url;await img.decode();draw(art.c,img);art.refresh();
    };
    const timber=print(2048,208),silk=print(1024,512,c=>{c.fillStyle="white";c.fillRect(0,0,1024,512)});
    // The cover shares the ball artwork and the upright orientation of the number plate.
    const cover=print(256,256,null,true);
    const loaded=Promise.all([load(wood,timber,(c,i)=>c.drawImage(i,0,0,2048,208)),load(logo,silk,(c,i)=>{
        for(let j=0;j<4;j++)c.drawImage(i,32+j*256,160,192,192);
        const face=cover.c;
        dot(face,128,128,122,"white");
        face.save();face.clip();face.drawImage(i,19,19,218,218);face.restore();
        cover.refresh();
    })]);
    const map=(url,srgb)=>{
        const t=new Texture(app.graphicsDevice,{name:"Bingo "+url.split("/").pop(),srgb,anisotropy:8,addressU:ADDRESS_REPEAT,addressV:ADDRESS_REPEAT});
        const img=new Image();img.onload=()=>{if(!t.destroyed)t.setSource(img);};img.src=url;res.push(t);return t;
    };
    // French-polished walnut: MaterialCraft roughness and normal under a clear coat, like the other Midway counters.
    timber.m.normalMap=map(woodNormal,false);timber.m.bumpiness=1;
    timber.m.glossMap=map(woodRough,false);timber.m.glossMapChannel="g";timber.m.glossInvert=true;timber.m.gloss=1;
    timber.m.clearCoat=.55;timber.m.clearCoatGloss=.86;timber.m.emissiveIntensity=.42;timber.m.update();
    silk.m.gloss=.91;silk.m.emissiveIntensity=.26;silk.m.update();
    const ball=part(root,"sphere",silk.m,0,0,0,.186,.186,.186);
    // Polish pass: the TextureCraft wood and MaterialCraft normal and roughness maps the other Midway booths use.
    const slatMaps={color:map(slatColor,true),rough:map(slatRough,false),normal:map(slatNormal,false)};
    function slatted(hex,light,tile){
        const m=mat(hex,light);m.name="Bingo painted slats "+hex+" "+tile;
        m.diffuseMap=m.emissiveMap=slatMaps.color;m.normalMap=slatMaps.normal;m.bumpiness=.9;
        m.glossMap=slatMaps.rough;m.glossMapChannel="g";m.glossInvert=true;m.gloss=1;
        for(const k of ["diffuse","emissive","normal","gloss"])m[k+"MapTiling"].set(...tile);
        m.update();return m;
    }
    // The back wall: 1 m slat sheets across its 9.8 by 4.3 m face.
    box(slatted("#7a2450",.36,[9.8,4.3]),0,2.15,-3.68,9.8,4.3,.19);
    box(dark,0,.02,0,9.76,.09,7.56);box(teal,0,4.37,0,9.95,.23,7.85);
    box(plum,0,.54,3.37,9.75,1.04,.89);box(oak,0,.995,3.37,9.82,.14,1);
    part(fixed,"plane",timber.m,0,1.073,3.37,9.82,1,1);
    for(const y of [.14,.92,1.04,4.26,4.45])box(gold,0,y,3.91,9.91,.046,.07);
    for(let j=-6;j<=6;j++){
        const X=j*.72;
        box(teal,X,.53,3.83,.67,.66,.05);
        box(gold,X,.54,3.87,.37,.37,.048).setLocalEulerAngles(0,0,45);
        orb(j%2?rose:ivory,X,.54,3.91,.3,.3,.085);
    }
    const tealSlat=slatted("#0f8a8f",.34,[.125,4.16]);
    for(const side of [-1,1]){
        box(plum,4.82*side,2.11,0,.14,4.22,7.6);
        for(let j=-8;j<=8;j++)box(j%2?tealSlat:gold,4.73*side,2.16,j*.44,.065,4.16,j%2?.34:.038);
        cyl(teal,4.75*side,2.2,3.88,.32,4.4,.32);
        for(let i=0;i<18;i++)orb(lamp,4.75*side,.23+i*.228,4.04,.084,.084,.084);
        for(let i=0;i<5;i++)box(i%2?gold:teal,side*(4.4-i*.124),2,-3.54,.085,4,.085);
    }
    for(let i=-22;i<=22;i++)orb(lamp,i*.208,4.31,3.98,.094,.094,.094);
    panel(print(2048,512,c=>marquee(c,false),true).m,0,5.28,4,9.6,2.4);
    // Bulb-lit channel letters and a chase-bulb border, lit like the Dapper Darts and Midway marquees:
    // warm white glass glowing amber, each lamp seated in a brass collar.
    function bulb(name,ei){
        const m=finish("Bingo marquee "+name,"#fff6de");m.emissive.fromString("#ffd88e");m.emissiveIntensity=ei;m.gloss=.6;m.update();res.push(m);return m;
    }
    const collar=mat("#8c6a40",.15),letterLamp=bulb("letter lamps",2.6),chase=[0,1,2].map(i=>bulb("chase lamps "+i,2));
    // Sign units (the plaque art is 1024 by 256 over 9.6 by 2.4 m) to booth space. The panel faces the player
    // (booth +z), so the art's left is the booth's -x: art u runs with booth +x.
    const sign=(u,v)=>[(u/1024-.5)*9.6,5.28+(.5-v/256)*2.4];
    outlinePoints(21).forEach(([u,v],i)=>{
        const [X,Y]=sign(u,v);
        cyl(collar,X,Y,4.012,.12,.014,.12).setLocalEulerAngles(90,0,0);
        orb(chase[i%3],X,Y,4.05,.088,.088,.07);
    });
    {
        const text="BINGO BATTLE",font="900 240px Arial Black, Arial",width=7.5,height=.98,cx=0,cy=5.27,depth=.14,lampR=.036,spacing=.135;
        const probe=document.createElement("canvas").getContext("2d");probe.font=font;
        const mt=probe.measureText(text),asc=mt.actualBoundingBoxAscent,desc=mt.actualBoundingBoxDescent;
        const left=mt.actualBoundingBoxLeft,tw=left+mt.actualBoundingBoxRight,pad=16;
        const cw=Math.ceil(tw)+pad*2,ch=Math.ceil(asc+desc)+pad*2,s=Math.min(width/tw,height/(asc+desc)),ox=pad+left,oy=pad+asc;
        let alpha;
        const face=print(cw,ch,c=>{
            c.font=font;c.textBaseline="alphabetic";c.fillStyle=pink;c.fillText(text,ox,oy);
            alpha=c.getImageData(0,0,cw,ch).data;
            c.globalCompositeOperation="source-atop";c.lineJoin="round";c.lineWidth=18;c.strokeStyle=cream;c.strokeText(text,ox,oy);
        },true);
        face.m.emissiveIntensity=.55;face.m.gloss=.7;face.m.update();
        // Gilt returns: the letter outline stacked behind the face so the letters read as cast metal from the side.
        const gilt=finish("Bingo marquee letter returns","#b98d34");
        gilt.useMetalness=true;gilt.metalness=.7;gilt.gloss=.6;gilt.opacityMap=face.m.diffuseMap;gilt.opacityMapChannel="a";gilt.alphaTest=.45;gilt.update();res.push(gilt);
        for(let z=4.011;z<4+depth-.005;z+=.011)panel(gilt,cx,cy,z,cw*s,ch*s);
        panel(face.m,cx,cy,4+depth,cw*s,ch*s);
        for(const [px,py] of lampSpots(alpha,cw,ch,s,lampR,spacing)){
            const X=cx+(px-cw/2)*s,Y=cy+(ch/2-py)*s;
            cyl(collar,X,Y,4+depth+.006,lampR*3,.008,lampR*3).setLocalEulerAngles(90,0,0);
            orb(letterLamp,X,Y,4+depth+lampR*.7,lampR*2.3,lampR*2.3,lampR*1.9);
        }
    }
    const chaseOn=dt=>{
        const k=Math.floor(performance.now()/260)%3;
        chase.forEach((m,i)=>{const v=i===k?2.6:.55;if(m.emissiveIntensity!==v){m.emissiveIntensity=v;m.update();}});
    };
    app.on("update",chaseOn);
    panel(print(2048,512,c=>marquee(c,true),true).m,0,3.5,-3.22,6.2,1.55);
    const boards=range(3).map(i=>{
        const a=print(500,600),X=(i-1)*1.94;
        box(gold,X,1.79,-3.38,1.74,2.06,.14);panel(a.m,X,1.79,-3.29,1.66,1.99);return a;
    });
    const centerZ=-.19, R=settings.radius;
    const run=ramp.start-ramp.lip,mid=(ramp.start+ramp.lip)/2;
    const rampLength=run*Math.hypot(1,ramp.grade),pitch=Math.atan(ramp.grade)*360/tau;
    for(const i of [-1,0,1]){
        const X=i*2.35;
        cyl(dark,X,.12,4.45,.58,.09,.58);cyl(gold,X,.44,4.45,.12,.65,.12);
        cyl(gold,X,.73,4.45,.65,.1,.65);cyl(rose,X,.83,4.45,.68,.14,.68);
        const a=i*ramp.angle;
        box(teal,Math.sin(a)*mid,1.133,centerZ+Math.cos(a)*mid,.54,.09,rampLength).setLocalEulerAngles(pitch,a*360/tau,0);
        for(const side of [-1,1])box(gold,Math.sin(a)*mid+side*.25*Math.cos(a),1.19,centerZ+Math.cos(a)*mid-side*.25*Math.sin(a),.034,.06,rampLength).setLocalEulerAngles(pitch,a*360/tau,0);
    }
    for(const X of [-4,-1.18,1.18,4]){
        for(let j=0;j<4;j++)box(j%2?ivory:rose,X,1.09+j*.019,3.54,.42,.018,.47).setLocalEulerAngles(0,j*4,0);
        for(let j=0;j<3;j++){
            const xx=X-.17+j*.16;
            cyl([rose,aqua,blue][j],xx,1.22,3.12,.128,.29,.128);cyl(ivory,xx,1.4,3.12,.096,.09,.096);
        }
        cyl(teal,X+.36,1.28,3.48,.138,.4,.138);cyl(ivory,X+.36,1.29,3.48,.148,.156,.148);
        orb(teal,X+.36,1.47,3.48,.14,.14,.14);cyl(teal,X+.36,1.55,3.48,.062,.16,.062);cyl(gold,X+.36,1.64,3.48,.075,.028,.075);
    }
    // Numbered enamel medallions set into the polished rail.
    for(const [i,X] of [-3.2,-.66,.66,3.2].entries()){
        const inlay=print(128,128,c=>{
            dot(c,64,64,63,cream);dot(c,64,64,55,ink);dot(c,64,64,47,i%2?pink:mint);
            word(c,[7,12,18,24][i],64,70,60,cream);
        },true);
        part(fixed,"plane",inlay.m,X,1.078,3.65,.31,1,.31);
    }
    const plushCard=print(500,600,c=>card(c,deal(52,1),0,"B I N G O",mint));
    // Prize plush gets its own velour materials so plush-fur.js gives it fur like every other booth.
    function velour(color){
        const m=finish("Bingo plush velour "+color,color);m.emissive.copy(m.diffuse);m.emissiveIntensity=.3;m.gloss=.12;m.update();res.push(m);return m;
    }
    const fRose=velour(pink),fBlue=velour("#397cef"),fAqua=velour(mint),fIvory=velour(cream),fGold=velour("#e69a38");
    function plush(X,Y,Z,k){
        cyl(gold,X,(4.26+Y)/2,Z,.017,4.26-Y,.017);
        if(k<3){
            const color=[fRose,fBlue,fAqua][k];
            orb(color,X,Y,Z,.49,.75,.46);cyl(color,X,Y+.25,Z,.36,.22,.36);
            cyl(fIvory,X,Y+.41,Z,.29,.17,.29);orb(fIvory,X,Y+.5,Z,.3,.095,.3);
            for(const side of [-1,1])orb(color,X+side*.23,Y-.1,Z,.18,.25,.18);
        }else if(k===3){
            box(fRose,X,Y,Z,.61,.73,.22);panel(plushCard.m,X,Y,Z+.12,.56,.68);
        }else{
            orb(fGold,X,Y,Z,.95,.53,.5);orb(fRose,X,Y-.18,Z,.98,.19,.54);
            for(let j=-2;j<=2;j++){
                const h=j%2?.33:.49;
                orb(fGold,X+j*.19,Y+.16,Z,.19,h,.26);orb(lamp,X+j*.19,Y+.16+h/2,Z,.104,.104,.104);
            }
        }
        for(const j of [-1,1]){
            orb(dark,X+j*.09,Y+.03,Z+.236,.055,.075,.033);
            orb(ivory,X+j*.09-.008,Y+.047,Z+.253,.017,.017,.01);
            orb(k===3?fRose:fIvory,X+j*.13,Y-.34,Z+.06,.16,.14,.2);
        }
        for(let j=-3;j<=3;j++)orb(dark,X+j*.018,Y-.07+j*j*.003,Z+.245,.024,.024,.02);
    }
    for(let j=0;j<4;j++)for(const side of [-1,1]){
        plush(side*3.93,3.31-j%2*.36,-2.38+j*1.66,(j+(side>0?1:0))%5);
        plush(side*3.14,3.67,-1.7+j*1.45,(j+2)%5);
    }
    for(let i=-3;i<=3;i++)plush(i*.8,3.88,1.92,Math.abs(i)===0?4:Math.abs(i)-1);
    // Prize shelves packed with seated velour plush: stepped stands in both front corners behind the rail
    // and tall stands against the back wall either side of the house boards.
    const furs=[fRose,fBlue,fAqua,fGold,fIvory];
    function seated(X,Y,Z,k,s){
        const body=furs[k%5],trim=furs[(k+2)%5];
        orb(body,X,Y+.15*s,Z,.36*s,.32*s,.3*s);orb(body,X,Y+.42*s,Z+.01*s,.3*s,.28*s,.27*s);
        for(const j of [-1,1]){
            orb(body,X+j*.11*s,Y+.56*s,Z,.1*s,.11*s,.07*s);
            orb(trim,X+j*.12*s,Y+.05*s,Z+.12*s,.12*s,.1*s,.15*s);
            orb(dark,X+j*.055*s,Y+.45*s,Z+.13*s,.04*s,.05*s,.03*s);
        }
        orb(trim,X,Y+.37*s,Z+.13*s,.13*s,.09*s,.06*s);orb(dark,X,Y+.4*s,Z+.158*s,.035*s,.026*s,.02*s);
    }
    function stand(x0,x1,z,tiers){
        const n=Math.floor((x1-x0)/.26),w=x1-x0,cx=(x0+x1)/2;
        tiers.forEach(([y,dz],t)=>{
            box(oak,cx,y-.02,z+dz,w,.04,.3);box(gold,cx,y-.045,z+dz+.152,w+.024,.03,.012);
            // One backboard per step depth (a stand whose shelves share a depth gets a single full-height back).
            const last=tiers.findLastIndex(q=>q[1]===dz);
            if(last===t)box(plum,cx,(y-.04)/2+.004,z+dz-.13,w-.012,y-.048,.035);
            for(let i=0;i<n;i++)seated(x0+.13+i*(w-.26)/(n-1),y,z+dz,i*2+t+(x0>0?1:0),.52+((i+t)%3)*.05);
        });
        for(const x of [x0,x1])box(gold,x,(tiers.at(-1)[0]+.1)/2,z+tiers[0][1]-.15,.04,tiers.at(-1)[0]+.1,.04);
    }
    // Posters for other Midway games, framed and hung clear of the slatted side walls (slat faces at x ±4.6975).
    const frameWood=mat("#3b2414",.2);
    for(const [side,z,id] of [[1,-1.45,"broadside"],[1,.2,"soccer"],[-1,-1.45,"axe"],[-1,.2,"duck"]]){
        const w=.62,h=.84,g=group(fixed,"Poster "+id);
        g.setLocalPosition(side*4.655,1.72,z);g.setLocalEulerAngles(0,-90*side,0);
        // Four frame bars with the print set into them: nothing directly behind the print to z-fight with.
        for(const s of [-1,1]){part(g,"box",frameWood,0,s*(h/2+.02),0,w+.08,.04,.024);part(g,"box",frameWood,s*(w/2+.02),0,0,.04,h,.024);}
        part(g,"plane",print(512,Math.round(512*h/w),c=>drawPoster(id,c,512,Math.round(512*h/w))).m,0,0,0,w+.01,1,h+.01).setLocalEulerAngles(90,0,0);
    }
    for(const side of [-1,1]){
        const [a,b]=side>0?[3.22,4.62]:[-4.62,-3.22];
        stand(a,b,2.3,[[1.15,0],[1.47,-.34],[1.79,-.68]]);
        const [c,d]=side>0?[2.96,4.62]:[-4.62,-2.96];
        stand(c,d,-3.22,[[.9,0],[1.36,0],[1.82,0]]);
    }
    const beaconLight=mat("#fff583",1.5);
    const beacons=[-1,1].map(side=>{
        const b=group(root,"Rotating beacon");b.setLocalPosition(side*2.99,2.75,-2.8);
        part(b,"cylinder",dark,0,0,0,.37,.15,.37);
        part(b,"sphere",rose,0,.22,0,.35,.41,.35);
        part(b,"sphere",beaconLight,0,.23,.155,.2,.24,.14);return b;
    });
    cyl(teal,0,.49,centerZ,2*R,.86,2*R);
    const cradle=group(root,"Precessing wheel"),rim=group(cradle,"Retaining rail");
    cradle.setLocalPosition(0,1.1,centerZ);
    part(cradle,"cylinder",teal,0,-.096,0,2*R,.18,2*R);
    const disk=group(cradle,"Spinning number wheel"),skin=print(1536,1536,null,true);
    part(disk,"plane",skin.m,0,0,0,2*R,1,2*R);
    for(let j=0;j<96;j++){
        const a=tau*j/96;
        part(rim,"box",j%4?gold:rose,(R+.044)*Math.sin(a),.057,(R+.044)*Math.cos(a),.2,.151,.087).setLocalEulerAngles(0,a*360/tau,0);
    }
    const labels=range(pocketCount).map(i=>{
        const label=print(128,128,c=>word(c,i+1,64,70,86,"white"),true);
        const plate=part(disk,"plane",label.m,0,.005,0,.42,1,.42);
        plate.numberMaterial=label.m;
        return plate;
    });
    function paintDisk(){
        const c=skin.c;c.clearRect(0,0,1536,1536);
        for(const [r,color] of [[768,ink],[757,cream],[748,"#0c4d54"],[565,mint],[561,"#16354b"],[393,cream],[389,"#702449"],[221,gold],[217,"#16354b"],[69,gold],[63,ink]])dot(c,768,768,r,color);
        word(c,"★",768,772,86,cream);
        for(const h of g.holes){
            const X=768+h.x*768/settings.radius,Z=768+h.z*768/settings.radius;
            const on=h.closed;
            dot(c,X,Z,67,on?cream:gold);
            if(on)dot(c,X,Z,61,pink);
            else{dot(c,X,Z,57,"#080818");dot(c,X,Z+4,52,"#261831");}
            const label=labels[h.n-1];
            label.render.material=on?cover.m:label.numberMaterial;
            label.setLocalPosition(h.x,.005,h.z);
        }
        skin.refresh();
    }
    const eye=new Vec3(),look=new Vec3(),handoff=.64;
    let previousSeat=0;
    // Orbit about the wheel so the active ramp stays on the aiming axis.
    function seatView(position){
        const a=position*ramp.angle,s=Math.sin(a),c=Math.cos(a),z=62.55-centerZ;
        eye.set(x-6.65*s,4.16,z-6.65*c);
        look.set(x-1.89*s,1.12,z-1.89*c);
    }
    seatView(0);
    const overlay=document.createElement("div");
    overlay.style.cssText="position:absolute;inset:0;pointer-events:none;display:none;z-index:3";
    const banner=document.createElement("div");
    banner.style.cssText="position:absolute;top:13%;left:50%;transform:translateX(-50%);background:#30122eed;color:#fff3bd;font:bold clamp(12px,2vw,30px) Georgia;padding:.4em 1em;border:2px solid #ffbf54;border-radius:2em;white-space:nowrap";
    let flash=0,drop=null,g,stats,angle=0,b,charging=false,power=0,state="idle",seat=0,turn=0,starter=-1,notice="",pause=0;
    function refresh(){
        paintDisk();
        boards.forEach((m,i)=>{card(m.c,g,i+g.players,"HOUSE "+(i+1),pink);m.refresh()});
        if(state==="idle")return;
        overlay.replaceChildren(banner);
        banner.textContent=notice;banner.hidden=!notice;
        g.cards.forEach((_,i)=>{
            const house=i>=g.players,j=house?i-g.players:i;
            const a=document.createElement("canvas");a.width=500;a.height=600;
            a.style.cssText="position:absolute;width:min(15vw,19vh);"+(house?"right":"left")+":1%;top:"+(12+j*24)+"%;border-radius:5%;box-shadow:0 3px 10px #160a27aa";
            if(!house&&i===turn&&!g.done)a.style.outline="3px solid #ffd557";
            card(a.getContext("2d"),g,i,(house?"HOUSE ":"PLAYER ")+(j+1),house?pink:mint);overlay.append(a);
        });
    }
    function reset(players){
        const seed=crypto.getRandomValues(new Uint32Array(1))[0];
        g=deal(seed,players);stats={seed,players,wheel:pocketCount,turns:0};
        drop=null;b=null;charging=false;power=pause=0;notice="";turn=0;
    }
    ball.enabled=false;reset(1);refresh();
    function resolve(n){
        recordCall(stats,n);
        notice="Called "+n;
        call(g,n);
        b=null;pause=handoff;
        if(g.done){
            const winners=g.points.flatMap((p,i)=>p>=400?["P"+(i+1)]:[]);
            notice=g.win?"BINGO! "+winners.join(" + ")+(g.house?" · House tie":""):g.house?"HOUSE BINGO!":"Draw";
            flash=0;state="results";audio.sfx("buzzer");audio.sfx("finishBell");
        }else{
            previousSeat=station();turn=(turn+1)%g.players;audio.sfx("paperDing");
        }
        refresh();
    }
    function station(){return g.players===1?seat:g.players===2?turn*2-1:turn-1}
    function tick(dt){
        if(state==="idle")return;
        if(state==="results"){
            flash+=dt;
            if(flash<2.8&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
                for(const light of beacons)light.rotateLocal(0,dt*495,0);
                beaconLight.emissiveIntensity=1.8+1.6*Math.sin(flash*12);beaconLight.update();
                banner.style.borderColor=Math.sin(flash*12)>0?mint:cream;
            }
            return;
        }
        if(charging)power=Math.min(1,power+dt*.86);
        if(pause>0&&(pause-=dt)<=0)banner.hidden=true;
        for(let left=Math.min(dt,.1);left>0;left-=1/180){
            const h=Math.min(left,1/180);angle+=settings.spin*h;
            if(drop){
                const c=Math.cos(angle),s=Math.sin(angle);
                b.x=drop.x*c+drop.z*s;b.z=drop.z*c-drop.x*s;
                b.y-=h*1.8;
                if(b.y<.99){resolve(drop.n);drop=null;break}
            }else if(b){
                const landed=b.landed, vx=b.vx, vz=b.vz;
                const n=step(b,g.holes,angle,h);
                if(b.landed){
                    if(!landed)audio.sfx("ballWood",{pitch:1.5,vel:.55});
                    else if(Math.hypot(b.vx-vx,b.vz-vz)>.55)audio.sfx("rimTock",{pitch:1.1});
                    if(!n && b.t>=(b.nextRoll??0)){
                        const speed=Math.hypot(b.vx-settings.spin*b.z,b.vz+settings.spin*b.x);
                        if(speed>.12)audio.sfx("bingoRoll",{vel:Math.min(1,speed/3)});
                        b.nextRoll=b.t+.28;
                    }
                }
                if(n){drop=g.holes.find(h=>h.n===n);audio.sfx("bingoPocket");}

            }
        }
        if(!g.done&&pause>0){
            const t=pause/handoff;
            seatView(station()+(previousSeat-station())*t*t*(3-2*t));
        }else seatView(station());
        const slope=tilt(angle);
        cradle.setLocalEulerAngles(-slope.z*360/tau,0,slope.x*360/tau);
        disk.setLocalEulerAngles(0,angle*360/tau,0);
        for(const label of labels)label.setLocalEulerAngles(0,-angle*360/tau,0);
        ball.enabled=!g.done&&pause<=0;
        const p=b||launch(station(),0,0);ball.setLocalPosition(p.x,p.y,p.z+centerZ);
        if(b){
            // World axes are reversed by the booth's 180 degree heading.
            const degrees=Math.min(dt,.1)*360/(tau*settings.ball);
            ball.rotate(-b.rollZ*degrees,0,b.rollX*degrees);
        }
    }
    return {id:"bingo",title:"Bingo Battle",x,counterZ:57.9,reach:4.98,eye,look,fov:49,tick,loaded,players:1,
        pick(px){seat=Math.max(-1,Math.min(1,Math.round((x-px)/2.35)));seatView(seat)},
        get standX(){return x-seat*2.35},
        still(){batchStatic(app,"Hall fittings",[fixed]);batchStatic(app,"Wheel rail",[rim])},
        start(){
            reset(this.players);turn=starter=(starter+1)%g.players;
            getUI().append(overlay);overlay.style.display="block";state="playing";refresh();tick(0);audio.sfx("roundStart");
        },
        closeCards(){overlay.remove()},
        leave(){overlay.remove();state="idle";b=null;charging=false;ball.enabled=false},
        charge(){if(state==="playing"&&!b&&pause<=0){charging=true;power=0}},
        cancelCharge(){charging=false;power=0},
        release(o,a){
            if(!charging)return;
            const f=(o.y-1.1)/(o.y-a.y);
            const X=x-o.x-(a.x-o.x)*f,Z=62.55-centerZ-o.z-(a.z-o.z)*f;
            const t=station()*ramp.angle;
            const offset=Math.atan2(X*Math.cos(t)-Z*Math.sin(t),Math.max(.1,ramp.lip-X*Math.sin(t)-Z*Math.cos(t)));
            b=launch(station(),Math.max(-1.02,Math.min(1.02,offset)),power);
            audio.sfx("duckRoll",{vel:b.speed/7,dur:.45});this.cancelCharge();
        },
        get state(){return state},get charging(){return charging},get power(){return power},
        get powerLabel(){return "Time the spin · release to roll"},
        get hud(){return "Player "+(turn+1)+"   •   "+(pocketCount-g.turns)+" open holes   •   "+(g.called.size-1)+" called"},
        get result(){return notice+" · "+Math.max(...g.points||[0])/100+" tickets"},
        get stats(){return {score:Math.max(...g.points||[0]),stats,extra:{prize:notice}}},
        destroy(){app.off("update",chaseOn);overlay.remove();root.destroy();res.forEach(r=>r.destroy())}
    };
}
