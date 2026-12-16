import test from "node:test";
import assert from "node:assert/strict";
import {validateRound,applyRound} from "../stats.mjs";

test("Lucky Ducks adds every caught duck in the minute and keeps a single prize",()=>{
    const stats={ducks:18,best:300};
    const round=validateRound("luckyducks",{score:1850,stats});
    assert.equal(round.tickets,10);
    assert.deepEqual(applyRound(null,"luckyducks",round).record.st,{ducks_haybale:1});
    assert.equal(validateRound("luckyducks",{score:0,stats:{ducks:0,best:0}}).score,0);
    // 18 different ducks add up to at least best + 1 + 2 + ... + 17.
    assert.equal(validateRound("luckyducks",{score:420,stats}),null);
    assert.equal(validateRound("luckyducks",{score:9000,stats}),null);
    assert.equal(validateRound("luckyducks",{score:400,stats:{ducks:3,best:301}}),null);
});
test("On Point checks the finale and saves the five scores with the total",()=>{
    const stats={still:23,swing:15,cross:12,retreat:17,pop:9};
    const round=validateRound("onpoint",{score:76,stats});
    assert.equal(round.tickets,10);
    assert.deepEqual(applyRound(null,"onpoint",round).record.lastStages,stats);
    assert.equal(validateRound("onpoint",{score:77,stats}),null);
    assert.equal(validateRound("onpoint",{score:69,stats:{...stats,pop:2}}),null);
});
