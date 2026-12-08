import test from "node:test";
import assert from "node:assert/strict";
import {STADIUM as S,LANES,YAW,AMPLITUDE,launch,swing,advance} from "../football-pass.mjs";
import {validateRound,applyRound} from "../stats.mjs";

test("each QB slot can lead its own rear tire, clip the tread or miss wide",()=>{
    for(const [i,x] of LANES.entries()){
        for(const [offset,expected] of [[0,"pass"],[.239,"rim"],[1.3,"wide"]]){
            const arrival=(S.counterZ-.43-S.targetZ)/24;
            const target=swing(arrival,i);
            const ball=launch({x,y:1.72,z:S.counterZ},{x:target.x+offset,y:target.y,z:S.targetZ},i,1);
            assert.ok(ball.vz<0);
            for(let t=1/240;t<1;t+=1/240)advance(ball,1/240,t,i);
            assert.equal(ball.outcome,expected);
        }
    }
});
test("thresholds and colored helmet awards survive recording multiple rounds",()=>{
    let record;
    for(const [score,tickets] of [[16,0],[17,4],[19,4],[20,10],[29,10],[30,10],[31,10]]){
        const round=validateRound("football",{score,stats:{hits:score,thrown:35,lane:score%3}});
        assert.equal(round.tickets,tickets);
        record=applyRound(record,"football",round).record;
    }
    assert.deepEqual(record.plush,{"Tire plush":2,"Football plush":4,"Cardinal helmet plush":1,"Gold helmet plush":1});
    assert.equal(validateRound("football",{score:30,stats:{hits:30,thrown:29,lane:1}}),null);
});
test("the tire swings wider, twists both ways on its rope and never turns past the gotcha limit",()=>{
    for(const i of [0,1,2]){
        let lo=0,hi=0,widest=0;
        for(let t=0;t<40;t+=1/60){const s=swing(t,i);lo=Math.min(lo,s.yaw);hi=Math.max(hi,s.yaw);widest=Math.max(widest,Math.abs(s.angle));}
        assert.ok(hi>YAW*.7&&lo<-YAW*.7,"twists back and forth");
        assert.ok(hi<=YAW+1e-9&&lo>=-YAW-1e-9,"never turns past YAW");
        assert.ok(widest>AMPLITUDE*.98&&S.length*Math.sin(widest)>.8,"swings out past 0.8 m");
    }
});
test("a twisted tire closes up a throw that a square-on tire lets through",()=>{
    const fly=(t0,i,off)=>{
        const arrival=t0+(S.counterZ-.43-S.targetZ)/24,tg=swing(arrival,i);
        const b=launch({x:LANES[i],y:1.72,z:S.counterZ},{x:tg.x+off,y:tg.y,z:S.targetZ},i,1);
        for(let t=t0+1/240;t<t0+1;t+=1/240)advance(b,1/240,t,i);
        return {outcome:b.outcome,yaw:Math.abs(tg.yaw)};
    };
    let squarePass=0,twistedRim=0;
    for(let k=0;k<400;k++){
        const r=fly(k*.137,k%3,.085);
        if(r.yaw<.05&&r.outcome==="pass")squarePass++;
        if(r.yaw>.25&&r.outcome==="rim")twistedRim++;
    }
    assert.ok(squarePass>0&&twistedRim>0);
});
