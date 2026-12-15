import {burst,inks,symbol,lettering,star} from "./big-top-print.js";
import {bins,wheel,colors,fruit,fortunes,toys,stack,blockX,lamp,fromStar,power,MACHINES} from "./big-top.mjs";
const ink="#13132e",gold="#ffcb52",cream="#fff4cf",mint="#53fbd1",red="#ff4265",tau=2*Math.PI;
const clamp=x=>Math.min(1,Math.max(0,x));
export function paint(c,s){
 const {id,t=0,x=400,y=240,choice=0,out,p=0,times=[],pot=20,station=0,serial}=s;
 
 function rect(x,y,w,h,color,r=8){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
 }
 function dot(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
 }
 function word(str,x,y,size,color=cream,max=740){
    c.font="900 "+size+"px 'Arial Black',Arial,sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillStyle=color;c.fillText(str,x,y,max);
 }
 function bulb(x,y,i){
    dot(x,y,7,"#8a491d");dot(x,y,5,(i+Math.floor(t/150))%3?cream:gold);
 }
 function ring(x,y,r,n){
    for(let i=0;i<n;i++)bulb(x+r*Math.sin(i*tau/n),y-r*Math.cos(i*tau/n),i);
 }
 c.save();
 const tint=inks[Object.keys(MACHINES).indexOf(id)];
 burst(c,800,520,tint);
 c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(7,6,786,508);
 for(let j=0;j<46;j++)star(c,15+(j*107)%770,15+(j*181)%490,4+j%6,"#ffdb8155",4);
 if(id==="pegdrop"){
    for(let j=0;j<10;j++)for(let i=0;i<=10-(j%2);i++){
       const u=60+68*i+34*(j%2),v=64+40*j;
       dot(u+3,v+6,10,"#1a0a1455");dot(u,v,8,"#9a6232");dot(u-2,v-3,5,cream);
    }
    bins.forEach((v,i)=>{rect(28+i*68,456,64,54,v===18?gold:v?"#1c8a91":"#2a1434");word(v,60+68*i,484,29,v===18?ink:cream)});
    const f=p*11,j=Math.min(10,Math.floor(f)),a=f-j,path=out?.path;
    const u=path?60+34*(path[j]+((path[j+1]??path[j])-path[j])*a):60+68*choice;
    const v=29+f*39-11*Math.sin(Math.PI*a);
    if(!s.physical){dot(u,v,18,red);dot(u,v,13,gold);word("★",u,v,19,ink)}
 }else if(id==="striker"){
    const h=s.hit??power(Math.floor(t));
    rect(365,58,70,427,gold);rect(375,62,50,416,ink);
    for(let i=0;i<=100;i+=5)rect(437,465-i*4,i%10?18:34,3,cream);
    ["Weakling","Rookie","Strong","Mighty","Champion"].forEach((v,i)=>word(v,611,465-[0,25,50,80,97][i]*4,33));
    dot(400,36,30,gold);star(c,400,35,23,ink);if(!s.physical)rect(352,451-h*4,96,28,mint);
    rect(105,65,68,400,"#181526");rect(109,465-h*4,60,h*4,mint);
    word(h,139,36,36);word("Swing "+Math.min(3,times.length+1)+" / 3",165,496,25);
    if(!s.physical){c.save();c.translate(650,436);c.rotate(s.hit!=null?-1.1:.32);rect(-9,-146,18,155,gold);rect(-63,-175,126,64,red);c.restore()}
 }else if(id==="wheel"){
    c.save();c.translate(400,218);c.scale(2,1.06);
    const turn=out?(tau*5-(out.slot+.5)*tau/24)*(1-(1-p)**4):0;
    c.rotate(turn);
    for(let i=0;i<24;i++){
       c.beginPath();c.moveTo(0,0);c.arc(0,0,193,-tau/4,-tau/4+tau/24);c.fillStyle=colors[wheel[i]];c.fill();c.strokeStyle=ink;c.stroke();
       bulb(0,-193,i);c.rotate(tau/48);word(["♥","♦","♣","★"][wheel[i]],0,-151,25);c.rotate(tau/48);
    }
    c.restore();c.save();c.translate(400,218);c.scale(2,1.06);c.translate(-400,-218);ring(400,218,116,32);dot(400,218,96,ink);star(c,400,218,91,gold,12);star(c,400,218,74,red,12);dot(400,218,46,gold);dot(400,218,37,ink);word("★",400,218,49,gold);word("▼",400,36,46);c.restore();
    colors.forEach((v,i)=>{rect(68+i*170,441,154,63,i===choice?cream:ink);rect(74+i*170,447,142,51,v);word(["♥ 9","♦ 15","♣ 26","★ 52"][i],145+i*170,474,28,ink)});
 }else if(id==="crane"){
    rect(49,68,702,414,"#127079");rect(61,80,678,390,"#192541");
    rect(64,84,109,52,ink);word("CHUTE",118,110,21,gold);
    const move=clamp((p-.35)*1.65),cx=x+(118-x)*move,cy=y+(110-y)*move;
    if(!s.physical)toys.forEach((o,i)=>{
       const held=out?.target===i&&p>.28;
       if(held&&!out.slip&&p>.95)return;
       const a=held?(out.slip?Math.min(.33,move):move):0;
       const u=o.x+(118-o.x)*a,v=o.y+(110-o.y)*a;
       const color=o.value===4?"#52bfff":o.value===8?red:gold;
       for(const d of [-1,1])dot(u+d*23,v-23,13,color);
       dot(u+4,v+7,36,"#00000077");dot(u,v,34,color);dot(u,v+8,19,cream);dot(u-12,v-10,4,ink);dot(u+12,v-10,4,ink);word(o.value,u,v+12,22,ink);
    });
    rect(cx-4,48,8,428,"#ffffff38");rect(60,cy-4,680,8,"#ffffff38");
    if(!s.physical)for(let i=0;i<3;i++){
       c.beginPath();c.arc(cx,cy,p>.24&&p<.93?33:51,i*tau/3,i*tau/3+1.55);c.lineWidth=8;c.strokeStyle=cream;c.stroke();c.lineWidth=1;
    }
    word(out?.slip&&p>.6?"SLIPPED!":s.running?Math.ceil(Math.max(0,15000-t)/1000)+" seconds":"✥  MOVE THE CLAW",400,30,27,mint);
 }else if(id==="oracle"){
    for(let i=0;i<8;i++)for(let side of [0,1])rect(side?796-i*22:i*22,0,25,506,i%2?"#8d1248":"#b82750");
    ring(400,200,175,32);dot(400,180,136,ink);dot(400,177,95,"#d78f68");
    for(let a of [-1,1]){
       dot(400+a*39,175,11,ink);dot(401+a*39,172,4,cream);
       dot(400+a*102,213,19,gold);dot(400+a*126,332+38*Math.sin(10*p+a),30,"#d78f68");
    }
    for(const a of [-1,1]){
       for(let k=0;k<5;k++)dot(400+a*(97+7*Math.sin(k)),146+26*k,24,"#30142d");
       dot(400+a*94,226,17,gold);dot(400+a*94,226,11,ink);
       dot(400+a*54,203,10,"#e18267");
    }
    rect(291,73,218,75,"#a54ba3",37);word("◆",400,106,53,gold);word("⌣",400,219,45,ink);
    c.shadowBlur=35;c.shadowColor=mint;const ball=c.createRadialGradient(375,325,4,400,363,95);ball.addColorStop(0,"white");ball.addColorStop(.45,mint);ball.addColorStop(.87,"#357994");ball.addColorStop(1,cream);dot(400,363,94,ball);c.shadowBlur=0;dot(372,335,23,cream);
    if(out&&p>.45){const v=482-108*clamp((p-.45)*3);rect(130,v,540,110,cream);word(fortunes[out.card],400,v+35,24,ink,510);word(out.tickets+" TICKETS",400,v+77,27,"#922349")}

 }else if(id==="horses"){
    for(let i=0;i<5;i++){
       const v=55+i*69;
       rect(40,v-31,720,65,i%2?"#1b6564":"#218070");
       rect(665,v-31,6,65,cream);word(i+1,65,v,27,gold);
       const progress=out?Math.min(1,p*(i===out.winner?1:.78+i*.028)+.10*Math.sin(p*16+i*7)*Math.sin(p*Math.PI)):0;
       if(!s.physical){
          c.save();c.translate(110+progress*530,v+3*Math.sin(p*150+i));
          c.fillStyle=cream;c.fill(new Path2D("M-36 0 Q-31 -12 -19 -9 L5 -9 L18 -26 L18 -31 L23 -26 L37 -16 L33 -11 L23 -14 L15 4 L29 18 L26 21 L7 7 L-11 6 L-25 21 L-29 19 L-21 4 L-24 -3 Z"));
          dot(-2,-13,8,colors[i%4]);dot(4,-23,5,gold);c.restore();
       }
       word([11,18,22,45,90][i],712,v,23);
    }
    for(let i=0;i<3;i++){
       const u=176+224*i;
       rect(u-92,384,184,112,i===station?gold:"#824e45");
       word("STATION "+(i+1),u,404,19,ink);rect(u-51,420,102,66,ink);
       const horse=s.bets?s.bets[i]:i===station?choice:null;
       word(horse==null?"+":horse+1,u,455,52);rect(u-51,451,102,3,"#55516a");
    }
 }else if(id==="chase"){
    c.translate(400,0);c.scale(1.4374,1);c.translate(-400,0);
    const slot=out?.slot??lamp(Math.floor(t),serial);
    for(let i=0;i<32;i++){
       const a=i*tau/32,u=400+216*Math.sin(a),v=258-216*Math.cos(a),d=fromStar(i,serial);
       dot(u,v,21,i===slot?cream:d===0?gold:d<=2?red:"#574471");dot(u,v,16,i===slot?mint:ink);
       word(d===0?"★":d===1?8:d===2?3:"·",u,v,22,i===slot?ink:cream);
    }
    ring(400,258,174,52);dot(400,258,158,ink);lettering(c,"JACKPOT",400,200,39,260);lettering(c,pot,400,282,100,240,gold);
 }else if(id==="reels"){
    rect(52,45,627,411,gold);rect(60,54,611,393,ink);
    for(let i=0;i<3;i++){
       const u=166+201*i;
       rect(u-92,64,184,369,cream);
       const f=out?clamp(p/(.56+i*.21)):0;
       for(let j=-1;j<=1;j++){
          const sym=fruit[((out?.reels[i]??i)+j+4+Math.floor((1-f)**2*40))%4];
          symbol(c,fruit.indexOf(sym),u,248+j*116);
       }
    }
    const shine=c.createLinearGradient(0,64,0,432);
    for(const [v,col] of [[0,"#301008cb"],[.24,"#86472238"],[.41,"#ffffeb4d"],[.57,"#ffffff00"],[1,"#351507cf"]])shine.addColorStop(v,col);
    rect(61,64,607,369,shine);
    for(let v of [190,306])rect(48,v,638,6,red);
    rect(721,89,17,330,gold);if(!s.physical)dot(729,102+290*Math.sin(Math.PI*clamp(p*3)),43,red);
 }else if(id==="blocks"){
    const rows=stack(times),prev=rows.at(-1),width=prev?prev.right-prev.left:3;
    for(let i=0;i<10;i++){
       const v=459-i*47,r=rows[i],left=r?.left??blockX(t,i),right=r?.right??left+width;
       for(let j=0;j<9;j++){
          const u=175+j*51,on=i<=rows.length&&j>=left&&j<right;
          rect(u,v,46,42,ink,4);
          rect(u+2,v+2,42,37,on?(i===rows.length?gold:mint):"#353152",4);
          rect(u+5,v+4,36,4,on?cream:"#575272",1);
          for(let a=0;a<4;a++)for(let b=0;b<3;b++)dot(u+8+a*10,v+12+b*10,3,on?"#ffffff88":"#17142d");
       }
       if(i===5||i===9)word(i===5?"6 ◆":"24 ◆",700,v+22,30,gold);
    }
 }else{
    for(let i=0;i<20;i++){
       const u=128+i%5*136,v=69+Math.floor(i/5)*123;
       if(choice===i)dot(u,v,61,mint);
       dot(u,v,57,gold);dot(u,v,51,ink);
       if(out&&choice===i){word("✹",u,v,74+25*p,red);word(out.tickets,u,v,32)}
       else{dot(u,v,46,colors[i%4]);star(c,u,v,33,cream);star(c,u,v,24,gold);
          c.setLineDash([4,5]);c.beginPath();c.arc(u,v,41,0,tau);c.strokeStyle=cream;c.lineWidth=1;c.stroke();c.setLineDash([])}
    }
 }
 c.restore();
}
