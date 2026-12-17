import {Kit,lampSpots} from "./darts-pub.js";
import {inks,printSet,star} from "./big-top-print.js";
import {mechanism} from "./big-top-motion.js";
import {Color,Entity,Texture,VertexIterator} from "playcanvas";
import {batchStatic} from "./static-batch.js";
import {MACHINES,colors} from "./big-top.mjs";
import {paint} from "./big-top-art.js";
import {controls} from "./big-top-controls.js";
import {mountArcade} from "./arcade-host.js";
import {pegboard} from "./arcade-pegboard.js";
import {bigWheel} from "./arcade-wheel.js";
import {fourStar} from "./arcade-drums.js";
import {clawCrane} from "./arcade-crane.js";
import {horseDerby} from "./arcade-derby.js";
import {highStriker} from "./arcade-striker.js";
import {fortuneTeller} from "./arcade-oracle.js";
import {punchBoard} from "./arcade-punch.js";
import {cyclone} from "./arcade-chase.js";
import {luckyReels} from "./arcade-reels.js";
import {paintMural} from "./big-top-mural.js";
import { liveCanvas } from "./memory-trim.js";

// Machines rebuilt as physical Blender models (arcade-host.js). The rest still use the painted cabinets below.
const RIGS={pegdrop:pegboard,wheel:bigWheel,drums:fourStar,crane:clawCrane,horses:horseDerby,striker:highStriker,oracle:fortuneTeller,punch:punchBoard,chase:cyclone,reels:luckyReels};

