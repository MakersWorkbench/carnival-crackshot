import test from "node:test";
import assert from "node:assert/strict";
import {shootHoop,greenWindow,launch,stepBall,STEP,SPORTS,HOOPS} from "../sports-round.mjs";
import {validateRound} from "../stats.mjs";

const makes=(lane,aimX,arc)=>Array.from({length:100},(_,i)=>shootHoop(lane,aimX,arc,i/100).made).filter(Boolean).length;

test("each hoop has a green window that grows with the arc, and a release in it scores",()=>{
    for(const lane of SPORTS.hoops.stations){
        const flat=greenWindow(lane,lane,0), mid=greenWindow(lane,lane,.5), high=greenWindow(lane,lane,1);
        assert.ok(mid && high,"aiming at the rim gives a window");
        assert.ok(!flat || flat[1]-flat[0]<mid[1]-mid[0],"a flat shot is the hardest");
        assert.ok(high[1]-high[0]>mid[1]-mid[0],"a high arc is the most forgiving");
        assert.ok(mid[1]-mid[0]>=.03 && mid[1]-mid[0]<=.15,`window ${mid}`);
        const centre=(mid[0]+mid[1])/2, shot=shootHoop(lane,lane,.5,centre);
        assert.ok(shot.made && !shot.board,"the middle of the window goes in clean: "+shot.call);
        assert.equal(shotOf(lane,.5,0).made,false);
        assert.match(shotOf(lane,.5,0).call,/short/i);
        assert.equal(makes(lane,lane+.3,.5),0,"a shot well wide never scores");
    }
});
const shotOf=(lane,arc,power)=>shootHoop(lane,lane,arc,power);

test("every ball comes back down the return net to the counter",()=>{
    for(const power of [0,.37,.6,1]){
        const b=launch(HOOPS.hoops[0],HOOPS.hoops[0],.5,power);
        let done=false;
        for(let i=0;i<10/STEP && !done;i++)done=stepBall(b);
        assert.ok(done && b.phase==="done",`power ${power} came back`);
        assert.ok(b.z<=HOOPS.ramp.z0+1e-6 && b.decided);
    }
});

test("server validates the ball allowance, scoring and tickets",()=>{
    assert.equal(validateRound("ski",{score:360,stats:{hits:9,thrown:9}}).tickets,10);
    assert.equal(validateRound("ski",{score:270,stats:{hits:8,thrown:9}}).tickets,4);
    assert.equal(validateRound("ski",{score:400,stats:{hits:3,thrown:9}}),null);
    assert.equal(validateRound("ski",{score:200,stats:{hits:5,thrown:5}}),null);
    // Hoopin' is a one-minute shootout: 8 baskets wins 10 tickets, 5 wins 4, 3 wins 2.
    assert.equal(validateRound("hoops",{score:800,stats:{hits:8,thrown:15}}).tickets,10);
    assert.equal(validateRound("hoops",{score:500,stats:{hits:5,thrown:12}}).tickets,4);
    assert.equal(validateRound("hoops",{score:400,stats:{hits:4,thrown:9}}).tickets,2);
    assert.equal(validateRound("hoops",{score:200,stats:{hits:2,thrown:9}}).tickets,0);
    assert.equal(validateRound("hoops",{score:600,stats:{hits:6,thrown:5}}),null);
    assert.equal(validateRound("hoops",{score:700,stats:{hits:6,thrown:9}}),null);
});
