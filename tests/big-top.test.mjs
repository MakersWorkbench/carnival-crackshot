import test from "node:test";
import assert from "node:assert/strict";
import {MACHINES,resolveGame,wheel,bins,lamp,chaseStar,clawSlots} from "../big-top.mjs";
import {CLAW_MACHINES,CLAW_BY_ID} from "../prizes.mjs";
import {artSvg} from "../prize-art.mjs";
import {playArcade,sumLedger} from "../wallet.mjs";

const cases={pegdrop:{choice:5},striker:{times:[900,220,340]},wheel:{choice:0},crane:{x:120,y:188,machine:0},oracle:{},horses:{choice:0},chase:{times:[1608]},reels:{},blocks:{times:Array(10).fill(100)},punch:{choice:19}};
for(const [id,input] of Object.entries(cases))test("Big Top settlement · "+id,()=>{
 const stake=MACHINES[id].stake;
 assert.ok(playArcade({balance:stake-1},id,{start:true}).error);
 const start=playArcade({balance:stake},id,{start:true});
 const state={balance:0,...sumLedger(start.entries)};
 const request={...input,serial:start.outcome.serial,tickets:100000};
 assert.equal(state.sum,-stake);
 assert.ok(playArcade(state,id,{...request,serial:0}).error);
 const end=playArcade(state,id,request,()=>0);
 assert.equal(end.entries.length,1);
 assert.equal(end.entries[0].amount,end.outcome.tickets);
 assert.ok(end.outcome.tickets<=90);
 assert.ok(playArcade(sumLedger(end.entries,state),id,request).error);
});
test("three derby seats charge together and share a finish",()=>{
 const start=playArcade({balance:15},"horses",{start:true});
 const state={...sumLedger(start.entries),balance:10};
 const input={serial:1,bets:[0,1,0]};
 assert.ok(playArcade({...state,balance:9},"horses",input,()=>0).error);
 const end=playArcade(state,"horses",input,()=>0);
 const ledger=sumLedger(end.entries,state);
 assert.equal(ledger.staked,15);
 assert.equal(ledger.won,22);
 assert.ok(playArcade(ledger,"horses",input).error);
});
test("displayed odds and playfield agree",()=>{
 assert.deepEqual([0,1,2,3].map(i=>wheel.filter(v=>v===i).length),[11,7,4,2]);
 for(let choice=0;choice<11;choice++){
    const {path,tickets}=resolveGame("pegdrop",{choice},Math.random);
    assert.equal(path[0],choice*2);
    assert.ok(path.every((v,i)=>!i||Math.abs(v-path[i-1])===1));
    assert.equal(tickets,bins[path.at(-1)/2]);
 }
 assert.equal(resolveGame("blocks",{times:[100,100]},Math.random).tickets,0);
 assert.equal(resolveGame("blocks",{times:[100]},Math.random),null);
 // High Striker: a ringer (98+) pays 15 and ends the round, so it can only be the last swing; otherwise three
 // swings, the best paying 90+ 3, 80+ 2.
 assert.equal(resolveGame("striker",{times:[100,200,400]},Math.random).tickets,15);
 assert.equal(resolveGame("striker",{times:[400]},Math.random).tickets,15);
 assert.equal(resolveGame("striker",{times:[100,400,200]},Math.random),null);
 assert.equal(resolveGame("striker",{times:[100,200]},Math.random),null);
 assert.equal(resolveGame("striker",{times:[100,360,200]},Math.random).tickets,3);
 assert.equal(resolveGame("striker",{times:[340,100,200]},Math.random).tickets,2);
 assert.equal(resolveGame("striker",{times:[300,100,200]},Math.random).tickets,0);
 assert.equal(resolveGame("chase",{times:[1608]},Math.random,47).tickets,47);
 // Each round moves the star and changes the chase: the same stop time lands differently from round to round.
 const stars=new Set(),landing=new Set();
 for(let serial=1;serial<=40;serial++){
    const star=chaseStar(serial);stars.add(star);landing.add(lamp(1608,serial));
    const t=Array.from({length:4000},(_,i)=>i).find(v=>lamp(v,serial)===star);
    assert.ok(t>0&&t<4000);
    assert.equal(resolveGame("chase",{serial,times:[t]},Math.random,47).tickets,47);
    for(let v=0;v<6000;v+=7){const g=(lamp(v+7,serial)-lamp(v,serial)+32)%32;assert.ok(g<=1,"never skips a lamp")}
 }
 assert.ok(stars.size>15&&landing.size>15);
});
test("the claw wins the plush under it, from that machine's own five",()=>{
 const start=playArcade({balance:4},"crane",{start:true});
 const state={balance:0,...sumLedger(start.entries)};
 const o=clawSlots[0],play=(input,r=.99)=>playArcade(state,"crane",{...input,serial:start.outcome.serial},()=>r);
 for(const m of CLAW_MACHINES){
  const end=play({x:Math.round(o.x),y:Math.round(o.y),machine:m.machine});
  assert.equal(end.outcome.tickets,0);
  assert.equal(end.outcome.target,0);
  assert.equal(end.item,m.prizes[o.k].id);
  assert.equal(CLAW_BY_ID[end.item].machine,m.machine);
 }
 // a weak grip slips: nothing is won
 const slip=play({x:Math.round(o.x),y:Math.round(o.y),machine:1},0);
 assert.equal(slip.outcome.slip,true);
 assert.equal(slip.item,undefined);
 // far from every plush: a miss
 assert.equal(play({x:799,y:519,machine:0}).outcome.target,-1);
 // the machine must be named and real
 assert.ok(play({x:Math.round(o.x),y:Math.round(o.y)}).error);
 assert.ok(play({x:Math.round(o.x),y:Math.round(o.y),machine:CLAW_MACHINES.length}).error);
 // twenty different plush, each with its own picture
 const ids=CLAW_MACHINES.flatMap(m=>m.prizes.map(p=>p.id));
 assert.equal(new Set(ids).size,20);
 for(const id of ids)assert.ok(artSvg(id),id);
});