export function clearGrove(midway){
 const seen=new Set();
 for(const r of midway.findByName("Fairground perimeter surfaces")?.findComponents("render")||[]){
    for(const {mesh,material} of r.meshInstances){
       if(!/foliage|Tree bark/.test(material.name)||seen.has(mesh.vertexBuffer))continue;
       const vb=mesh.vertexBuffer,it=new VertexIterator(vb),p=[];
       seen.add(vb);it.readData("POSITION",p);
       // Move the whole east grove back beyond the pavilion.
       for(let i=0;i<p.length;i+=3)if(p[i]>41&&p[i+2]>34&&p[i+2]<68)p[i]+=35;
       it.writeData("POSITION",p,vb.numVertices);it.end();
    }
 }
}
export function mountTop(app,world,group,solid,finish,audio,scores,fetchModel){
 const root=group(world,"Big Top • Ticket Arcade"),owned=[],sites=[],blockBoxes=[],placements=[];
 function mat(name,color,lit=0){
    const m=finish(name,color,.6);
    if(lit){m.emissive.copy(m.diffuse).mulScalar(lit);m.update()}
    owned.push(m);return m;
 }
 const red=mat("Crimson canvas","#cf2548",.28),ivory=mat("Vanilla canvas","#fff1c6",.25),
 brass=mat("Gold trim","#e69933",.36),black=mat("Lacquer","#221632"),wood=mat("Deck","#7b4230",.15),
 trim=colors.map(v=>mat("Enamel",v,.4)),lights=[0,1,2].map(i=>mat("Chaser","#ffdb83",2));
 function part(parent,m,x,y,z,w,h,d,type="box"){
    return solid(parent,m.name,type,m,[x,y,z],[w,h,d]);
 }
 const lamp=(e,i,x,y,z,r=.08)=>part(e,lights[i%3],x,y,z,r,r,r,"sphere");
 function print(name,w,h,draw){
    const sheet=document.createElement("canvas");sheet.width=w;sheet.height=h;draw(sheet.getContext("2d"));
    const tex=new Texture(app.graphicsDevice,{name,srgb:true,mipmaps:true});tex.setSource(sheet);
    const m=mat(name,"#777777");m.emissive.set(.95,.95,.95);m.emissiveMap=m.diffuseMap=tex;m.update();owned.push(tex);return m;
 }
 const center=49.8;

 part(root,wood,55,-.073,center,33.5,.16,17.16);
 for(let i=0;i<82;i++)part(root,i%3?wood:black,38.5+i*.405,.009,center,.012,.006,17.15);
 for(const side of [-1,1]){
    part(root,red,55,.017,center+side*3.75,33,.012,2.6);
    for(const a of [-1,1])part(root,brass,55,.025,center+side*3.75+a*1.18,32.99,.01,.052);   // ends stop short of the runner's
    for(let i=0;i<32;i++){
       const x=38.37+(i+.5)*1.04,m=i%2?red:ivory;
       part(root,m,x,5.94,center+side*4.29,1.04,.075,9.01).setLocalEulerAngles(side*17.8,0,0);
       part(root,m,x,4.4,center+side*8.58,1.04,.56,.09);
       part(root,m,x,4.16,center+side*8.58,1.04,.64,.1,"sphere");
       lamp(root,i,x,4.07,center+side*8.46,.15);
    }
    for(let i=0;i<=4;i++){
       const x=38.37+8.32*i,z=center+side*8.46;
       part(root,red,x,2.3,z,.21,4.6,.21,"cylinder");
       for(const h of [.3,1,3.8,4.4])part(root,brass,x,h,z,.29,.14,.29,"cylinder");
       blockBoxes.push([x-.32,x+.32,z-.32,z+.32]);
    }
 }
 for(let j=0;j<=4;j++){
    const x=38.37+j*8.32;
    for(let i=0;i<=40;i++){
       const z=(i-20)*.42,h=4.1+1.55*(1-(i-20)**2/400);
       if(!j&&Math.abs(z)<4.3)continue; // the marquee fills the entrance arch here
       lamp(root,i+j,x,h,center+z,.145);
       if(i<40)part(root,black,x,h,center+z,.034,.032,.46).setLocalEulerAngles((i-20)*2,0,0);
    }
 }
 for(let i=0;i<28;i++)lamp(root,i,38.21,4.07,44.4+i*.4,.16);
 const ids=Object.keys(MACHINES);
 const kit=new Kit(),meshes=[];
 // TICKET ARCADE marquee: a framed board hung just in front of the entrance arch, with cast channel letters
 // (Sancreek, red faces with a gold inline, gilt returns) studded with lamp bulbs and a chase-bulb border,
 // lit like the booth marquees. It is lettered on both faces, so it reads from the midway and from inside the tent.
 let gone=false;
 (async()=>{
    await document.fonts.load("400 300px Sancreek").catch(()=>{});
    if(gone)return;
    const signKit=new Kit(),bx=38.05,by=4.85,half=.08;
    const board=mat("Marquee board","#2a1240",.12),rim=mat("Marquee rim","#e0a446",.3);
    const collar=mat("Marquee lamp collar","#8c6a40",.12);
    const bulbs=mat("Marquee letter lamps","#fff6de");bulbs.emissive.fromString("#ffd88e");bulbs.emissiveIntensity=2.6;bulbs.gloss=.6;bulbs.update();
    signKit.add(board,"box",[bx,by,center],[half*2,1.2,8]);
    signKit.add(rim,"box",[bx,by,center],[.1,1.4,8.2]);
    const text="TICKET ARCADE",font="400 300px Sancreek, Georgia, serif",width=7.3,height=.78,depth=.12,lampR=.032,spacing=.13;
    const probe=document.createElement("canvas").getContext("2d");probe.font=font;
    const mt=probe.measureText(text),asc=mt.actualBoundingBoxAscent,desc=mt.actualBoundingBoxDescent;
    const left=mt.actualBoundingBoxLeft,tw=left+mt.actualBoundingBoxRight,pad=16;
    const cw=Math.ceil(tw)+pad*2,ch=Math.ceil(asc+desc)+pad*2,sc=Math.min(width/tw,height/(asc+desc)),ox=pad+left,oy=pad+asc;
    const sheet=document.createElement("canvas");sheet.width=cw;sheet.height=ch;
    const c=sheet.getContext("2d");c.font=font;c.textBaseline="alphabetic";c.fillStyle="#d8203c";c.fillText(text,ox,oy);
    const alpha=c.getImageData(0,0,cw,ch).data;
    c.globalCompositeOperation="source-atop";c.lineJoin="round";c.lineWidth=14;c.strokeStyle="#ffcf5a";c.strokeText(text,ox,oy);
    const tex=new Texture(app.graphicsDevice,{name:"Marquee letters",srgb:true,mipmaps:true,anisotropy:8});tex.setSource(sheet);owned.push(tex);
    const face=mat("Marquee letter faces","#ffffff");face.emissive.set(.55,.55,.55);
    face.diffuseMap=face.emissiveMap=face.opacityMap=tex;face.opacityMapChannel="a";face.alphaTest=.45;face.gloss=.7;face.update();
    const gilt=mat("Marquee letter returns","#b98d34");
    gilt.useMetalness=true;gilt.metalness=.7;gilt.gloss=.6;gilt.opacityMap=tex;gilt.opacityMapChannel="a";gilt.alphaTest=.45;gilt.update();
    const spots=lampSpots(alpha,cw,ch,sc,lampR,spacing);
    // s=-1 is the midway face (looking +x, text runs toward +z); s=1 is the inside face (text runs toward -z).
    for(const s of [-1,1]){
       const at=(px,py,x)=>[x,by+(ch/2-py)*sc,center-s*(px-cw/2)*sc];
       const quad=(m,x)=>signKit.quad(m,[at(0,ch,x),at(cw,ch,x),at(cw,0,x),at(0,0,x)]);
       const surface=bx+s*half;
       for(let d=.011;d<depth-.004;d+=.011)quad(gilt,surface+s*d);
       quad(face,surface+s*depth);
       for(const [px,py] of spots){
          const p=at(px,py,surface+s*(depth+.006));
          signKit.add(collar,"cylinder",p,[lampR*3,.008,lampR*3],[0,0,90]);
          signKit.add(bulbs,"ball",[p[0]+s*lampR*.7,p[1],p[2]],[lampR*1.9,lampR*2.3,lampR*2.3]);
       }
       // chase bulbs round the board's edge, on the arcade's own chasing lamp material
       const edge=[];
       for(let k=0;k<=38;k++)edge.push([center-3.88+k*7.76/38,by+.5]);
       for(let k=1;k<5;k++)edge.push([center+3.88,by+.5-k*.2]);
       for(let k=38;k>=0;k--)edge.push([center-3.88+k*7.76/38,by-.5]);
       for(let k=4;k>0;k--)edge.push([center-3.88,by+.5-k*.2]);
       edge.forEach(([z,y],i)=>{
          signKit.add(collar,"cylinder",[surface+s*.006,y,z],[.1,.008,.1],[0,0,90]);
          signKit.add(lights[i%3],"ball",[surface+s*.03,y,z],[.07,.075,.075]);
       });
    }
    signKit.build(app.graphicsDevice,root,"Ticket Arcade marquee",meshes);
 })();
 const labels={};
 for(const n of [4,8,15])labels[n]=print("Ticket "+n,96,80,c=>{
    c.fillStyle="#ffdf89";c.fillRect(0,0,96,80);c.fillStyle="#271326";c.font="900 58px Georgia";c.textAlign="center";c.fillText(n,48,61);
 });
 const carpet=print("Woven star runner",512,512,c=>{
    c.fillStyle="#8b192c";c.fillRect(0,0,512,512);
    for(let j=-1;j<9;j++)for(let k=0;k<8;k++){
       const u=32+64*k,v=32+64*j;
       star(c,u,v,16,"#d1834245",8);star(c,u,v,8,"#611124",8);
    }
    for(const a of [20,492]){
       c.fillStyle="#d79743";c.fillRect(a-10,0,2,512);c.fillRect(a+8,0,2,512);
       for(let j=0;j<16;j++)star(c,a,16+j*32,7,"#ffce83",4);
    }
 });
 carpet.emissive.set(.48,.48,.48);carpet.update();
 for(const a of [-1,1])for(let j=0;j<13;j++){
    const x=38.5+2.54*j,z=center+a*3.75;
    kit.quad(carpet,[[x,.033,z-1.3],[x,.033,z+1.3],[x+2.54,.033,z+1.3],[x+2.54,.033,z-1.3]]);
 }
 // Canvas walls on the three sides away from the midway (the open front faces the midway at x 38.4). They hang just
 // outside the valances, the pillars and the deck edge, so nothing shares their plane; the back wall rises into the
 // gable a little above the roof line, so no sky shows between the roof's end and the wall.
 const WALL_Z=8.72,BACK_X=71.84,ridge=z=>Math.max(4.8,7.42-.321*Math.abs(z));
 for(const side of [-1,1]){
    const z=center+side*WALL_Z;
    for(let i=0;i<33;i++){
       const x0=38.37+i*1.04,x1=i===32?BACK_X:x0+1.04;
       kit.quad(i%2?red:ivory,[[x0,0,z],[x1,0,z],[x1,4.8,z],[x0,4.8,z]]);
    }
    blockBoxes.push([38.2,BACK_X+.2,z-.15,z+.15]);
 }
 for(let i=0;i<17;i++){
    const z0=-WALL_Z+i*WALL_Z*2/17,z1=z0+WALL_Z*2/17;
    kit.quad(i%2?ivory:red,[[BACK_X,0,center+z0],[BACK_X,0,center+z1],[BACK_X,ridge(z1),center+z1],[BACK_X,ridge(z0),center+z0]]);
 }
 blockBoxes.push([BACK_X-.15,BACK_X+.15,center-WALL_Z-.2,center+WALL_Z+.2]);
 // The mural, 8 cm in front of the back wall and behind the end arch of lamps and the pillars.
 const mural=print("Midway mural",2048,640,c=>paintMural(c,2048,640));
 mural.emissive.set(.78,.78,.78);mural.update();
 part(root,mural,BACK_X-.08,3.05,center,13,1,4.06,"plane").setLocalEulerAngles(90,-90,0);
 // Work lights: a shaded bulb on a drop cord over each aisle and the middle island, and two washes on the mural.
 const shade=mat("Lamp shade","#2f5c3a",.05),glow=mat("Work lamp bulb","#fff3d2",2.4);
 const work=(x,y,z,range,intensity,fixture=true)=>{
    const e=new Entity("Tent work light");e.setPosition(x,y,z);
    e.addComponent("light",{type:"omni",color:new Color(1,.88,.7),intensity,range,castShadows:false});
    root.addChild(e);
    if(!fixture)return;
    const roof=7.32-.321*Math.abs(z-center);
    part(root,black,x,(y+.3+roof)/2,z,.018,roof-y-.3,.018,"cylinder");
    part(root,shade,x,y+.2,z,.46,.2,.46,"cone");
    part(root,glow,x,y+.07,z,.15,.15,.15,"sphere");
 };
 for(const x of [42.53,50.85,59.17,67.49])for(const dz of [-4.1,0,4.1])work(x,dz?4.25:4.5,center+dz,8.5,dz?1.9:1.5);
 for(const dz of [-4.2,4.2])work(BACK_X-1.6,5,center+dz,6.5,1.1,false);
 for(let j=0;j<5;j++)for(let k=0;k<34;k++){
    const z=(k-16.5)*.49,y=4.08+1.55*(1-((k-16.5)/17)**2);
    if(!j&&Math.abs(z)<4.3)continue;
    kit.add(trim[(j+k)%4],"tri",[38.37+j*8.32,y-.07,center+z],[.43,.43,.43],[0,90,0]);
 }
 const models=ids.map((id,i)=>{
    const ink=mat(id+" lacquer",inks[i],.22);
    const art=printSet(print,id,i);
    const field=print(id,1200,780,c=>{c.scale(1.5,1.5);paint(c,{id,choice:i?0:5})});
    return {ink,field,...art};
 });
 const bulb=(x,y,z,r,j)=>kit.add(lights[j%3],"ball",[x,y,z],[r,r,r]);
 const velvet=mat("Dark cherry","#471921",.15);
 const chrome=mat("Nickel","#b4a68c",.22);
 const wainscot=print("Fluted mahogany",512,512,c=>{
    for(let j=0;j<512;j++){
       c.fillStyle="hsl(13 50% "+(20+4*Math.sin(j*.19)+2*Math.sin(j*1.2)+2*Math.sin(j*2.33))+"%)";c.fillRect(j,0,1,512);
    }
 });
 wainscot.emissive.set(.32,.32,.32);wainscot.update();
 function cabinet(i,x,z,dir){
    // Cyclone is modelled as one playing side: two copies back to back make one cabinet with a player on each face.
    if(ids[i]==="chase"){placements.push({id:"chase",x,z,yaw:0},{id:"chase",x,z,yaw:180});return}
    if(RIGS[ids[i]]){placements.push({id:ids[i],x,z,yaw:dir===1?0:180});return}
    if(i>=10)return;   // the punch board has no painted cabinet: it waits for its rig
    const id=ids[i],{ink,field,crown,bill,side}=models[i];
    const w=[2.06,1.36,2.74,1.65,1.52,2.44,1.55,1.38,1.42,1.94][i],d=i===5?1.42:i===1?.68:1;
    const fw=w-.18,fh=[1.44,1.62,3.14,1.08,1.14,1.27,1.28,.93,1.24,1.17][i];
    const top=.91+fh,cy=.91+fh/2,front=d/2;
    sites.push({id,i,x,z,dir,d,w,cy,fw,fh,front,field});
    blockBoxes.push([x-w/2-.23,x+w/2+.23,z-d/2-.29,z+d/2+.29]);
    kit.place([x,0,z],dir===1?0:180,1,()=>{
       function box(m,x,y,z,w,h,d){kit.add(m,"box",[x,y,z],[w,h,d])}
       function panel(m,x,y,z,w,h){
          kit.quad(m,[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]]);
       }
       
       const foot=i===6?w*.7:w;
       box(wainscot,0,.38,0,foot,.7,d);
       for(const [h,r,m] of [[.07,.12,black],[.14,.025,brass],[.595,.055,ink],[.632,.019,brass],[.67,.05,velvet]]){
          box(m,0,h,0,foot+.04,r,d+.05);
       }
       box(ink,0,.36,front+.01,foot-.08,.38,.03);
       for(const a of [-1,1]){
          box(brass,a*(foot/2-.07),.36,front+.03,.018,.39,.02);
          for(let k=0;k<6;k++)box(black,a*foot*.32,.265+k*.035,front+.035,foot*.155,.017,.02);
       }
       box(black,0,.38,front+.04,.29,.27,.04);
       box(brass,0,.4,front+.07,.23,.17,.03);
       box(black,0,.4,front+.091,.17,.032,.018);
       box(wainscot,0,.706,0,w+.05,.09,d+.38);
       box(brass,0,.705,front+.198,w+.06,.026,.023);
       for(let j=0;j<(i===5?3:1);j++){
          const u=i===5?(j-1)*.73:0;
          for(const [m,h,r] of [[black,.76,.154],[brass,.778,.131],[red,.799,.11]])kit.add(m,"cylinder",[u,h,front+.096],[r,.032,r]);
       }
       if(i===3){
          const u=-.53;
          kit.add(chrome,"cylinder",[u,.895,front+.09],[.037,.18,.037]);
          kit.add(red,"sphere",[u,.978,front+.09],[.116,.116,.116]);
       }
       const depth=d;
       box(black,0,cy,-.06,w-.012,fh+.08,depth-.12);   // 6 mm inside the velvet band and columns: their sides shared x = ±w/2
       for(const a of [-1,1])box(velvet,a*(w/2-.04),cy,front-.07,.08,fh,.16);
       box(velvet,0,.835,0,w,.17,d+.025);
       panel(bill,0,.836,front+.017,fw,.144);
       panel(field,0,cy,front-.115,fw,fh);
       for(const a of [-1,1]){
          const u=a*(w/2-.044);
          box(ink,u,cy,front,.096,fh+.02,.135);
          for(const b of [-1,1])box(brass,u+b*.043,cy,front+.07,.013,fh,.014);
          box(brass,u,cy,-front,.08,fh,.08);
          {
             // The side art stops at the ink corner column, whose side face is 1 mm outside it.
             const sx=a*(w/2+.003),zf=Math.min(front*.9,front-.075),zb=-front*.9,p=a>0?zf:zb,q=a>0?zb:zf;
             kit.quad(side,[[sx,.92,p],[sx,.92,q],[sx,top,q],[sx,top,p]]);
          }
          for(let j=0;j<Math.floor(fh/.095);j++){
             const v=.96+j*.095;
             box(brass,u,v,front+.078,.054,.054,.019);
             bulb(u,v,front+.093,.047,j);
          }

          for(const h of [.91,top])box(brass,u,h,front,.136,.058,.18);
       }
       const cap=Math.min(.33,w*.162);
       for(const [y,r,m] of [[0,.065,brass],[cap/2+.03,cap,ink],[cap+.055,.052,brass],[cap+.099,.05,velvet]]){
          box(m,0,top+y,0,w+.08,r,d+.19);
       }
       panel(crown,0,top+.028+cap/2,front+.103,w+.05,cap);
       for(let j=0;j<w/.105;j++)bulb(-w/2+.05+j*.105,top+cap+.099,front+.113,.048,j);
       for(const a of [-1,1]){
          const u=a*(w*.5-.055);
          kit.add(brass,"sphere",[u,top+cap+.17,0],[.16,.16,.16]);
          kit.add(ink,"cylinder",[u,top+cap+.14,0],[.18,.065,.18]);
       }
       if(i===1||i===4||i===7){
          const h=top+cap+.118;
          kit.add(brass,"sphere",[0,h,0],[w*.76,.53,d*.93]);
          kit.add(ink,"sphere",[0,h+.035,0],[w*.7,.53,d*.91]);
          bulb(0,h+.311,0,.104,1);
       }
    });
 }
 // The 6 m High Striker (index 1) is too tall for the tent: its four tent slots go to the punch board (index 10),
 // and one striker stands in the middle of the first avenue (one per midway), clear of the festoon strings' crossings.
 // The two-sided Cyclones stand in the middle island (columns 0 and 4, a player on each aisle); the Big Wheel and
 // Peg Drop they displace take the wall slots the Cyclones used to have, so every game keeps its count.
 const tent=i=>i===1?10:i;
 for(let j=0;j<10;j++){
    const x=41.3+j*3.05;
    cabinet(j===6?2:tent(j),x,42.92,1);cabinet(j===2?0:tent((j+4)%10),x,56.78,-1);
    // The middle island's two rows stand back to back 2.7 m apart, so the deep four-drum cabinets clear the machine behind.
    if(j===0||j===4)cabinet(6,x,49.8,1);
    else{cabinet(tent((j+6)%10),x,48.45,-1);cabinet(tent((j+2)%10),x,51.15,1)}
 }
 for(const [i,x,z] of [[4,-10,10.75],[7,22,10.75],[8,12,50.3],[6,24,50.3]])cabinet(i,x,z,1);
 cabinet(1,15.2,10.75,1);
 batchStatic(app,"Big Top static", [...root.children]);
 kit.build(app.graphicsDevice,root,"Cabinet details",meshes);
 const arcade=mountArcade(app,root,{fetchModel,audio,scores,rigs:RIGS,placements});
 blockBoxes.push(...arcade.blockBoxes);
 let arcadeNear=false;
 const ui=controls(audio,scores);
 const live=print("Live playfield",1200,780,()=>{});
 const tex=live.diffuseMap,ctx=liveCanvas(tex.getSource()).getContext("2d");
 ctx.scale(1.5,1.5);
 let closest,time=0,occupied=null,rig=null;
 function release(){
    if(!occupied)return;
    rig.stage.destroy();rig.panel.destroy();
    occupied=rig=null;
 }
 function view(camera){
    if(!ui.active||!occupied)return;
    const o=occupied,{fw,fh,cy,dir,x,z,front}=o;
    const {clientWidth:w,clientHeight:h}=app.graphicsDevice.canvas;
    const span=Math.max(fh/.59,fw*h/(w*.82)),distance=Math.min(2.72,span*1.03);
    const y=cy-span*.02;
    camera.camera.fov=Math.atan(span/(2*distance))*360/Math.PI;
    camera.setPosition(x,y,z+dir*(front-.113+distance));camera.lookAt(x,y,z);
    ui.fit(fw*h/span,fh*h/span);
 }
 function open(o){
    if(occupied||!o)return;
    occupied=o;ui.enter(o);
    rig=mechanism(o,root,{part,group,brass,red,black,ivory,chrome,lights,trim,labels});
    rig.panel=part(root,live,o.x,o.cy,o.z+o.dir*(o.front-.113),o.fw,1,o.fh,"plane");
    rig.panel.setLocalEulerAngles(90,o.dir===1?0:180,0);
    rig.panel.render.castShadows=false;
 }
 function near(player){
    if(ui.active||arcade.active)return false;
    arcadeNear=arcade.near(player);
    if(arcadeNear)return true;
    closest=sites.find(o=>Math.abs(o.x-player.x)<o.w/2+.22&&(player.z-o.z)*o.dir>=o.d/2&&(player.z-o.z)*o.dir<o.d/2+1.85);
    if(closest)closest.station=Math.max(0,Math.min(2,1+Math.round((player.x-closest.x)*closest.dir/.73)));
    return !!closest;
 }
 return {sites,blockBoxes,near,loaded:arcade.loaded,get active(){return ui.active||arcade.active},
    get stationTitle(){return arcadeNear?arcade.title:MACHINES[closest.id].title+" • "+MACHINES[closest.id].price+" tickets"},
    view(camera){arcade.view(camera);view(camera)},enter(){if(arcadeNear)arcade.enter();else open(closest)},key:e=>arcade.key(e)||ui.key(e),tick(dt){
       time+=dt;arcade.tick(dt);lights.forEach((m,i)=>{m.emissive.copy(m.diffuse).mulScalar((Math.floor(time*6)+i)%3?.55:3);m.update()});
       ui.tick(dt);
       if(!ui.active){release();return}
       const s=ui.state;
       s.physical=true;
       rig.update(s);paint(ctx,s);tex.upload();
       if(s.p===1&&s.out?.tickets){
          const flash=1.4+Math.sin(time*14)*.45;
          live.emissive.set(flash,flash,flash);live.update();
       }else if(live.emissive.r!==.95){live.emissive.set(.95,.95,.95);live.update()}
    },destroy(){gone=true;release();ui.destroy();arcade.destroy();root.destroy();meshes.forEach(m=>m.destroy());owned.forEach(m=>m.destroy())}};
}
