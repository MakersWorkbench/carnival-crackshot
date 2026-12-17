import test from "node:test";
import assert from "node:assert/strict";
import {validateRound} from "../stats.mjs";

test("Soccer prizes require a complete round and reachable totals",()=>{
    for(const [id,n,tiers] of [
        ["soccerpunch",3,[[1,2],[2,4],[5,10],[9,10]]]
    ]){
        const finish=(score,hits,thrown=n)=>validateRound(id,{score,stats:{hits,thrown},tickets:99});
        for(const [score,tickets] of tiers)assert.equal(finish(score,Math.ceil(score/n)).tickets,tickets);
        assert.equal(finish(n+1,1),null);
        assert.equal(finish(0,1),null);
        assert.equal(finish(0,0,n-1),null);
        assert.equal(finish(0,0).tickets,0);
    }
});

test("timed axes count all bullseyes once the third sticks",()=>{
    const finish=(score,hits,bulls)=>validateRound("axemarks",{score,stats:{hits,thrown:12,bulls}});
    assert.equal(finish(10,2,2).tickets,2);
    assert.equal(finish(19,3,3).tickets,10);
    assert.equal(finish(15,3,3),null);
    assert.equal(finish(45,9,4).tickets,10);
    assert.equal(finish(25,2,3),null);
});
