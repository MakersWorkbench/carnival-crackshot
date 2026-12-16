import test from "node:test";
import assert from "node:assert/strict";
import {behindMural, installPassageCulling} from "../passage-visibility.mjs";

const eye = {x:-.3,y:1.9,z:30};
const box = (x,y,z,h=.5) => ({center:{x,y,z},halfExtents:{x:h,y:h,z:h}});

test("only fully covered bounds disappear behind either mural",()=>{
    for (const x of [-6,6]) {
        assert.ok(behindMural(eye,box(x,2,30)));
        assert.ok(!behindMural(eye,box(x,2,30,4)));
        assert.ok(!behindMural(eye,box(x,14,30)));
        assert.ok(!behindMural(eye,box(x,2,70)));
        assert.ok(!behindMural(eye,box(x,2,-10)));
        assert.ok(!behindMural({...eye,x},box(x,2,30)));
    }
    assert.ok(!behindMural(eye,box(0,2,55)));
    assert.ok(!behindMural({...eye,z:14},box(6,2,27)));
});

test("preserve warmup, non-player cameras, custom culling and normal frustum checks",()=>{
    const player={getPosition:()=>eye}, custom=()=>true;
    const mi={cull:true,aabb:box(6,2,30)}, other={cull:true,isVisibleFunc:custom};
    installPassageCulling({findComponents:()=>[{enabled:true,meshInstances:[mi,other]}]},player);
    const camera={node:player,frustumCulling:true,frustum:{containsAabb:()=>true}};
    assert.equal(mi.isVisibleFunc(camera),false);
    assert.equal(mi.isVisibleFunc({...camera,node:{}}),true);
    assert.equal(mi.isVisibleFunc({...camera,frustumCulling:false}),true);
    assert.equal(other.isVisibleFunc,custom);
    mi.aabb=box(0,2,55);
    assert.equal(mi.isVisibleFunc({...camera,frustum:{containsAabb:()=>false}}),false);
});
