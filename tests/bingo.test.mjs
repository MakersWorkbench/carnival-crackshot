import test from "node:test";
import assert from "node:assert/strict";
import {deal,call,launch,step,settings,range,pocketCount,recordCall} from "../bingo.mjs";
import {validateRound} from "../stats.mjs";
test("Each station can reach every moving pocket, including the deep ring",()=>{
    const {holes}=deal(9387,3);
    for(const seat of [-1,0,1]){
        const seen=new Set();
        for(let j=0;j<960;j++){
            const b=launch(seat,Math.sin(j)*.6,(j%17)/16);
            for(let i=0;i<800;i++){
                const n=step(b,holes,j*Math.PI/120+i*settings.spin/180,1/180);
                if(n!==undefined){seen.add(n);break}
            }
        }
        for(const h of holes)assert.ok(seen.has(h.n),"Missing "+h.n+" from "+seat);
    }
});
test("Replay scoring across solo and local games includes ties, rejects bogus results",()=>{
    const tiers=new Set();
    for(let seed=1;seed<500;seed++){
        const players=1+seed%3,g=deal(seed,players),stats={seed,players,wheel:pocketCount,turns:0};
        for(const c of g.cards){assert.equal(c[12],0);assert.equal(new Set(c).size,25)}
        for(const n of range(pocketCount).map(i=>pocketCount-i)){
            recordCall(stats,n);
            call(g,n);if(g.done)break;
        }
        stats.turns=g.turns;
        const score=Math.max(...g.points);
        tiers.add(validateRound("bingo",{score,stats}).tickets);
        assert.equal(validateRound("bingo",{score:score===1000?0:1000,stats}),null);
    }
    assert.deepEqual(tiers,new Set([0,2,4,10]));
});
test("Every card has a unique subset of the wheel and only matches are marked",()=>{
    const g=deal(30,3);
    assert.deepEqual(g.holes.map(h=>h.n).sort((a,b)=>a-b),range(36).map(i=>i+1));
    assert.equal(new Set(g.cards.map(c=>[...c].sort().join())).size,6);
    const n=g.cards[0].find(n=>!g.cards[1].includes(n));
    call(g,n);
    assert.equal(g.cards[0].filter(x=>g.called.has(x)).length,2);
    assert.equal(g.cards[1].filter(x=>g.called.has(x)).length,1);
});
test("Precession shifts both the contact height and downhill acceleration",()=>{
    const slide=a=>{
        const b={d:0,t:0,x:1,z:0,y:1.1,vx:0,vz:0,vy:0,rollX:0,rollZ:0};
        step(b,[],a,1/180);
        return b;
    };
    const high=slide(0),low=slide(Math.PI/3.2);
    assert.ok(high.y>low.y&&high.vx<0&&low.vx>0);
});
test("Previous 24-hole saved rounds still validate",()=>{
    assert.equal(validateRound("bingo",{score:1000,stats:{seed:1342412827,players:3,turns:7,log0:707515541}}).tickets,10);
});
test("Claimed pockets become solid at any wheel angle and reopen on a new deal",()=>{
    const g=deal(33,2),p=g.holes[3];
    function landing(holes,a){
        const c=Math.cos(a),s=Math.sin(a);
        const b={landed:true,d:0,t:0,x:p.x*c+p.z*s,z:p.z*c-p.x*s,y:1.193,vx:0,vz:0,vy:0,rollX:0,rollZ:0};
        return step(b,holes,a,1/180);
    }
    assert.equal(landing(g.holes,0),p.n);
    call(g,p.n);
    for(const angle of [0,1.4,Math.PI])assert.equal(landing(g.holes,angle),undefined);
    assert.equal(landing(deal(33,2).holes,1.4),p.n);
});
test("A slow roll still reaches an open pocket after the outside ring closes",()=>{
    const {holes}=deal(472,1);
    for(const h of holes)h.closed=h.ring===2.46;
    const b=launch(1,.7,0);
    let n;
    for(let i=0;i<5400&&!n;i++)n=step(b,holes,i*settings.spin/180,1/180);
    assert.ok(holes.some(h=>!h.closed&&h.n===n));
});
test("A ball carried by the wheel keeps moving relative to the pockets after four seconds",()=>{
    for(const r of [0,.84,1.55,settings.radius-settings.ball]){
        const {holes}=deal(19,1);
        const b={d:0,t:4,x:r,z:0,y:1.1+settings.ball,vx:0,vz:-settings.spin*r,vy:0,rollX:0,rollZ:0};
        let n;
        for(let i=1;i<=3600&&n===undefined;i++)n=step(b,holes,i*settings.spin/180,1/180);
        assert.ok(holes.some(h=>h.n===n),"No pocket at radius "+r);
    }
});
test("Wheel direction and both friction coefficients affect a resting ball",()=>{
    function drift(changes){
        const b={d:0,t:0,x:0,z:1,y:1.1+settings.ball,vx:0,vz:0,vy:0,rollX:0,rollZ:0};
        const k={...settings,wobble:0,...changes};
        for(let i=0;i<60;i++)step(b,[],i*k.spin/180,1/180,k);
        return b.x;
    }
    assert.ok(drift({})>0);
    assert.ok(drift({spin:-settings.spin})<0);
    assert.equal(drift({friction:0}),0);
    assert.equal(drift({ballFriction:0}),0);
});
test("Legacy logs with repeated calls still end at 60 turns",()=>{
    const g=deal(2,1,24);
    for(let i=0;i<60;i++)call(g,7);
    call(g,1);assert.equal(g.turns,60);assert.deepEqual(g.points,[0]);assert.ok(g.done);
});
