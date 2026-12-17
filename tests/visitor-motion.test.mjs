import test from "node:test";
import assert from "node:assert/strict";
import {guestRig,modelScale,boneCount,poseStride,stepFoot,strideLength} from "../guest-pose.mjs";
import {gameSpot,periods,playGame} from "../guest-games.mjs";
import rigs from "../textures/guest-rigs.json" with {type:"json"};
import {stairs} from "../walkup-layout.mjs";

// Walk-ups in the scene, before the lane offsets from gameSpot. Each game
// should use its own equipment; only related games share a model.
const counters=[
    ["critter",-41.3,5,"rifle"],["darts",-29,5,"dart"],["derby",-17,5,"grip jet"],
    ["mallard",-5,5,"rifle"],["paper",6.9,5,"rifle"],["milk",19,5,"baseball"],
    ["basket",17.65,16.5,"baseball"],["peg",-30.2,16.5,"ring"],["bottle",30.2,16.5,"hoop"],
    ["beaver",-40.7,16.6,"mallet"],["fish",-17.65,16.5,"pong"],["ski",6.5,16.725,"skee"],
    ["hoops",-7.1,16.65,"basketball"],["axemarks",-39.9,57.9,"axe"],
    ["soccerpunch",-29.6,57.9,"soccer"],["duckpin",-19.3,57.9,"ball"],
    ["broadside",-9,57.9,"string cannonball"],["luckyducks",32.2,57.9,"rod string hook duck"],
    ["onpoint",16.75,57.9,"bow string arrow"],["bingo",1.3,57.9,"ball"],
    ["football",30.2,42.07,"football"],["targetdarts",19.55,42.07,"dart"],
    ["griddarts",-30.2,42.07,"dart"],["backroad",-19.9,42.07,"rifle"],
    ["bombsaway",-9.6,42.07,"bag"],["frogbog",8.6,42.07,"mallet frog"],
    ["dinedash",-40.5,42.07,"baseball"],["dunk",31.5,5.45,"baseball"]
];
const propKinds=new Set(counters.flatMap(c=>c[3].split(" ")));

function checkRig(i){
    const rig=guestRig(i),names=rigs[i].names;
    const pairs=[];
    for(const side of ["l","r"])for(const [a,b] of [["upperarm","lowerarm"],["lowerarm","hand"],["thigh","calf"],["calf","foot"]]){
        const j=names.indexOf(a+"_"+side),k=names.indexOf(b+"_"+side);
        pairs.push([j,k,rig.rest[j].distance(rig.rest[k])]);
    }
    const palette=new Float32Array(poseStride*3);
    return (args,label)=>{
        // Write the middle actor of a batch. Verify untouched neighbouring
        // rows and each joint's complete mapping from the bind pose.
        palette.fill(NaN,poseStride,2*poseStride);
        rig.pose(args,palette,poseStride);
        if(palette[poseStride-1]!==0||palette[2*poseStride]!==0)assert.fail(label+" palette overflow");
        for(let j=0;j<boneCount;j++){
            const start=poseStride+j*12,r=rig.rest[j],p=rig.pos[j];
            for(let axis=0;axis<3;axis++){
                const k=start+axis*4,x=palette[k],y=palette[k+1],z=palette[k+2];
                const value=x*r.x+y*r.y+z*r.z+palette[k+3];
                const target=axis===0?p.x:axis===1?p.y:p.z;
                if(!(Math.abs(value-target)<1e-5&&Math.abs(x*x+y*y+z*z-1)<1e-5)){
                    assert.fail(label+" invalid skin transform for "+names[j]);
                }
            }
        }
        // A clamped reach is allowed, but the centre of the grip should
        // stay within one palm width of the requested prop contact.
        for(const [side,key] of ["left","right"].entries()){
            const target=args.action?.[key];
            if(!target)continue;
            const p=rig.arms[side].hand,scale=modelScale(i);
            const error=Math.hypot(p.x/scale-target[0],p.y/scale-target[1],p.z/scale-target[2]);
            if(!(error<.09))assert.fail(label+" "+key+" hand missed by "+error.toFixed(3)+"m");
        }
        for(const [a,b,length] of pairs){
            if(!(Math.abs(rig.pos[a].distance(rig.pos[b])-length)<1e-5))assert.fail(label+" stretched "+names[a]);
        }
    };
}

