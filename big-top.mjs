import {CLAW_MACHINES} from "./prizes.mjs";
// Ticket values are gross returns. The same rules drive the cabinet signs and settlement.
export const bins=[8,0,3,6,0,20,0,6,3,0,8];
export const wheel=[0,1,0,2,1,0,3,0,1,2,0,1,0,2,0,1,3,0,1,2,0,1,0,0];
export const colors=["#ee4661","#229dce","#13ae83","#ffbd28"];
export const fruit=["🤡","🦆","🍎","TMWB"];
// Madame Opaline's 100 cards. Each card carries its own win (fortuneWins, same order): two cards in 100 are the 40-ticket
// jackpot. New cards go on the end, so a card's number never changes.
export const fortunes=["A brass bell will call you home.","Look for a friend in the front row.","A small detour brings a great story.","The moon has saved you a seat.","Trust the rhythm of the lights.","A red ribbon marks tomorrow’s luck.","Your next good idea arrives on wheels.","The brightest star is in your pocket.","A stranger’s laugh will lift your week.","What you lost will turn up in a coat pocket.","Ride the tallest ride before you leave.","Your patience is about to pay in full.","A letter with good news is on its way.","Say yes to the next small adventure.","The calliope plays your song tonight.","Someone near you is proud of you.","Share your popcorn and luck will follow.","A door you thought was closed is open.","The ferris wheel sees farther than you think.","Fortune favours the steady hand.","A happy accident is waiting for you.","Your lucky number is closer than it looks.","Keep the ticket stub; it means more later.","A bold move this week will be remembered.","Tonight the stars are leaning your way.","Laughter will open the gate you need.","You will win a prize you did not expect.","The crystal shows a full pocket of tickets!","A quiet morning brings a loud success.","Follow the music to find your friends.","An old song will bring back a good memory.","You are luckier than you were yesterday.","A golden coin hides in plain sight.","The next game you play will remember you.","Your kindness comes back to you doubled.","Cotton candy days are just ahead.","A spin of the wheel will change your mood.","The clouds part; the road ahead is clear.","Madame Opaline smiles on you tonight.","Mind the mirrors; not every path is real.","The carousel horse knows your name.","A kind word today becomes a big favour.","Your shadow is taller than your doubts.","Luck rains on you like confetti!","Take the long way past the lights.","A pocket full of tickets jingles nearby.","Someone is saving you the last caramel apple.","Like the tightrope walker, look ahead.","Your aim is truer than you know.","A lantern in the window waits for you.","The strongman tips his hat to you.","Fireworks are in your near future.","An empty hand is ready to catch luck.","Count the bulbs; one of them is yours.","A good deal waits at the prize counter.","Tomorrow’s weather favours the bold.","The lion tamer trusts you with a secret.","A coin toss will go your way.","The organ grinder nods in approval.","Your next ring toss lands true.","Old friends are closer than they seem.","A paper crown suits you perfectly.","Keep walking; the best booth is ahead.","The crystal clears: luck is on your side!","A crunch of peanut shells means good news.","Your smile is the best ticket here.","The clown behind you is not to be trusted.","The midway lights spell out your name.","A forgotten tune returns with a gift.","Patience: the slowest horse still finishes.","The golden ticket has your name on it!","You will soon find what you are looking for.","Beware of geese at the petting zoo.","A small kindness earns a large reward.","The juggler drops one ball, but not you.","A sweet surprise is wrapped in paper.","Your laugh echoes through the big top.","Spin again; the wheel is warming up.","A friend will share a winning secret.","The night is young and so is your luck.","Mind your step near the funhouse.","A prize from the top shelf is yours.","Your hunch about tomorrow is right.","The crystal is cloudy; ask again soon.","A twist of fate brings a twist of taffy.","Someone is telling a good story about you.","The band will play an encore for you.","A tall hat hides a short secret.","Your luck turns with the carousel.","Good things come to those who play twice.","A quick step today saves a long wait.","The barker calls you a winner.","A lucky penny lies heads up nearby.","The fog lifts by the next full moon.","Your ticket roll grows thicker this week.","The acrobat lands; so will your plan.","The tent flaps whisper of change.","Even Madame Opaline is impressed.","An unexpected visitor brings a gift.","The sawdust remembers every winner."];
export const fortuneWins=[0,1,1,2,0,1,0,6,0,1,1,2,0,1,0,0,1,2,2,4,0,1,0,0,2,1,1,40,0,1,0,2,0,1,2,1,1,0,1,0,0,1,2,10,0,2,1,0,1,0,1,4,0,1,2,0,0,1,1,6,0,1,0,10,0,1,2,2,1,0,40,1,0,4,0,1,0,1,2,1,0,6,0,1,1,0,2,0,0,1,2,2,1,0,1,1,0,1,0,0];
// The old painted crane panel's toys (big-top-art.js, big-top-motion.js); the claw machines themselves use clawSlots.
export const toys=Array.from({length:15},(_,i)=>({x:120+i%5*130+Math.sin(i*7)*31,y:168+Math.floor(i/5)*118+Math.cos(i*3)*20,value:[4,8,15,4,8][i%5]}));
// The visible, playable top layer of each claw machine, in field units.
export const clawSlots=Array.from({length:24},(_,i)=>({x:75+(i%6)*125+Math.sin(i*5.3)*10,y:70+Math.floor(i/6)*120+Math.cos(i*2.1)*10,k:(i*3)%5}));
// a field unit in metres across (x) and front to back (y), and how far from a plush's middle the claw can still close on it
export const CLAW_FIELD=[.0015,.00122],CLAW_REACH=.075;
// Four Star Spin: each drum has its own price and its own rim. Drum 1 costs 3 and tops out at 12, drum 2 costs 5
// (top 20), drum 3 costs 10 (top 40), drum 4 costs 20 (top 60). Every rim returns about 83% of its price.
export const drumCost=[3,5,10,20];
export const drumStops=[
 [0,1,3,0,2,5,2,0,2,12,0,3],
 [0,2,5,0,2,10,3,0,3,20,0,5],
 [0,4,10,0,4,20,6,0,6,40,0,10],
 [0,12,25,0,10,40,15,0,18,60,0,20]];
