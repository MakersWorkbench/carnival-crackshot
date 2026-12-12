import test from "node:test";
import assert from "node:assert/strict";
import {GAME_IDS} from "../stats.mjs";
import {entrances,stairs} from "../walkup-layout.mjs";

test("Each game has one entrance treatment, and stairs never get rugs",()=>{
    const original=["griddarts","bombsaway","dinedash","backroad"];
    assert.deepEqual([...Object.keys(entrances),...Object.keys(stairs),...original].sort(),[...GAME_IDS].sort());
    assert.deepEqual(Object.keys(stairs).sort(),["bottle","fish"]);
    for(const id in stairs){
        assert.equal(entrances[id],undefined);
        assert.equal(stairs[id].steps,4);
    }
});
test("New carpets do not overlap steps or each other",()=>{
    for(const a of Object.values(entrances)){
        for(const b of Object.values(entrances)){
            if(a!==b&&Math.abs(a.z-b.z)<(a.depth+b.depth)/2)
                assert.ok(Math.abs(a.x-b.x)>(a.width+b.width)/2);
        }
        for(const b of Object.values(stairs)){
            const edge=21.5-b.front;
            if(a.z-a.depth/2<edge&&a.z+a.depth/2>edge-b.landingDepth-(b.steps-1)*b.tread)
                assert.ok(Math.abs(a.x-b.x)>(a.width+b.width)/2);
        }
    }
});
