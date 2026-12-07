import test from "node:test";
import assert from "node:assert/strict";
import {SkiStroke} from "../ski-stroke.mjs";

function push(duration,interval){
    const stroke=new SkiStroke();
    stroke.begin(.75,0);
    for(let t=interval;t<duration;t+=interval)stroke.move(.75-.12*t/duration,t);
    stroke.move(.63,duration);
    return stroke.power(duration);
}
test("the same travel produces more power at higher speed, independent of sample rate",()=>{
    assert.ok(push(100,10)>2.9*push(300,10));
    assert.ok(Math.abs(push(160,4)-push(160,35))<1e-8);
    assert.equal(push(30,5),1);
});
test("a hard push that stops at the screen edge keeps its power for a moment",()=>{
    const stroke=new SkiStroke();
    stroke.begin(.6,0);
    for(let t=10;t<=100;t+=10)stroke.move(.6-.006*t,t); // 6 screen heights/s, then pinned at the top
    for(let t=110;t<=250;t+=10)stroke.move(0,t);
    assert.equal(stroke.power(250),1);
});
test("the roll follows the push direction",()=>{
    const stroke=new SkiStroke();
    stroke.begin(.7,0,.8);
    for(let t=10;t<=120;t+=10)stroke.move(.7-.001*t,t,.8+.0005*t);
    const {power,slope}=stroke.release(120);
    assert.ok(power>0 && Math.abs(slope-.5)<1e-9);
});
test("holding still, pushing backward, or pausing before release contributes no power",()=>{
    const stroke=new SkiStroke();
    stroke.begin(.5,0);
    stroke.move(.5,2000);
    assert.equal(stroke.power(2000),0);
    stroke.move(.6,2050);
    assert.equal(stroke.power(2050),0);
    stroke.move(.4,2100);
    assert.ok(stroke.power(2110)>0);
    assert.equal(stroke.power(2400),0);
});
test("pulling down after the press sets the arc; the flick up does not undo it",()=>{
    const stroke=new SkiStroke();
    stroke.begin(.5,0);
    assert.equal(stroke.dip,0);
    stroke.move(.57,80);
    assert.ok(Math.abs(stroke.dip-.5)<1e-9);
    stroke.move(.3,160);
    assert.ok(Math.abs(stroke.dip-.5)<1e-9);
    assert.ok(stroke.power(160)>0);
    stroke.begin(.5,1000);stroke.move(.9,1100);
    assert.equal(stroke.dip,1);
});
