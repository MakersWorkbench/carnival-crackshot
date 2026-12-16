import test from "node:test";
import assert from "node:assert/strict";
import {patterns,slide} from "../drop-zone.mjs";
import {insideSign} from "../road-art.js";
import {validateRound,ticketsFor} from "../stats.mjs";

test("Every scoring hole fits, is distinct and rewards a direct landing",()=>{
    for(const holes of patterns){
        assert.equal(holes.length,36);
        for(const h of holes){
            assert.ok(Math.abs(h.x)+h.r<1.4&&Math.abs(h.z)+h.r<2.4);
            assert.ok(h.value%5===0&&h.value>=5&&h.value<=50);
            assert.ok(holes.every(b=>b===h||Math.hypot(b.x-h.x,b.z-h.z)>b.r+h.r));
            assert.equal(slide({sx:h.x,sz:h.z,vx:0,vz:-5},holes,.016),h.value);
        }
    }
});
test("A glancing rim hit spins a bag, a straight slide scores and a stalled bag slips downhill",()=>{
    const holes=[{x:0,z:0,r:.15,value:30}];
    const f={sx:.148,sz:.07,vx:0,vz:-3,spin:0,turn:0};
    assert.equal(slide(f,holes,.02),null);
    assert.ok(f.vx>0&&f.spin!==0&&f.turn!==0);
    assert.equal(slide({...f,sx:0,sz:.45,vx:0,vz:-4},holes,.3),30);
    assert.equal(slide({...f,sx:1,sz:0,vx:0,vz:0},holes,6),0);
});
test("Sign corners are outside the hit area and all centers score",()=>{
    for(let i=0;i<8;i++){
        assert.ok(insideSign(i,0,0));
        assert.ok(!insideSign(i,.24,.24));
    }
});
test("Numbered plates survive score validation and both ticket levels agree",()=>{
    const diner=(score,hits,cups=0)=>validateRound("dinedash",{score,stats:{hits,cups,thrown:10}});
    assert.ok(diner(200,4));assert.ok(diner(50,0,1));assert.ok(diner(0,0));assert.equal(diner(121,2),null);assert.equal(diner(2,3),null);
    assert.equal(ticketsFor("dinedash",300),10);
    assert.deepEqual([99,100,199,200,299].map(s=>ticketsFor("dinedash",s)),[0,2,2,4,4]);
    assert.deepEqual([20,25,45,50,95,100].map(s=>ticketsFor("bombsaway",s)),[0,2,2,4,4,10]);
});
