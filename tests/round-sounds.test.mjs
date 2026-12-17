import test from "node:test";
import assert from "node:assert/strict";
import {GAME_IDS} from "../stats.mjs";
import {BOOTHS} from "../prizes.mjs";
import {boothSfx} from "../booth-sfx.js";
import {roundSounds} from "../round-sounds.mjs";

const names=new Set(boothSfx(()=>null).names);
function cues(game,score,stats={}){
    const events=[];
    roundSounds((name,options)=>{
        assert.ok(names.has(name),name);
        events.push({name,delay:options?.delay??0});
    },{game,score,stats});
    assert.ok(events.every((e,i)=>!i || e.delay>events[i-1].delay));
    return events.map(e=>e.name).filter(n=>n!=="buzzer");
}
test("all midway booths give one outcome cue and print tickets only on wins",()=>{
    for(const game of GAME_IDS){
        const scale={basket:100,hoops:100,beaver:10,duckpin:10}[game]??1;
        assert.deepEqual(cues(game,0),["lose"],game);
        BOOTHS[game].at.forEach((value,i)=>{
            const stats={hits:value,ships:value,percent:value,progress:Math.min(100,value),won:value===101};
            assert.deepEqual(cues(game,value*scale,stats),[i===2?"winBig":"winSmall","ticketPrint","plush"],game+" tier "+i);
        });
    }
});
test("hidden Sky Pop tickets cannot upgrade a plush tier",()=>{
    assert.deepEqual(cues("darts",100,{found:1}),["bonusPing","ticketPrint"]);
    assert.deepEqual(cues("darts",2800,{found:6}),["winSmall","ticketPrint","plush"]);
});
