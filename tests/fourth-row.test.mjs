import test from "node:test";
import assert from "node:assert/strict";
import {validateRound} from "../stats.mjs";

test("Row four prizes require a complete round and reachable totals",()=>{
    for(const [id,n,tiers] of [
        ["axemarks",5,[[5,0],[6,4],[12,10],[17,15],[25,15]]],
        ["soccerpunch",3,[[1,0],[2,4],[5,10],[9,10]]]
    ]){
        const finish=(score,hits,thrown=n)=>validateRound(id,{score,stats:{hits,thrown},tickets:99});
        for(const [score,tickets] of tiers)assert.equal(finish(score,Math.ceil(score/n)).tickets,tickets);
        assert.equal(finish(n+1,1),null);
        assert.equal(finish(0,1),null);
        assert.equal(finish(0,0,n-1),null);
        assert.equal(finish(0,0).tickets,0);
    }
});
