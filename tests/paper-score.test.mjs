import assert from "node:assert/strict";
import test from "node:test";
import { paperScore } from "../paper-score.mjs";

test("paper score rewards coverage, time and conserved BBs against each print's allowance",()=>{
    assert.equal(paperScore(1,80,100,100),1000);
    assert.equal(paperScore(1,40,50,50),1000);
    assert.equal(paperScore(0,1,1,100),0);
    assert.equal(paperScore(.5,80,100,100),250);
    assert.ok(paperScore(1,70,100,100)>1000);
    assert.ok(paperScore(1,80,90,100)>1000);
});
