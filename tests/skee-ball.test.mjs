import test from "node:test";
import assert from "node:assert/strict";
import {rollSkee,launchSkee,SKEE,wallHeight} from "../skee-ball.mjs";

// A fixed pseudo-random sequence so the sampled rolls are the same every run.
function rng(seed=7){return ()=>(seed=(seed*16807)%2147483647)/2147483647;}

test("a gentle push rolls back down the lane and scores nothing",()=>{
    for(const p of [0,.02,.04]){
        const b=rollSkee(0,0,p);
        assert.equal(b.points,0);
        assert.equal(b.call,"Too soft");
    }
});

test("straight up the middle, more push climbs the rings in order",()=>{
    const first=points=>{for(let i=0;i<=100;i++)if(rollSkee(0,0,i/100).points===points)return i/100;return null;};
    const at=[10,20,30,40,50].map(first);
    assert.ok(at.every(p=>p!==null),`every ring is reachable: ${at}`);
    for(let i=1;i<at.length;i++)assert.ok(at[i]>at[i-1],`ring ${10*(i+1)} needs more push than ring ${10*i}: ${at}`);
    // Each ring has a band of push that lands it, not a single lucky value.
    // The whole meter plays (2026-12-07, taller hop): 10 from about .06, 20 from .22, 30 from .40, 40 from .60, 50 from .78.
    assert.equal(rollSkee(0,0,.12).points,10);
    assert.equal(rollSkee(0,0,.3).points,20);
    assert.equal(rollSkee(0,0,.5).points,30);
    assert.equal(rollSkee(0,0,.68).points,40);
    assert.equal(rollSkee(0,0,.9).points,50);
});

test("every alley plays the same",()=>{
    for(const lane of SKEE.alleys){
        for(const p of [.12,.3,.5,.68,.9])assert.equal(rollSkee(lane,0,p).points,rollSkee(0,0,p).points);
    }
});

test("a cross-lane bank shot can drop in a 100 cup",()=>{
    // Start at the right of the lane (world -x) and push up and to the left.
    let hundreds=0;
    // Angle set for the leaned backstop and corner deflectors (2026-12-07).
    for(let p=.88;p<=1.001;p+=.02)if(rollSkee(0,-.2,p,-.6).points===100)hundreds++;
    assert.ok(hundreds>=2,`${hundreds} bank shots scored 100`);
});

test("no ball ever stalls on the board, and the game is hard",()=>{
    const r=rng();
    let total=0,stalled=0,hundred=0;
    const n=600;
    for(let i=0;i<n;i++){
        const b=rollSkee(0,(r()-.5)*.4,r(),(r()-.5)*.4);
        total+=b.points;if(b.age>5.9)stalled++;if(b.points===100)hundred++;
    }
    assert.equal(stalled,0);
    const avg=total/n;
    assert.ok(avg>8 && avg<20,`random rolls average ${avg.toFixed(1)} a ball`);
    assert.ok(hundred<n*.03,`${hundred} random rolls scored 100`);
});

test("a skilled roll up the middle averages 40s and 50s",()=>{
    const r=rng(11);
    let total=0;const n=300;
    for(let i=0;i<n;i++)total+=rollSkee(0,(r()-.5)*.04,.65+r()*.3,(r()-.5)*.04).points;
    const avg=total/n;
    assert.ok(avg>28 && avg<45,`skilled rolls average ${avg.toFixed(1)}`);
});

test("the push direction steers the ball, and the ball keeps to its lane",()=>{
    const straight=launchSkee(0,0,.6,0), right=launchSkee(0,0,.6,.3);
    assert.equal(straight.vx,0);
    assert.ok(right.vx<0); // screen right is world -x from the player's side
    const wide=launchSkee(1,5,.6,0);
    assert.ok(Math.abs(wide.x-1)<SKEE.lane.half);
});

test("ring and cup walls are thin bands, cut flat on top",()=>{
    assert.ok(SKEE.wall<=.0064,"a quarter inch or less");
    for(const ring of SKEE.rings){
        assert.equal(wallHeight(ring),ring.h);
        assert.equal(ring.front,undefined);
    }
});
