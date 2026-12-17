import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {ambientLevels} from "../midway-ambience.js";
import {speakerGain, MIDWAY_TWO_SPEAKERS, SPEAKER_LEVEL, END_SPEAKER_LEVEL} from "../midway-music.mjs";

test("both Midway 2 speakers cover their ends of the avenue",()=>{
    const [main,end]=MIDWAY_TWO_SPEAKERS;
    assert.equal(speakerGain(main.x,main.z),SPEAKER_LEVEL);
    assert.ok(speakerGain(end.x,end.z)>=END_SPEAKER_LEVEL);
    for(let x=-41;x<=33;x++) for(const z of [43,57]) assert.ok(speakerGain(x,z)>0);
});

test("the passage blends crowds, with distant rides at the first midway and cabinets inside the tent",()=>{
    for(const name of Object.keys(ambientLevels(0,10)))
        assert.ok(existsSync(new URL('../public/ambience/'+name+'.mp3',import.meta.url)));
    const street=ambientLevels(-12,10), walk=ambientLevels(-12,30), stadium=ambientLevels(-12,50);
    assert.ok(street.rides>0 && street.midway>walk.midway && walk.midway>stadium.midway);
    assert.ok(street.stadium<walk.stadium && walk.stadium<stadium.stadium);
    assert.equal(stadium.rides+stadium.arcade,0);
    let prev=stadium;
    for(let x=-12;x<68;x+=.1){
        const levels=ambientLevels(x,50);
        assert.ok(levels.arcade>=prev.arcade && levels.arcade-prev.arcade<.006);
        prev=levels;
    }
    assert.ok(prev.arcade>0 && prev.stadium===0);
});
