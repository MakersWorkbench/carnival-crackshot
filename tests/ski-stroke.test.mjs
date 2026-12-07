import test from "node:test";
import assert from "node:assert/strict";
import {SkiStroke,speedPower,SLOW_SPEED as SKI_SLOW,FAST_SPEED as SKI_FAST} from "../ski-stroke.mjs";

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
    assert.ok(push(30,5)>.9);
    assert.equal(push(20,5),1);
});
test("each doubling of push speed adds the same step, so the middle of the meter is reachable",()=>{
    const slow=push(400,10),firm=push(200,10),fast=push(100,10);
    assert.ok(Math.abs((fast-firm)-(firm-slow))<1e-8);
    assert.ok(Math.abs(fast-firm-Math.log(2)/Math.log(SKI_FAST/SKI_SLOW))<1e-8);
    // An eighth of the screen in a fifth of a second sits in the lower middle; half that time, upper middle.
    assert.ok(firm>.2 && firm<.4,`firm push ${firm}`);
    assert.ok(fast>.45 && fast<.65,`fast push ${fast}`);
});
test("the Push speed setting shifts the curve like a faster or slower mouse",()=>{
    assert.ok(Math.abs(speedPower(1,2)-speedPower(2))<1e-12);
    assert.ok(Math.abs(speedPower(2,.5)-speedPower(1))<1e-12);
    const stroke=new SkiStroke();
    stroke.gain=2;
    stroke.begin(.75,0);
    stroke.move(.63,200);
    assert.ok(Math.abs(stroke.power(200)-push(100,10))<1e-8);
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
