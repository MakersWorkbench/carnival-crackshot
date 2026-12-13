import test from "node:test";
import assert from "node:assert/strict";
import {Vec3} from "playcanvas";
import {mountMilk, milkX, milkScore, roundSeconds, rerackAfter} from "../spilled-milk.js";

function rig(){
    const poses=[];
    function group(parent,name){
        const position=new Vec3();
        if(name.startsWith("Milk churn")) poses.push(position);
        return {setLocalPosition(x,y,z){position.set(x,y,z);},setLocalRotation(){},setLocalEulerAngles(){},setLocalScale(){}};
    }
    const game=mountMilk({},group,group,()=>({}));
    const origin=new Vec3(milkX,1.92,4.6);
    const off=()=>poses.filter(p=>p.y<1.3).length;
    function toss(target,power=.77,settle=500){
        game.charge();
        for(let i=0;i<Math.round(power*66);i++) game.tick(1/60);
        game.release(origin,target);
        for(let i=0;i<settle;i++) game.tick(1/60);
    }
    return {game,poses,off,toss};
}
const perfect=()=>new Vec3(milkX,2.35,-2.6);   // the known one-pitch sweep (power .75, found by scanning aim x power)
const wide=()=>new Vec3(28,2,-2.6);           // misses the stand

test("Spilled Milk scoring: bottles, stacks and one-pitch sweeps",()=>{
    assert.equal(milkScore({}),0);
    assert.equal(milkScore({cleared:2}),200);
    assert.equal(milkScore({cleared:3,stacks:1}),450);
    assert.equal(milkScore({cleared:3,stacks:1,perfect:1}),700);
    assert.equal(milkScore({cleared:7,stacks:2,perfect:1}),700+300+250);
});

test("Spilled Milk is a one-minute round with unlimited baseballs",()=>{
    const {game,toss}=rig();
    game.start();
    assert.equal(game.state,"playing");
    assert.equal(game.seconds,roundSeconds);
    assert.equal(roundSeconds,60);
    assert.match(game.hud,/1:00/);
    for(let i=0;i<6;i++){toss(wide(),.77,60);assert.equal(game.state,"playing");}
    assert.ok(game.seconds<roundSeconds&&game.seconds>0);
});

test("Spilled Milk ends at the buzzer, after the last baseball settles",()=>{
    const {game}=rig();
    game.start();
    for(let i=0;i<60*61;i++) game.tick(1/60);
    assert.equal(game.state,"results");
    assert.equal(game.summary.seconds,60);
    assert.equal(game.summary.score,0);
    assert.equal(game.summary.thrown,0);
    game.start();
    assert.equal(game.state,"playing");
    assert.equal(game.seconds,60);
});

test("Spilled Milk: a perfect throw sweeps the stand, scores bonuses and racks a new stack",()=>{
    const {game,off,toss}=rig();
    game.start();
    toss(perfect(),.75,1);
    for(let i=0;i<600&&game.stacks===0;i++) game.tick(1/60);
    assert.equal(game.stacks,1);
    assert.equal(off(),3);                       // all three are off the stand at the moment of the clear
    assert.equal(game.cleared,3);
    assert.equal(game.stacks,1);
    assert.equal(game.score,milkScore({cleared:3,stacks:1,perfect:1}));
    assert.equal(game.state,"playing");
    for(let i=0;i<120;i++) game.tick(1/60);      // the new stack appears about a second later
    assert.equal(off(),0);
    // The fresh stack can be knocked down again.
    toss(perfect(),.75);
    assert.equal(game.stacks,2);
    assert.equal(game.score,milkScore({cleared:6,stacks:2,perfect:2}));
});

test("Spilled Milk: every bottle counts, even when the stack takes several baseballs",()=>{
    const {game,poses,off,toss}=rig();
    game.start();
    for(let i=0;i<4&&game.stacks===0;i++){
        const up=poses.filter(p=>p.y>1.3).sort((a,b)=>a.y-b.y)[0];
        toss(new Vec3(milkX+up.x,up.y+.13,-2.6+up.z));
    }
    assert.ok(game.cleared>=1);
    assert.equal(game.cleared,off()+ (game.stacks*3));
});

test("Spilled Milk re-racks a stack nobody can finish",()=>{
    const {game,poses,toss}=rig();
    game.start();
    for(let i=0;i<rerackAfter;i++) toss(wide(),.77,70);
    for(let i=0;i<150;i++) game.tick(1/60);
    assert.ok(poses.every(p=>p.y>1.3),"bottles are back on the stand");
    assert.equal(game.state,"playing");
});

test("Spilled Milk bottles are heavy: ordinary throws rarely clear the stand",()=>{
    const {game,off,toss}=rig();
    let sweeps=0,throws=0;
    for(const h of [1.85,1.95,2.05,2.15,2.35,2.55]) for(const dx of [-.2,-.1,0,.1,.2]) for(const power of [.5,.6]){
        game.start();toss(new Vec3(milkX+dx,h,-2.6),power);throws++;
        if(off()===3||game.stacks>0) sweeps++;
    }
    assert.ok(sweeps<=throws*.03,"too many one-throw sweeps from ordinary throws: "+sweeps+"/"+throws);
});

test("Spilled Milk: an untouched stack stays perfectly still",()=>{
    const {game,poses}=rig();
    game.start();
    const before=poses.map(p=>p.clone());
    for(let i=0;i<60*20;i++) game.tick(1/60);
    poses.forEach((p,i)=>assert.ok(p.distance(before[i])<.005,"bottle "+i+" drifted "+p.distance(before[i])));
});

test("Spilled Milk drag-to-throw: pull distance sets power directly and the timed fill stops",()=>{
    const {game}=rig();
    game.start();
    game.charge();
    game.setPull(.4);
    for(let i=0;i<120;i++) game.tick(1/60);
    assert.equal(game.power,.4);
    game.setPull(3);
    assert.equal(game.power,1);
    game.release(new Vec3(milkX,1.92,4.6),perfect());
    assert.equal(game.charging,false);
});
