// CARNIVAL CRACKSHOT marquees on the two entrance arches (midway_avenue.py arch(), x -46.3 and 39.3, z ROW_MID).
// The arches are baked into midway.glb with an older "CARNIVAL MIDWAY" panel. Each new board hangs in front of
// that panel and covers it whole: the old panel, its text and its lamp row reach arch-local w .47, the board's back
// sits at .52, so no face here shares a plane with the baked sign. Two lines of Sancreek channel letters (red faces,
// gold inline, gilt returns) are studded with lamp bulbs, the same build as the Ticket Arcade marquee, and a chase-
// bulb border on a gilt frame runs on the midway's marquee chase (booth.js drives the `bulbs` map).
// Arch-local frame: u runs along the sign (reader's right), v is up, w points out of the sign face toward the midway.
import {Kit,lampSpots} from "./darts-pub.js";
import {StandardMaterial,Texture} from "playcanvas";

const ARCHES=[{x:-46.3,yaw:90},{x:39.3,yaw:-90}],ROW_MID=(3.9+17.6)/2;
const FONT="400 300px Sancreek, Georgia, serif";
// Board 8.6 x 1.9 m, centre v 6.9; frame bars wrap its edges (overlapping them, never flush with a board face).
const BOARD={w:8.6,h:1.9,v:6.9,back:.52,front:.62},BAR={t:.2,back:.46,front:.66};
const DEPTH=.1,LAMP_R=.03,SPACING=.12;

