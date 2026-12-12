import test from "node:test";
import assert from "node:assert/strict";
import {faceScore,flock,drift} from "../field-motion.mjs";

test("both faces score, the edge does not, and turning narrows the scoring region",()=>{
    assert.equal(faceScore(.06,0,0),5);
    assert.equal(faceScore(.08,0,0),4);
    assert.equal(faceScore(0,0,Math.PI/2),0);
    assert.equal(faceScore(0,.08,Math.PI),4);
    assert.equal(faceScore(.46,0,Math.PI/3),0);
    assert.equal(faceScore(0,.46,Math.PI/3),2);
});
test("a crowded pond stays inside the water, and catches leave circulation",()=>{
    const items=flock();
    assert.ok(items.length>=120);
    items[0].out=true;
    const lifted={...items[0]};
    for(let j=0;j<600;j++)drift(items,1/30,j/30);
    assert.deepEqual(items[0],lifted);
    for(const a of items.slice(1)){
        assert.ok(Math.abs(a.x)+a.r<=2.891&&a.z-a.r>=-6.251&&a.z+a.r<=2.381);
    }
});
test("two approaching ducks deflect and separate",()=>{
    const pair=flock().slice(0,2);
    Object.assign(pair[0],{x:0,vx:1});
    Object.assign(pair[1],{x:.25,vx:-1});
    drift(pair,.016,3);
    assert.ok(pair[0].vx<0&&pair[1].vx>0);
    assert.ok(pair[1].x-pair[0].x>.25);
});
