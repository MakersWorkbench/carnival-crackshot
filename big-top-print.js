import {MACHINES} from "./big-top.mjs";
export const inks=["#b32436","#a21f24","#075454","#077886","#512364","#146043","#25457f","#9f2338","#164e6d","#af3e18","#6b3f12"];
const honey="#f9bd52",paper="#fff0bc",night="#21162c";
export function lettering(c,str,x,y,size,width,color=paper){
 c.save();c.translate(x,y);c.textAlign="center";c.textBaseline="middle";
 c.font="900 "+size+"px Sancreek, Georgia, serif";c.lineJoin="round";
 c.lineWidth=size*.092;c.strokeStyle="#2a1019";c.strokeText(str,0,4,width);c.fillStyle="#b96a28";c.fillText(str,0,4,width);
 c.fillStyle=color;c.fillText(str,0,0,width);c.restore();
}
export function star(c,x,y,r,color,points=5){
 c.beginPath();
 for(let j=0;j<points*2;j++){
    const a=j*Math.PI/points,q=j%2?r*.45:r;
    c.lineTo(x+q*Math.sin(a),y-q*Math.cos(a));
 }
 c.closePath();c.fillStyle=color;c.fill();
}
export function burst(c,w,h,tint){
 c.fillStyle=tint;c.fillRect(0,0,w,h);
 for(let j=0;j<30;j++){
    c.beginPath();c.moveTo(w/2,h/2);c.arc(w/2,h/2,w+h,j*Math.PI/15,(j+.5)*Math.PI/15);c.fillStyle="#ffdf8620";c.fill();
 }
 const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.6);
 g.addColorStop(0,"#ffcc7738");g.addColorStop(1,"#19091795");c.fillStyle=g;c.fillRect(0,0,w,h);
}
function border(c,w,h){
 for(const [d,col,l] of [[4,night,9],[11,honey,6],[21,paper,2]]){
    c.strokeStyle=col;c.lineWidth=l;c.strokeRect(d,d,w-d*2,h-d*2);
 }
}
export function printSet(print,id,i){
 const m=MACHINES[id],tint=inks[i];
 const crown=print(m.title+" carved letters",1280,216,c=>{
    burst(c,1280,216,tint);border(c,1280,216);
    for(const x of [91,1189]){
       star(c,x,108,55,honey);star(c,x,108,38,paper);
       for(const a of [-1,1])star(c,x+a*47,108+a*51,14,honey);
    }
    lettering(c,m.title.toUpperCase(),640,110,132,950);
 });
 const bill=print(m.title+" ticket legend",1536,156,c=>{
    c.fillStyle=night;c.fillRect(0,0,1536,156);border(c,1536,156);
    c.fillStyle=honey;c.fillRect(25,26,279,104);
    lettering(c,m.stake+" TICKETS",164,78,54,244);
    c.textAlign="center";c.textBaseline="middle";c.fillStyle=paper;c.font="bold 63px Georgia";
    c.fillText(m.sign,920,80,1140);
 });
 const side=print(m.title+" fairground lithograph",512,1024,c=>{
    burst(c,512,1024,tint);
    for(let j=0;j<62;j++)star(c,(j*163)%512,(j*241)%950,3+j%9,"#ffdb8170",4);
    for(let j=0;j<2;j++){
       c.strokeStyle=honey;c.lineWidth=4;c.beginPath();c.moveTo(0,78+j*60);c.quadraticCurveTo(256,210+j*95,512,78+j*60);c.stroke();
       for(let k=0;k<13;k++){
          const x=20+k*40,y=78+j*60+(132+j*35)*2*x/512*(1-x/512);
          c.beginPath();c.moveTo(x-17,y);c.lineTo(x+17,y);c.lineTo(x,y+44);c.fillStyle=[paper,"#d94237",honey,"#399a9c"][(k+j)%4];c.fill();
       }
    }
    for(const [r,col] of [[206,night],[196,honey],[183,night],[153,paper],[144,tint]]){
       c.beginPath();c.arc(256,473,r,0,7);c.fillStyle=col;c.fill();
    }
    for(let k=0;k<32;k++)star(c,256+167*Math.cos(k*Math.PI/16),473+167*Math.sin(k*Math.PI/16),9,honey);
    star(c,256,473,134,honey,12);star(c,256,473,105,night,12);
    lettering(c,"CC",256,479,92,165);
    c.fillStyle=night;c.fillRect(18,663,476,102);lettering(c,m.title,256,714,74,443);
    for(let j=0;j<12;j++){
       c.beginPath();c.moveTo(256,780);c.lineTo(j*43,930);c.lineTo((j+1)*43,930);c.fillStyle=j%2?paper:"#c83533";c.fill();c.fillRect(j*43,927,43,97);
    }
    star(c,256,787,24,honey);border(c,512,1024);
 });
 return {crown,bill,side};
}
// Original enamel emblems for the mechanical reels.
export function symbol(c,i,x,y){
 c.save();c.translate(x,y);
 function oval(x,y,w,h,color){c.beginPath();c.ellipse(x,y,w,h,0,0,7);c.fillStyle=color;c.fill()}
 if(i===3)lettering(c,"TMWB",0,0,43,151,honey);
 if(i===2){
    c.fillStyle="#744023";c.fillRect(-4,-47,8,30);oval(13,-36,15,7,"#277744");
    for(const d of [-1,1])oval(d*13,4,26,34,"#bd1627");
    oval(-18,-10,7,10,paper);oval(3,37,13,4,"#741926");
 }
 if(i===1){
    oval(-2,14,43,24,"#d98713");oval(-2,9,44,24,"#ffcf30");oval(16,-16,23,23,"#ffdc3e");
    oval(36,-9,17,6,"#d94c18");oval(21,-19,4,5,night);oval(-13,8,20,11,"#ee981d");
 }
 if(i===0){
    for(const d of [-1,1])oval(d*34,-3,15,23,"#bc2233");
    oval(0,1,33,38,"#fffaf0");for(const d of [-1,1])oval(d*12,-7,4,7,night);
    oval(0,18,19,11,"#b32232");oval(0,14,15,8,paper);oval(0,4,11,10,"#eb3031");oval(-4,0,3,3,paper);
    oval(0,-34,25,4,"#145285");c.fillStyle="#145285";c.fillRect(-15,-48,30,16);
 }
 c.restore();
}