export function mountArchMarquees(app,world,bulbs){
 const device=app.graphicsDevice,meshes=[];
 let gone=false;
 function mat(name,hex,o={}){
    const m=new StandardMaterial();m.name=name;m.diffuse.fromString(hex);m.gloss=o.gloss??.35;
    if(o.metal!=null){m.useMetalness=true;m.metalness=o.metal}
    if(o.glow){m.emissive.fromString(o.glow);m.emissiveIntensity=o.ei??1}
    m.update();return m;
 }
 (async()=>{
    await document.fonts.load(FONT).catch(()=>{});
    if(gone)return;
    const kit=new Kit();
    const board=mat("Arch marquee board","#2a1240",{gloss:.3}),rim=mat("Arch marquee rim","#e0a446",{gloss:.55,metal:.6});
    const collar=mat("Arch marquee lamp collar","#8c6a40",{gloss:.4});
    const lamps=mat("Arch marquee letter lamps","#fff6de",{glow:"#ffd88e",ei:2.6,gloss:.6});
    // Three chase circuits for the border, on the same wave as the booth marquees (phase in sixths of a cycle).
    const chase=[0,2,4].map(p=>{const m=mat("Arch marquee chase "+p,"#ffdb83",{glow:"#ffd88e",ei:2,gloss:.6});bulbs?.set(m,p);return m;});
    const lines=[letters("CARNIVAL",7.36,7.4,.64),letters("CRACKSHOT",6.44,7.6,.68)];
    for(const {x,yaw} of ARCHES)kit.place([x,0,ROW_MID],yaw,1,()=>{
       const {w:bw,h:bh,v:bv}=BOARD,mid=(BOARD.back+BOARD.front)/2;
       kit.add(board,"box",[0,bv,mid],[bw,bh,BOARD.front-BOARD.back]);
       // Frame: top and bottom bars run past the side bars' outer faces, the side bars overlap into them.
       const bz=(BAR.back+BAR.front)/2,bd=BAR.front-BAR.back,ext=bw+.24;
       kit.add(rim,"box",[0,bv+bh/2-.03,bz],[ext,BAR.t,bd]);
       kit.add(rim,"box",[0,bv-bh/2+.03,bz],[ext,BAR.t,bd]);
       for(const s of [-1,1])kit.add(rim,"box",[s*(bw/2-.02),bv,bz],[BAR.t,bh-.1,bd]);
       // Two hangers up to the arch beam (beam rods at w ±.25, about 8.2 high here).
       for(const s of [-1,1])kit.span(rim,"box",[s*3.2,bv+bh/2+.06,bz],[s*3.2,8.22,.25],.035);
       for(const ln of lines)ln.build();
       // Chase bulbs round the frame, numbered round the loop so the chase travels.
       const edge=[],top=bv+bh/2-.03,bot=bv-bh/2+.03,half=bw/2-.02,nAcross=36,nUp=6;
       for(let k=0;k<=nAcross;k++)edge.push([-half+k*2*half/nAcross,top]);
       for(let k=1;k<nUp;k++)edge.push([half,top-k*(top-bot)/nUp]);
       for(let k=nAcross;k>=0;k--)edge.push([-half+k*2*half/nAcross,bot]);
       for(let k=nUp-1;k>0;k--)edge.push([-half,top-k*(top-bot)/nUp]);
       edge.forEach(([u,v],i)=>{
          kit.add(collar,"cylinder",[u,v,BAR.front+.004],[.1,.008,.1],[90,0,0]);
          kit.add(chase[i%3],"ball",[u,v,BAR.front+.035],[.07,.075,.075]);
       });
    });
    kit.build(device,world,"Arch marquee",meshes);

    // One line of channel letters: a canvas raster gives the face art, its alpha the letter shape for the gilt
    // returns, and lampSpots the bulb seats. Built once and placed on both arches.
    function letters(text,v,maxW,maxH){
       const probe=document.createElement("canvas").getContext("2d");probe.font=FONT;
       const mt=probe.measureText(text),asc=mt.actualBoundingBoxAscent,desc=mt.actualBoundingBoxDescent;
       const left=mt.actualBoundingBoxLeft,tw=left+mt.actualBoundingBoxRight,pad=16;
       const cw=Math.ceil(tw)+pad*2,ch=Math.ceil(asc+desc)+pad*2,sc=Math.min(maxW/tw,maxH/(asc+desc)),ox=pad+left,oy=pad+asc;
       const sheet=document.createElement("canvas");sheet.width=cw;sheet.height=ch;
       const c=sheet.getContext("2d",{willReadFrequently:true});c.font=FONT;c.textBaseline="alphabetic";c.fillStyle="#d8203c";c.fillText(text,ox,oy);
       const alpha=c.getImageData(0,0,cw,ch).data;
       c.globalCompositeOperation="source-atop";c.lineJoin="round";c.lineWidth=14;c.strokeStyle="#ffcf5a";c.strokeText(text,ox,oy);
       const tex=new Texture(device,{name:"Arch marquee "+text,srgb:true,mipmaps:true,anisotropy:8});tex.setSource(sheet);
       const face=mat("Arch marquee "+text+" faces","#ffffff",{gloss:.7});face.emissive.set(.55,.55,.55);
       face.diffuseMap=face.emissiveMap=face.opacityMap=tex;face.opacityMapChannel="a";face.alphaTest=.45;face.update();
       const gilt=mat("Arch marquee "+text+" returns","#b98d34",{gloss:.6,metal:.7});
       gilt.opacityMap=tex;gilt.opacityMapChannel="a";gilt.alphaTest=.45;gilt.update();
       const spots=lampSpots(alpha,cw,ch,sc,LAMP_R,SPACING);
       // Centre the inked glyphs (not the padded sheet) on the line.
       const gx=pad+tw/2,gy=pad+(asc+desc)/2;
       const at=(px,py,w)=>[(px-gx)*sc,v+(gy-py)*sc,w];
       return {build(){
          const quad=(m,w)=>kit.quad(m,[at(0,ch,w),at(cw,ch,w),at(cw,0,w),at(0,0,w)]);
          for(let d=.011;d<DEPTH-.004;d+=.011)quad(gilt,BOARD.front+d);
          quad(face,BOARD.front+DEPTH);
          for(const [px,py] of spots){
             const p=at(px,py,BOARD.front+DEPTH+.006);
             kit.add(collar,"cylinder",p,[LAMP_R*3,.008,LAMP_R*3],[90,0,0]);
             kit.add(lamps,"ball",[p[0],p[1],p[2]+LAMP_R*.7],[LAMP_R*2.3,LAMP_R*2.3,LAMP_R*1.9]);
          }
       }};
    }
 })();
 return {destroy(){gone=true;}};
}
