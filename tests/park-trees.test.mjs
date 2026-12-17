import test from "node:test";
import assert from "node:assert/strict";
import {broadleaf,spruceGrove} from "../park-trees.mjs";
import {buildTrack} from "../coaster-motion.mjs";
import {onTrail} from "../park-map.mjs";

test("the trees remain outside all walking lanes and the swept coaster tracks",()=>{
    const trees=spruceGrove().map(t=>[t.x,t.z,t.radius])
        .concat(broadleaf.map(([x,z])=>[x,z,2.7]));
    for(const [x,z,r] of trees)assert.ok(!onTrail(x,z,2+r),"Canopy over trail at "+[x,z]);
    for(const wooden of [false,true]){
        const track=buildTrack(wooden);
        for(let distance=0;distance<track.length;distance+=.4){
            const [x,,z]=track.frame(distance).p;
            for(const [u,v,r] of trees){
                if((x-u)**2+(z-v)**2<(r+3)**2)assert.fail("Tree in track envelope at "+[u,v]);
            }
        }
    }
});

test("distant trees make a complete, stable skyline even above the park",()=>{
    const trees=spruceGrove();
    assert.deepEqual(trees,spruceGrove());
    const sectors=new Set(trees.map(t=>Math.floor(12*Math.atan2(t.z-26,t.x)/Math.PI)));
    assert.equal(sectors.size,24);
});
