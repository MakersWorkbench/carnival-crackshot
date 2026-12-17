import test from "node:test";
import assert from "node:assert/strict";
import {advanceLine,footpaths,makeVisitors,selectSite} from "../visitors.mjs";
import {paths,onTrail,walkable,gates,constrainPark,nearGate} from "../park-map.mjs";
import {gardens} from "../ride-gardens.js";
import {GraphNode} from "playcanvas";
import {seatView,trainView} from "../ride-camera.js";
import {newDriver,drive} from "../tank-rally.mjs";

test("the track contains the entire drive under full steering, braking and reverse",()=>{
    for(const steer of [-1,0,1])for(const direction of [-1,1])for(const dt of [1/120,1/60,.1]){
        const d=newDriver();
        for(let i=0;i<24/dt;i++){
            drive(d,dt,direction,steer);
            const radius=Math.hypot((d.x-69)/14,(d.z+12)/10);
            assert.ok(radius>=.875-1e-6&&radius<=1.125+1e-6);
        }
        assert.equal(d.finished,direction===1);
        if(d.finished){
            const result={...d};drive(d,.1,-1,1);
            assert.deepEqual(d,result);
        }
    }
});

test("all gates have a continuous route from the midway, past the prize stand and hall",()=>{
    const grid=footpaths([[-50.5,-45,43.48,56.12],[40.7,44,7.35,14.15]],[]);
    assert.equal(gates.length,13);
    for(const gate of gates){
        let start={x:-3,z:11};
        for(const pt of grid.route(start,gate)){
            assert.ok(grid.clear(start,pt),gate.name);
            for(let i=0;i<100;i++){
                const p={x:start.x+(pt.x-start.x)*i/100,z:start.z+(pt.z-start.z)*i/100};
                constrainPark(p);
                assert.ok(walkable(p.x,p.z),gate.name);
            }
            start=pt;
        }
        assert.equal(nearGate(start),gate);
    }
});
test("guests prefer unoccupied counters and never immediately repeat",()=>{
    const sites=[0,1].map(id=>({id,x:0,z:5,weight:1,count:id,action:1}));
    const guest={x:0,z:8,recent:[]};
    assert.equal(selectSite(sites,guest,()=>.85),sites[0]);
    assert.equal(selectSite(sites,guest,()=>.98),sites[1]);
    guest.site=sites[0];
    assert.equal(selectSite(sites,guest,()=>0),sites[1]);
});
test("simulated guests finish visits, change stalls and steer around cabinets",()=>{
    let seed=3;
    const rng=()=>((seed=seed*16807%2147483647)/2147483647);
    const grid=footpaths([[9,11,9,12],[-10,-8,49,51]],[[2,45,.8]]);
    const sites=Array.from({length:36},(_,i)=>({x:-42+(i%9)*9,z:[5,16,43,57][i%4],yaw:0,weight:1,count:0,action:1,id:i}));
    const sim=makeVisitors(grid,sites,rng),played=new Set();
    assert.equal(sim.people.length,60);
    for(let i=0;i<2700;i++){
        sim.tick(1/15);
        for(const p of sim.people){
            if(p.queued)continue;
            if(p.action)played.add(p.id);
            if(!grid.at(p.x,p.z))assert.fail(JSON.stringify(p));
        }
    }
    assert.equal(played.size,44);
    assert.ok(sim.people.filter(p=>p.recent.length>1).length>=44);
    assert.equal(sites.reduce((n,s)=>n+s.count,0),44);
});

test("each ride seat follows a continuous path and look input cannot move it",()=>{
    const camera=new GraphNode();
    camera.camera={};
    for(const g of gates.filter(g=>g.duration)){
        const node=new GraphNode(g.name);
        node.setPosition(g.x,12,g.z);
        node.setEulerAngles(0,g.heading,0);
        let last=null,total=0;
        for(let i=0;i<g.duration*30;i++){
            const t=i/30;
            seatView(camera,node,t,0,0);
            const seat=camera.getPosition().clone();
            assert.ok(Number.isFinite(seat.x+seat.y+seat.z),g.name);
            if(last){
                const travel=last.distance(seat);
                assert.ok(travel<3,g.name);
                total+=travel;
            }
            if(i%30===0){
                seatView(camera,node,t,1,.4);
                assert.ok(seat.distance(camera.getPosition())<.001);
            }
            last=seat;
        }
        assert.ok(total>5,g.name);
    }
});
test("both station layouts start facing the boarding line and depart facing forward",()=>{
    const camera=new GraphNode(),car=new GraphNode();
    camera.camera={};
    for(const side of [-1,1]){
        const train={cars:[car],time:0,side};
        trainView(camera,train,0,0);
        assert.ok(camera.forward.z*side>.5);
        assert.ok(camera.forward.x<0);
        car.setEulerAngles(0,23,34);
        train.time=4;
        trainView(camera,train,0,0);
        assert.ok(camera.forward.dot(car.right)>.9);
        car.setEulerAngles(0,0,0);
    }
});

test("everyone in the coaster line can rejoin the park, with four riders and four waiting",()=>{
    const line=[0,1,2,3,4,5,6,7],tail=new Set();
    for(let i=0;i<8;i++){
        const waiting=line.slice(4);
        advanceLine(line,i);
        if(i)assert.deepEqual(line.slice(0,4),waiting);
        assert.equal(new Set(line).size,8);
        tail.add(line[7]);
    }
    assert.equal(tail.size,8);
});

test("Sky Clipper's eye stays in the boat, on the displaced side of the trestle",()=>{
    const camera=new GraphNode(),ship=new GraphNode("Sky Clipper");
    camera.camera={};
    for(const t of [0,1.9,5.75,10,19]){
        seatView(camera,ship,t,0,0);
        const p=camera.getPosition();
        assert.ok(Math.abs(p.z-2.45)<.01);
        assert.ok(Math.abs(Math.hypot(p.x,p.y)-Math.hypot(.38+.029,-12.289+.913))<.01);
    }
});

test("entrance posts and garden furniture stay outside the pedestrian lane",()=>{
    function clear([x,y,z]){
        if(y>=-.12&&y<2.5&&onTrail(x,z,1.33))assert.fail("Obstruction at "+[x,y,z]);
    }
    function edge(a,b){
        const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])*8);
        clear(a);clear(b);
        for(let i=1;i<n;i++)clear(a.map((p,j)=>p+(b[j]-p)*i/n));
    }
    for(const g of gates){
        const angle=g.heading*Math.PI/180;
        for(const s of [-1,1])clear([g.x+s*1.76*Math.cos(angle),1,g.z+s*1.76*Math.sin(angle)]);
    }
    const geometry={
        beam:edge,lamp:clear,ball:clear,
        quad(a,b,c,d){edge(a,b);edge(b,c);edge(c,d);edge(d,a);},
        lathe(at,rings){
            for(const [h,r] of rings)for(let i=0;i<8;i++)clear(at(h,r*Math.cos(i*Math.PI/4),r*Math.sin(i*Math.PI/4)));
        }
    };
    for(let i=0;i<5;i++)gardens(geometry,i);
});

test("every path branches off a connected route, including the timber coaster fork",()=>{
    const reached=new Set([paths[0][0].join()]);
    for(let i=0;i<paths.length;i++)for(const p of paths){
        if(p.some(v=>reached.has(v.join())))for(const v of p)reached.add(v.join());
    }
    for(const p of paths)for(const v of p)assert.ok(reached.has(v.join()),"Isolated section "+v);
});
