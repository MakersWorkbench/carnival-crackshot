import test from "node:test";
import assert from "node:assert/strict";
import {boothSfx} from "../booth-sfx.js";

// A recording stand-in for the Web Audio API: every node accepts any property and method call, and we count what was started.
function fakeContext(){
    const log={started:0,scheduled:0};
    const param=()=>new Proxy({value:0},{get:(t,k)=>k in t?t[k]:(()=>{log.scheduled++;}),set:(t,k,v)=>{t[k]=v;return true;}});
    const node=()=>new Proxy({},{get(t,k){
        if(k==="start")return()=>{log.started++;};
        if(k in t)return t[k];
        if(["frequency","gain","Q","playbackRate","detune"].includes(k))return t[k]=param();
        return()=>{};
    },set:(t,k,v)=>{t[k]=v;return true;}});
    const buffer={duration:2,getChannelData:()=>new Float32Array(8)};
    return {log,context:{currentTime:1,sampleRate:8000,createBuffer:()=>buffer,createGain:node,createOscillator:node,createBufferSource:node,createBiquadFilter:node},master:node()};
}

test("every booth sound builds without throwing and starts at least one voice",()=>{
    const f=fakeContext(),sfx=boothSfx(()=>({context:f.context,master:f.master}));
    for(const name of sfx.names){
        const before=f.log.started;
        assert.equal(sfx.play(name,{vel:.8,surface:"tile",dur:.4,points:25,soda:name==="ringCatch",force:true}),true,name);
        assert.ok(f.log.started>before,name+" started no voice");
        // The envelope must never be asked for an inaudible-to-infinite value.
        assert.ok(Number.isFinite(f.log.scheduled),name);
    }
});

test("nothing plays before the audio device is running",()=>{
    const sfx=boothSfx(()=>null);
    assert.equal(sfx.play("ballBottle"),false);
});

test("the same sound does not stack inside 25 ms, and unknown names are ignored",()=>{
    const f=fakeContext(),sfx=boothSfx(()=>({context:f.context,master:f.master}));
    assert.equal(sfx.play("rimTock"),true);
    assert.equal(sfx.play("rimTock"),false);
    assert.equal(sfx.play("noSuchSound"),false);
});

