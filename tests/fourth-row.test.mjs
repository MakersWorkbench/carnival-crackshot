import test from "node:test";
import assert from "node:assert/strict";
import {validateRound} from "../stats.mjs";

test("Soccer scores goal points times goals over 90 seconds of kicks",()=>{
    const finish=(base,hits,thrown=hits+4)=>validateRound("soccerpunch",{score:base*hits,stats:{hits,thrown,base},tickets:99});
    // Tiers at 25, 100 and 300 points.
    for(const [base,hits,tickets] of [[0,0,0],[8,3,0],[6,5,2],[12,7,2],[10,10,4],[30,10,10],[60,20,10]])assert.equal(finish(base,hits).tickets,tickets);
    assert.equal(validateRound("soccerpunch",{score:21,stats:{hits:3,thrown:5,base:6}}),null);   // score must be base × goals
    assert.equal(finish(4,5),null);     // under 1 point a goal
    assert.equal(finish(16,5),null);    // over 3 points a goal
    assert.equal(finish(6,4,3),null);   // more goals than kicks
    assert.equal(finish(180,61),null);  // past the kick limit
});

test("timed axes count all bullseyes once the third sticks",()=>{
    const finish=(score,hits,bulls)=>validateRound("axemarks",{score,stats:{hits,thrown:12,bulls}});
    assert.equal(finish(10,2,2).tickets,2);
    assert.equal(finish(19,3,3).tickets,10);
    assert.equal(finish(15,3,3),null);
    assert.equal(finish(45,9,4).tickets,10);
    assert.equal(finish(25,2,3),null);
});
