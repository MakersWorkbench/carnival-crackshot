import test from "node:test";
import assert from "node:assert/strict";
import {MACHINES} from "../big-top.mjs";
import {guestRig,modelScale,poseStride} from "../guest-pose.mjs";
import {arcadeSpot,playArcadePose} from "../guest-arcade.mjs";

const ids=[...Object.keys(MACHINES),"pusher"];
const noop=()=>{};

test("opposite faces of a cabinet mirror the standing position and preserve hand contact",()=>{
    for(const id of ids){
        const a=arcadeSpot(id,20,45,1),b=arcadeSpot(id,20,45,-1);
        assert.equal(a.x+b.x,40);
        assert.equal(a.z+b.z,90);
        assert.equal(a.yaw-b.yaw,Math.PI);
        for(let i=0;i<60;i++){
            const forward=playArcadePose(a,i/9,1,noop),back=playArcadePose(b,i/9,1,noop);
            for(const hand of ["left","right"])if(forward[hand]){
                assert.ok(forward[hand].every((v,k)=>Math.abs(v-back[hand][k])<1e-6),id);
            }
        }
    }
});

test("cabinet controls are within reach for short and tall guests on every rig",()=>{
    const palette=new Float32Array(poseStride);
    for(let i=0;i<3;i++){
        const rig=guestRig(i);
        for(const size of [.923,1.048])for(const id of ids){
            const s=arcadeSpot(id,0,0,1);
            let maxError=0,touches=0;
            for(let frame=0;frame<189;frame++){
                const time=frame/12;
                const action=playArcadePose(s,time,size*modelScale(i),(item,...vectors)=>{
                    assert.ok(vectors.flat().every(Number.isFinite),item);
                });
                rig.pose({action,time,weight:1},palette);
                for(const [j,key] of [[0,"left"],[1,"right"]]){
                    if(!action[key])continue;
                    const v=rig.arms[j].hand;
                    const gap=[v.x,v.y,v.z].map((x,k)=>size*(x-action[key][k]*modelScale(i)));
                    maxError=Math.max(maxError,Math.hypot(...gap));
                    touches++;
                }
            }
            assert.ok(touches>0,id);
            assert.ok(maxError<.035,id+" rig "+i+" size "+size+" missed by "+maxError+" m");
        }
    }
});

test("the striker head meets the red pad and stays aligned with both hands",()=>{
    for(const scale of [.87,1,1.08]){
        const s=arcadeSpot("striker",15.2,10.75,1);
        let hit=false;
        const action=playArcadePose(s,4.7*.48,scale,(kind,pos,rot,size)=>{
            if(kind!=="mallet")return;
            const a=rot[0]*Math.PI/180;
            const deck=(pos[1]-.9*size[2]*Math.sin(a)-.17*size[1]*Math.cos(a))*scale;
            const z=s.z-(pos[2]+.9*size[2]*Math.cos(a))*scale;
            assert.ok(Math.abs(deck-.46)<1e-5);
            assert.ok(Math.abs(z-11.3)<1e-5);
            hit=true;
        });
        assert.ok(hit);
        assert.ok(Math.abs(scale*Math.hypot(...action.left.slice(0,3).map((v,i)=>v-action.right[i]))-.102)<1e-5);
    }
});