test("feet pass the cycle seam smoothly and stay fixed on the ground during the planted part of a stride",()=>{
    for(const [i,model] of rigs.entries()){
        const stride=strideLength(i),ankle=model.bind[model.names.indexOf("foot_l")][1];
        const samples=360,rig=guestRig(i),out=new Float32Array(poseStride);
        const footId=model.names.indexOf("foot_l");
        let prior,groundZ,clearance=0;
        const before={},after={};
        const pitchBefore=stepFoot(before,-1/samples,stride,ankle);
        const pitchAfter=stepFoot(after,1-1/samples,stride,ankle);
        assert.ok(Math.hypot(before.y-after.y,before.z-after.z,pitchBefore-pitchAfter)<1e-6,
            "wrapped gait on the way into a chair");
        for(let k=0;k<=samples;k++){
            const phase=k/samples,p={},pitch=stepFoot(p,phase,stride,ankle);
            assert.ok(Number.isFinite(pitch+p.y+p.z));
            rig.pose({phase,time:phase,walk:1},out);
            const foot=rig.pos[footId];
            assert.ok(Math.hypot(foot.y-p.y,foot.z-p.z)<.002,"solved ankle misses footpath");
            const position=phase*stride+foot.z;
            if(prior){
                // Even at its fastest the returning foot must not jump by
                // more than six times the travel of the root per sample.
                assert.ok(Math.hypot(position-prior.z,p.y-prior.y)<6*stride/samples);
                assert.ok(Math.abs(pitch-prior.pitch)<.05);
            }
            // Once the sole lies flat it stays in full contact until push-off.
            if(phase<.5&&Math.abs(pitch)<1e-6){
                groundZ??=position;
                assert.ok(Math.abs(position-groundZ)<.002,"sliding planted foot");
                assert.ok(Math.abs(p.y-ankle)<.002,"floating sole");
            }
            clearance=Math.max(clearance,p.y-ankle);
            prior={z:position,y:p.y,pitch};
        }
        assert.ok(Number.isFinite(groundZ),"the sole never touches down");
        assert.ok(clearance>.04);
    }
});

test("walk, rest, boarding, saddle and swing poses preserve limb lengths on every rig",()=>{
    for(let i=0;i<rigs.length;i++){
        const verify=checkRig(i);
        for(let n=0;n<64;n++){
            const phase=n/64;
            verify({phase,time:phase,walk:1},"walk");
            for(const style of ["bench","horse","car","train","harness","swing"]){
                verify({phase,time:phase,walk:1-phase,sit:phase,style},style);
            }
        }
    }
});

test("all 28 games emit the correct equipment with playable, finite poses",()=>{
    assert.equal(new Set(counters.map(c=>c[0])).size,28);
    for(let i=0;i<rigs.length;i++){
        const verify=checkRig(i);
        for(const [id,x,z,props] of counters){
            const s=gameSpot(id,x,z),sit=Number(id==="derby"||id==="bingo");
            s.z=({derby:2.979,bingo:58.1,soccerpunch:60.06,broadside:58.886})[id]??s.z;
            const y=sit?(id==="derby"?.744:.9):stairs[id]?stairs[id].steps*stairs[id].rise:0;
            const scale=modelScale(i)*(.94+i*.05),seen=new Set(),period=periods[id]??3.29;
            function draw(kind,p,angles=[],size=1){
                if(propKinds.has(kind))seen.add(kind);
                if(p.length!==3||!p.every(Number.isFinite)||!angles.every(Number.isFinite)||
                    ![size].flat().every(v=>Number.isFinite(v)&&v>=0))assert.fail(id+" invalid "+kind+" transform");
            }
            for(let n=0;n<144;n++){
                const time=n*period/72,action=playGame(s,time,scale,y,draw);
                verify({time,sit,action,weight:1},id);
            }
            assert.deepEqual(seen,new Set(props.split(" ")),id+" equipment");
        }
    }
});
