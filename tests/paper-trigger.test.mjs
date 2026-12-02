import test from "node:test";
import assert from "node:assert/strict";
import { PaperTrigger, paperStroke } from "../paper-trigger.mjs";

test("automatic interpolates all due BBs across a sweep with no rendered frame",()=>{
    const shots=[];
    const trigger=new PaperTrigger((x,y)=>shots.push([x,y]));
    trigger.press(2,400,0,1);
    trigger.move(880,1,0);
    trigger.release();
    trigger.move(1200,1,0);
    assert.deepEqual(shots,[[0,1],[.25,.75],[.5,.5],[.75,.25],[1,0]]);
});
test("burst finishes after release and cancellation stops queued shots",()=>{
    let count=0;
    const trigger=new PaperTrigger(()=>count++);
    trigger.press(1,0,0,0); trigger.release(); trigger.move(260,1,1);
    assert.equal(count,3);
    trigger.press(2,300,0,0);trigger.cancel();trigger.move(900,1,1);
    assert.equal(count,4);
});

test("fast sweeps do not change cadence and a crossing is consumed only once",()=>{
    const shots=[];
    const trigger=new PaperTrigger((x,y)=>shots.push([x,y]),paperStroke);
    trigger.press(2,0,-.2,.5);
    trigger.move(24,1.2,.5);
    assert.equal(shots.length,1);
    trigger.move(120,1.2,.5);
    assert.ok(Math.abs(shots[1][0]-.5)<1e-8);
    trigger.move(240,1.2,.5);
    assert.deepEqual(shots[2],[1.2,.5]);
    trigger.move(248,-.2,.5);trigger.release();trigger.move(500,.5,.5);
    assert.equal(shots.length,3);
});
test("rapid reversals and stationary aim spend exactly the same magazine",()=>{
    for(const fast of [false,true]){
        let spent=0;
        const trigger=new PaperTrigger(()=>spent++,paperStroke);
        trigger.press(2,100,.05,.5);
        for(let t=103;t<1100;t+=3) trigger.move(t,fast && t%2 ? .9 : .05,.5);
        trigger.release();assert.equal(spent,9);
    }
});
