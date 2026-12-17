import test from "node:test";
import assert from "node:assert/strict";
import {gates} from "../park-map.mjs";
import {rideAudio,rideNames} from "../ride-audio.js";

function device(){
    const log={created:0,started:0,stops:0,buses:0};
    const param=()=>({
        value:0,setValueAtTime:check,setTargetAtTime:check,exponentialRampToValueAtTime:check,cancelScheduledValues:check
    });
    function check(...args){assert.ok(args.every(Number.isFinite));}
    const node=()=>({
        connect(){},disconnect(){},gain:param(),frequency:param(),Q:param(),
        start(){log.started++;},stop(){log.stops++;}
    });
    const ctx={sampleRate:24000,currentTime:0,state:"running",destination:{},
        createGain:node,createOscillator:node,createBiquadFilter:node,createBufferSource:node,
        createBuffer(){log.created++;return {getChannelData(){return new Float32Array(48000);}};}
    };
    return {log,ctx};
}

test("all ride gates have audio, and every trip releases its running sources",()=>{
    assert.deepEqual([...rideNames].sort(),gates.map(g=>g.name).sort());
    const {ctx,log}=device();
    const mixer=rideAudio({musicOn:true,musicVolume:.8},()=>ctx);
    assert.equal(log.created,0);
    for(const name of rideNames){
        mixer.begin(name);
        const initial=log.started;
        for(let i=0;i<600;i++){
            ctx.currentTime+=.05;
            mixer.tick(.05,i*.05,6,i>500);
            if(i===20)mixer.horn();
        }
        assert.ok(log.started>initial,name);
        assert.equal(log.started-log.stops,2,name);
        mixer.end();
        assert.equal(log.started,log.stops,name);
    }
    assert.equal(log.created,1);
});
test("music preference silences the carousel melody independently of the motor",()=>{
    const {ctx,log}=device(),settings={musicOn:false,musicVolume:1};
    const mixer=rideAudio(settings,()=>ctx);
    mixer.begin("Golden Gallop");
    const initial=log.started;
    mixer.tick(1,1,0);assert.equal(log.started,initial);
    settings.musicOn=true;
    mixer.tick(1,2,0);assert.ok(log.started>initial);
    mixer.end();
});
test("silent fallback when the device is unavailable",()=>{
    const mixer=rideAudio({},()=>null);
    mixer.begin("Tiny Tank Rally");mixer.tick(.1,.1,3);mixer.horn();mixer.end();mixer.destroy();
});
