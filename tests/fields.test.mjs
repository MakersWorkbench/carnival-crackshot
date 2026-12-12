import test from "node:test";
import assert from "node:assert/strict";
import {validateRound,applyRound} from "../stats.mjs";

test("Lucky Ducks requires three marked catches and keeps a single prize",()=>{
    const stats={first:2,second:3,third:2};
    const round=validateRound("luckyducks",{score:7,stats});
    assert.equal(round.tickets,10);
    assert.deepEqual(applyRound(null,"luckyducks",round).record.plush,{"Hay Bale":1});
    assert.equal(validateRound("luckyducks",{score:5,stats:{...stats,first:0}}),null);
});
test("On Point checks the finale and saves the five scores with the total",()=>{
    const stats={still:23,swing:15,cross:12,retreat:17,pop:9};
    const round=validateRound("onpoint",{score:76,stats});
    assert.equal(round.tickets,10);
    assert.deepEqual(applyRound(null,"onpoint",round).record.lastStages,stats);
    assert.equal(validateRound("onpoint",{score:77,stats}),null);
    assert.equal(validateRound("onpoint",{score:69,stats:{...stats,pop:2}}),null);
});
