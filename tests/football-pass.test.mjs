import test from "node:test";
import assert from "node:assert/strict";
import {STADIUM as S,LANES,launch,swing,advance} from "../football-pass.mjs";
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
