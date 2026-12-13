import test from "node:test";
import assert from "node:assert/strict";
import {validateRound} from "../stats.mjs";
import {awardFor} from "../prizes.mjs";

test("Dunk Unk pays only the final prize after exactly three throws",()=>{
    for(const [hits,tickets] of [0,2,4,10].entries()){
        const body={score:100*hits,stats:{hits,thrown:3},tickets:99};
        const r=validateRound("dunk",body);
        assert.equal(r.tickets,tickets);
        if(hits)assert.equal(awardFor("dunk",r).name,["","Stitches the Baseball","Terry the Towel","Bubbles the Clown"][hits]);
    }
    for(const [score,hits,thrown] of [[300,2,3],[200,2,2],[150,1.5,3],[400,4,4]])
        assert.equal(validateRound("dunk",{score,stats:{hits,thrown}}),null);
});