// Knock-Out: 20 seals on every board. 6 blanks, 10 x 2, 3 x 6, 1 x 24: 14 of 20 punches pay and 4 beat the stake (returns about 103%).
export const punchBoard=[...Array(6).fill(0),...Array(10).fill(2),...Array(3).fill(6),24];
export const topGames={
 pegdrop:["Big Top Drop",5,"8 · 0 · 3 · 6 · 0 · 20 · 0 · 6 · 3 · 0 · 8","Slide across the top and release to drop"],
 striker:["High Striker",5,"0–79 0  •  80+ Iron Arm 2  •  90+ Mighty 3  •  98+ Ringer 15","Hold, then let go in the gold • 3 tries to ring the bell"],
 wheel:["Big Wheel",5,"Red 11/24 → 9   Blue 7/24 → 15   Jade 4/24 → 26   Gold 2/24 → 52","Pick a color below • drag down to spin"],
 crane:["Claw Crane",4,"Win the plush you grab · each machine has its own five · a miss or a slip wins nothing","Steer, let the claw settle, then DROP within 15s"],
 oracle:["Fortune Teller",2,"100 fortune cards · win 0–40 tickets · 62 of 100 cards pay · 2 jackpot cards pay 40","Touch the crystal to read your fortune"],
 horses:["Horse Derby",5,"#1 40% → 11   #2 25% → 18   #3 20% → 22   #4 10% → 45   #5 5% → 90","Choose your horse before the bell"],
 chase:["Cyclone",4,"Center 20–60 · ±1 lamp 8 · ±2 lamps 3 · Other 0","Stop on the star • pot grows by 1 per miss"],
 reels:["Lucky Reels",4,"Any pair 3 · Three stuffies 14 / 20 / 30 · Three TMWB jackpot 60 · Other 0","Pull the lever • center line pays once"],
 blocks:["Stacker",4,"Row 6 bank 6 · Risk it for 24 at row 10 · Miss 0","Lock over the last row • keep the overlap"],
 drums:["Four Star Spin",3,"Drum 1: 3 tix, top 12 • Drum 2: 5 tix, top 20 • Drum 3: 10 tix, top 40 • Drum 4: 20 tix, top 60","Pick a drum • drag it down • center arrow pays"],
 punch:["Knock-Out",3,"6 blanks · 10 × 2 · 3 × 6 · 1 × 24 • fresh board each play","Punch one paper seal"]
};
// price: what the machine's labels show when the stake is only the cheapest option (Four Star Spin's drums)
const prices={drums:"3–20"};
export const MACHINES=Object.fromEntries(Object.entries(topGames).map(([id,[title,stake,sign,hint]])=>[id,{title,stake,sign,hint,price:prices[id]??String(stake)}]));
export const phase=(t,n)=>n-Math.abs((t%(2*n))-n);
// The striker's power bar fills and drains once every STRIKE_MS; the gold Champion band (98+) is about 20 ms of it.
export const STRIKE_MS=800;
export const power=t=>Math.round(phase(t/(STRIKE_MS/200),100));
// Cyclone: each round (its wallet serial) moves the star and slightly changes the chase, so a memorised stop time
// misses. The speed swells and eases by up to 16% on two slow waves, the base pace varies 6%, and the light
// starts 12-19 lamps from the star. Without a serial it is the plain chase (star at slot 0, 67 ms a lamp).
const mixed=(n,k)=>{let h=Math.imul((n|0)+Math.imul(k,0x9e3779b9)|0,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);return((h^h>>>16)>>>0)/4294967296};
export const chaseStar=serial=>serial?Math.floor(mixed(serial,1)*32):0;
export function lamp(t,serial){
 if(!serial)return(Math.floor(t/67)+8)%32;
 const r=(1+.12*(mixed(serial,2)-.5))/67,w1=2*Math.PI/(1500+700*mixed(serial,3)),w2=2*Math.PI/(620+260*mixed(serial,4)),p1=6.283*mixed(serial,5),p2=6.283*mixed(serial,6);
 const x=t*r+.1*r/w1*(Math.sin(w1*t+p1)-Math.sin(p1))+.06*r/w2*(Math.sin(w2*t+p2)-Math.sin(p2));
 return(Math.floor(x)+chaseStar(serial)+12+Math.floor(mixed(serial,7)*8))%32;
}
// lamps between slot s and the star (0 = on the star)
export const fromStar=(s,serial)=>{const d=(s-chaseStar(serial)+32)%32;return Math.min(d,32-d)};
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
    // drum 1's price is the stake; a dearer drum charges the difference when it is pulled
    const slot=roll(drumStops[k].length);
    return result(drumStops[k][slot],{slot,lane:k,extraStake:drumCost[k]-drumCost[0]});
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
    const card=roll(fortunes.length);
    return result(fortuneWins[card],{card});
 }
 case "punch":{
    if(!valid(k,20))break;
    const n=(k+roll(20))%20;
    return result(punchBoard[n]);
 }
 case "reels":{
    const reels=[roll(4),roll(4),roll(4)];
    return result([[14,20,30,60][reels[0]],3,0][new Set(reels).size-1],{reels});
 }
 case "crane":{
    // input.machine is which of the four claw machines (its theme of plush); the reply names the plush won, never tickets
    if(!valid(x,800)||!valid(y,520)||!valid(input.machine,CLAW_MACHINES.length))break;
    const gap=o=>Math.hypot((x-o.x)*CLAW_FIELD[0],(y-o.y)*CLAW_FIELD[1]);
    let target=-1;clawSlots.forEach((o,i)=>{if(gap(o)<CLAW_REACH&&(target<0||gap(o)<gap(clawSlots[target])))target=i});
    if(target<0)return result(0,{target,prize:null});
    const plush=CLAW_MACHINES[input.machine].prizes[clawSlots[target].k],slip=random()<.15+.4*gap(clawSlots[target])/CLAW_REACH;
    return result(0,{target,slip,prize:slip?null:plush.id,prizeName:plush.name});
 }
 case "chase":case "blocks":case "striker":{
    if(!Array.isArray(t)||!t.length||t.length>10||!t.every(v=>valid(v,60001)))break;
    if(id==="chase"&&t.length===1){
       const s=lamp(t[0],input.serial),d=fromStar(s,input.serial);
       return result([pot,8,3][d]||0,{slot:s,star:chaseStar(input.serial),jackpot:d===0});
    }
    if(id==="striker"&&t.length<=3){
       // up to three swings; a ringer ends the round, so only the last swing may ring and fewer than three must
       const p=t.map(power),rung=p[p.length-1]>=98;
       if(p.slice(0,-1).some(v=>v>=98)||(t.length<3&&!rung))break;
       const best=Math.max(...p);
       return result(best>=98?15:best>=90?3:best>=80?2:0,{best});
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
