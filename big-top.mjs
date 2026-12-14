// Ticket values are gross returns. The same rules drive the cabinet signs and settlement.
export const bins=[8,0,3,6,0,18,0,6,3,0,8];
export const wheel=[0,1,0,2,1,0,3,0,1,2,0,1,0,2,0,1,3,0,1,2,0,1,0,0];
export const colors=["#ee4661","#229dce","#13ae83","#ffbd28"];
export const fruit=["🤡","🦆","🍎","TMWB"];
export const fortunes=["A brass bell will call you home.","Look for a friend in the front row.","A small detour brings a great story.","The moon has saved you a seat.","Trust the rhythm of the lights.","A red ribbon marks tomorrow’s luck.","Your next good idea arrives on wheels.","The brightest star is in your pocket."];
export const toys=Array.from({length:15},(_,i)=>({x:120+i%5*130+Math.sin(i*7)*31,y:168+Math.floor(i/5)*118+Math.cos(i*3)*20,value:[4,8,15,4,8][i%5]}));
export const drumStops=[0,2,5,0,1,10,2,0,3,25,0,4];
export const topGames={
 pegdrop:["Big Top Drop",5,"8 · 0 · 3 · 6 · 0 · 18 · 0 · 6 · 3 · 0 · 8","Slide across the top and release to drop"],
 striker:["High Striker",5,"0–49 Weakling 0  •  50+ 2  •  80+ 6  •  97+ Champion 15","Swing at the peak • best of 3 pays"],
 wheel:["Big Wheel",5,"Red 11/24 → 9   Blue 7/24 → 15   Jade 4/24 → 26   Gold 2/24 → 52","Pick a color below • drag down to spin"],
 crane:["Claw Crane",4,"Blue 4 · Pink 8 · Gold 15 · Miss or slip 0","Drag or use arrows • tap DROP within 15s"],
 oracle:["Fortune Teller",2,"Ordinary 80% → 0 · Silver 18% → 6 · Gold 2% → 35","Touch the crystal to read your fortune"],
 horses:["Horse Derby",5,"#1 40% → 11   #2 25% → 18   #3 20% → 22   #4 10% → 45   #5 5% → 90","Choose your horse before the bell"],
 chase:["Cyclone",4,"Center 20–60 · ±1 lamp 8 · ±2 lamps 3 · Other 0","Stop on the star • pot grows by 1 per miss"],
 reels:["Lucky Reels",4,"Any pair 3 · Triples 14 / 20 / 30 / 60 · Other 0","Pull the lever • center line pays once"],
 blocks:["Stacker",4,"Row 6 bank 6 · Risk it for 24 at row 10 · Miss 0","Lock over the last row • keep the overlap"],
 drums:["Four Star Spin",5,"One drum • 0 / 1 / 2 / 3 / 4 / 5 / 10 / 25 tickets","Drag down on one drum • center arrow pays"],
 punch:["Knock-Out",3,"10 blanks · 6 × 2 · 3 × 6 · 1 × 24 • fresh board each play","Punch one paper seal"]
};
export const MACHINES=Object.fromEntries(Object.entries(topGames).map(([id,[title,stake,sign,hint]])=>[id,{title,stake,sign,hint}]));
export const phase=(t,n)=>n-Math.abs((t%(2*n))-n);
export const power=t=>Math.round(phase(t/9,100));
export const lamp=t=>(Math.floor(t/67)+8)%32;
export const blockX=(t,row)=>phase(Math.floor(t/(240-row*16))+(row%2)*6,6);
export function stack(times){
 let left=0,right=9;
 return times.map((t,i)=>{
    const x=blockX(t,i);
    const width=Math.min(3,right-left);
    left=Math.max(x,left);right=Math.min(right,x+width);
    return {left,right};
 });
}
export function resolveGame(id,input,random,pot=20){
 const {choice:k,x,y,times:t}=input;
 const roll=n=>Math.floor(random()*n);
 const valid=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
 const result=(tickets,extra={})=>({tickets,...extra});
 switch(id){
 case "pegdrop":{
    if(!valid(k,11))break;
    const path=[k*2];
    for(let i=0;i<10;i++){
       const x=path.at(-1);
       path.push(x===0?1:x===20?19:x+(roll(2)?1:-1));
    }
    return result(bins[path.at(-1)/2],{path});
 }
 case "drums":{
    if(!valid(k,4))break;
    const slot=roll(drumStops.length);
    return result(drumStops[slot],{slot,lane:k});
 }
 case "wheel":{
    if(!valid(k,4))break;
    const slot=roll(24);
    return result(wheel[slot]===k?[9,15,26,52][k]:0,{slot});
 }
 case "horses":{
    const bets=input.bets??[k];
    if(!Array.isArray(bets)||!bets.length||bets.length>3||!bets.every(b=>b===null||valid(b,5)))break;
    const active=bets.filter(b=>b!==null);
    if(!active.length)break;
    const n=roll(100),winner=[40,65,85,95,100].findIndex(a=>n<a);
    return result(active.filter(b=>b===winner).length*[11,18,22,45,90][winner],{winner,seats:active.length});
 }
 case "oracle":{
    const n=roll(100);
    return result(n<80?0:n<98?6:35,{card:roll(fortunes.length)});
 }
 case "punch":{
    if(!valid(k,20))break;
    const n=(k+roll(20))%20;
    return result(n<10?0:n<16?2:n<19?6:24);
 }
 case "reels":{
    const reels=[roll(4),roll(4),roll(4)];
    return result([[14,20,30,60][reels[0]],3,0][new Set(reels).size-1],{reels});
 }
 case "crane":{
    if(!valid(x,800)||!valid(y,520))break;
    const target=toys.findIndex(o=>Math.hypot(x-o.x,y-o.y)<49);
    if(target<0)return result(0,{target});
    const o=toys[target],slip=random() < .1+o.value*.019+Math.hypot(x-o.x,y-o.y)/100;
    return result(slip?0:o.value,{target,slip});
 }
 case "chase":case "blocks":case "striker":{
    if(!Array.isArray(t)||!t.length||t.length>10||!t.every(v=>valid(v,60001)))break;
    if(id==="chase"&&t.length===1){
       const s=lamp(t[0]),d=Math.min(s,32-s);
       return result([pot,8,3][d]||0,{slot:s,jackpot:d===0});
    }
    if(id==="striker"&&t.length===3){
       const best=Math.max(...t.map(power));
       return result(best>=97?15:best>=80?6:best>=50?2:0,{best});
    }
    if(id==="blocks"){
       const rows=stack(t),lost=rows.findIndex(r=>r.right<=r.left);
       if(lost>=0)return result(0);
       if(t.length===6||t.length===10)return result(t.length===6?6:24);
    }
 }
 }
 return null;
}
