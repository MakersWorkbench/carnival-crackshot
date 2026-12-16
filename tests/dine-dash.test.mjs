import test from "node:test";
import assert from "node:assert/strict";
import {plateHit,platePoints,DINER_TIERS,shuffledPlateNumbers} from "../dine-dash.mjs";
import {BallPitch,pitchSpeed} from "../ball-pitch.mjs";

test("All four sizes break inside the gold ring only above half power",()=>{
    for(const {R} of DINER_TIERS){
        for(const power of [0,.49,.5])assert.equal(plateHit(0,R,power,0),"spin");
        for(const power of [.50001,.72,.81,1]){
            assert.equal(plateHit(0,R,power,.999),"centre");
            assert.equal(plateHit(.49*R,R,power,.999),"centre");
            assert.equal(plateHit(.6*R,R,power,.1),"break");
            assert.equal(plateHit(.8*R,R,power,.9),"spin");
        }
    }
});
test("The physical rim and glancing ball contact only spin, even with the best roll",()=>{
    for(const {R} of DINER_TIERS){
        for(const distance of [.86*R,R,R+.03])assert.equal(plateHit(distance,R,1,0),"spin");
        assert.equal(plateHit(R+.06,R,1,0),"miss");
    }
});
test("Shared pitch holds a manual pull, resets on release and never cycles at full power",()=>{
    const pitch=new BallPitch();
    pitch.begin();
    pitch.setPull(.51);
    for(let i=0;i<120;i++)pitch.tick(1/60);
    assert.equal(pitch.release(),.51);
    assert.equal(pitch.charging,false);
    assert.equal(pitch.power,0);
    pitch.setPull(.9);
    assert.equal(pitch.power,0);
    pitch.begin();
    for(let i=0;i<120;i++)pitch.tick(1/60);
    assert.equal(pitch.power,1);
    pitch.setPull(-.5);
    assert.equal(pitch.power,0);
    pitch.setPull(1.2);
    assert.equal(pitch.release(),1);
    assert.ok(pitchSpeed(1)>pitchSpeed(.5));
});
test("A broken plate scores its number, double dead centre; spins score nothing",()=>{
    assert.deepEqual(DINER_TIERS.map(t=>t.num),[1,2,3,5]);
    assert.equal(platePoints("centre",5),15);assert.equal(platePoints("break",3),7);assert.equal(platePoints("spin",5),0);
    assert.ok(DINER_TIERS.reduce((n,t)=>n+t.n,0)>=50);
});
test("Each plate receives a unique number from 1 through 50",()=>{
    const numbers=shuffledPlateNumbers(50,()=>.37);
    assert.deepEqual([...numbers].sort((a,b)=>a-b),Array.from({length:50},(_,i)=>i+1));
});
