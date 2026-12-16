import test from "node:test";
import assert from "node:assert/strict";
import {plateHit,platePoints,DINER_TIERS} from "../dine-dash.mjs";

test("Dead centre always breaks, off centre sometimes, the side only spins",()=>{
    for(const r of [0,.5,.999])assert.equal(plateHit(.1,r),"centre");
    assert.equal(plateHit(.45,.9),"centre");assert.equal(plateHit(.6,.1),"break");assert.equal(plateHit(.8,.9),"spin");
    for(const r of [0,.5,.999])assert.equal(plateHit(.9,r),"spin");
    assert.equal(plateHit(1.2,0),"miss");
});
test("A broken plate scores its number, double dead centre; spins score nothing",()=>{
    assert.deepEqual(DINER_TIERS.map(t=>t.num),[1,2,3,5]);
    assert.equal(platePoints("centre",5),10);assert.equal(platePoints("break",3),3);assert.equal(platePoints("spin",5),0);
    assert.ok(DINER_TIERS.reduce((n,t)=>n+t.n,0)>=50);
});
