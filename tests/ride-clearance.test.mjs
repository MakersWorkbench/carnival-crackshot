import test from "node:test";
import assert from "node:assert/strict";
import {GraphNode,Mat4,Vec3} from "playcanvas";
import {buildTrack,carSpacing} from "../coaster-motion.mjs";
import {rideSeats,attachSeats,boardingPath,riderView,trainView} from "../ride-camera.js";
import {TAU,chairRides,rideMotion,rideFrames,setFrame} from "../ride-motion.mjs";
import {gates,stations} from "../park-map.mjs";
import {TANK,newDriver} from "../tank-rally.mjs";

const placements={
    Firecracker:[-62,14.75,-2.4,90,1.3],"Moon Diver":[39,15.45,76.6,180,1.25],
    Sidewinder:[-69,13,51,0,1.3],"Star Swings":[-63,15,23],"Sky Clipper":[57,14.65,10.75,-90],
    Lookout:[-32,20,88],"Comet Flyer":[-12,18,92],"Sky Plunge":[14,21,100],
    "Thunder Pendulum":[-31,19.65,-40],"Golden Gallop":[60,5,31]
};
function testRide(g){
    const ride={...g,clock:0,node:new GraphNode(g.name),seats:rideSeats(g.name)};
    if(g.name===TANK)ride.driver=newDriver();
    else if(!g.duration){
        const track=buildTrack(g.name==="Backwoods Bolt");
        ride.train={...stations.find(s=>s.name===g.name),time:0,cars:[new GraphNode()]};
        track.move(ride.train.cars,0);
    }else{
        const [x,y,z,heading=0,scale=1]=placements[g.name];
        ride.node.setPosition(x,y,z);ride.node.setEulerAngles(0,heading,0);ride.node.setLocalScale(scale,scale,scale);
        const frames=rideFrames();
        for(const s of ride.seats)frames.slot(s.mode,s.index);
        ride.sample=t=>{
            ride.clock=t;
            const state=rideMotion(g.name,t,g.duration);
            frames.update(Array(19).fill(state));
            attachSeats(ride,frames);
        };
        ride.sample(0);
    }
    return ride;
}
function camera(){
    const node=new GraphNode();node.camera={fov:61};
    return node;
}
function angle(a,b){return Math.acos(Math.min(1,Math.max(-1,a.dot(b))))*180/Math.PI;}

test("both five-car trains stay aligned to the physical rails regardless of heading",()=>{
    for(const [i,s] of stations.entries()){
        const track=buildTrack(i===1),cars=Array.from({length:5},()=>new GraphNode()),cam=camera();
        const train={cars,side:s.side,time:6};
        const front=new Vec3();let last;
        for(let j=0;j<=1200;j++){
            const t=track.seconds*j/1200;
            track.move(cars,t);
            trainView(cam,train,0,0);
            const d=track.distance(t);
            for(const [index,car] of cars.entries()){
                const frame=track.frame(d-index*carSpacing);
                assert.ok(car.right.dot(front.set(...frame.forward))>.9999,s.name);
                assert.ok(car.up.dot(front.set(...frame.up))>.9999,s.name);
                assert.ok(car.getPosition().distance(front.set(...frame.offset(0,.15)))<.003,s.name);
                if(index){
                    // Front-most, highest inside corner of the following
                    // car must stay behind the lead car's rear plane.
                    const lead=cars[index-1],axis=lead.right;
                    for(const y of [.15,.88])for(const z of [-.795,.795]){
                        const corner=car.getWorldTransform().transformPoint(front.set(.89,y,z));
                        const gap=axis.dot(corner.sub(lead.getPosition()));
                        assert.ok(gap<-.9,s.name+" adjacent car");
                    }
                }
            }
            assert.ok(cam.forward.dot(cars[0].right)>.92,s.name);
            assert.ok(cam.up.y>.21,s.name);
            // The camera is well above the near rails even in the bottom of the dip.
            for(let k=-2;k<=2;k++)for(const r of [-.65,.65]){
                const rail=track.frame(d+k*.6).offset(r,.11);
                assert.ok(cam.getPosition().distance(front.set(...rail))>1.3,s.name);
            }
            if(last)assert.ok(angle(last,cam.forward)<4,s.name);
            last=cam.forward.clone();
        }
        assert.ok(cars[0].getPosition().distance(front.set(s.x,2.55,s.z))<.002,s.name);
    }
});

test("gate to seat and seat to gate remain continuous even facing the wrong way",()=>{
    for(const g of gates)for(const facing of [0,179.75,-179.75]){
        const cam=camera(),ride=testRide(g);
        cam.setPosition(g.x,1.92,g.z);cam.setEulerAngles(5,facing-g.heading,0);
        const path=boardingPath(cam,ride),n=Math.ceil(path.duration*60);
        let last=cam.forward.clone(),eye=cam.getPosition().clone();
        for(const exit of [false,true]){
            if(exit){
                if(ride.train)ride.train.time=99;
                if(ride.sample)ride.sample(ride.duration);
                riderView(cam,ride,0,0);
                last=cam.forward.clone();eye=cam.getPosition().clone();
            }
            for(let i=0;i<=n;i++){
                path.draw(path.duration*(exit?1-i/n:i/n),0,0,exit);
                assert.ok(angle(last,cam.forward)<4,g.name+" turn");
                assert.ok(cam.up.y>.62,g.name+" roll");
                assert.ok(eye.distance(cam.getPosition())<.105,g.name+" eye position");
                eye.copy(cam.getPosition());last.copy(cam.forward);
            }
        }
        assert.ok(eye.distance(new Vec3(g.x,1.92,g.z))<.001,g.name);
    }
});

test("all passenger cameras stay upright, including off-axis views under full tilt",()=>{
    for(const g of gates.filter(g=>g.duration)){
        const ride=testRide(g),cam=camera();
        let last;
        for(let i=0;i<=600;i++){
            ride.sample(g.duration*i/600);
            riderView(cam,ride,0,0);
            if(last)assert.ok(angle(last,cam.forward)<6,g.name+" turn");
            last=cam.forward.clone();
            assert.ok(cam.up.y>.32,g.name+" roll");
            assert.ok(cam.getPosition().y>1.28,g.name+" ground");
            for(const pitch of [-1.03,1.03]){
                riderView(cam,ride,i*TAU/40,pitch);
                assert.ok(cam.up.y>.1,g.name+" looking around");
            }
        }
    }
});

test("free look while taking a seat cannot change the side of a half-turn",()=>{
    for(const g of gates){
        const cam=camera(),ride=testRide(g);
        cam.setPosition(g.x,1.92,g.z);cam.setEulerAngles(5,-g.heading,0);
        const path=boardingPath(cam,ride);
        let last=cam.forward.clone();
        const n=Math.ceil(path.duration*60);
        for(let i=0;i<=n;i++){
            const t=path.duration*i/n;
            path.draw(t,3*t%TAU,.14);
            assert.ok(angle(last,cam.forward)<8,g.name+" yaw discontinuity");
            last.copy(cam.forward);
        }
    }
});

test("the pendulum and drop tower face away from their hubs and clear the landing",()=>{
    for(const g of gates.filter(g=>g.name==="Sky Plunge"||g.name==="Thunder Pendulum")){
        const ride=testRide(g);
        for(let j=0;j<=300;j++){
            ride.sample(g.duration*j/300);
            for(const seat of ride.seats){
                const cushion=seat.world.getTranslation();
                const direction=seat.world.getZ();
                const toe=seat.world.transformPoint(new Vec3(.22,-.53,.52));
                assert.ok(toe.y>.8,g.name+" foot clearance");
                if(j===0){
                    const radial=cushion.sub(ride.node.getPosition());
                    radial.y=0;
                    assert.ok(direction.dot(radial.normalize())>.999,g.name+" facing");
                }
            }
        }
    }
});

test("chair clevises stay welded to the crown at every height and speed",()=>{
    for(const [name,r] of Object.entries(chairRides)){
        const gate=gates.find(g=>g.name===name),crown=new Mat4(),chair=new Mat4();
        for(let j=0;j<=80;j++){
            const state=rideMotion(name,j/80*gate.duration,gate.duration);
            setFrame(crown,r.crown,0,state);
            for(let i=0;i<r.n;i++){
                setFrame(chair,r.chair,i,state);
                const a=r.phase+TAU*i/r.n;
                const attachment=crown.transformPoint(new Vec3(Math.cos(a)*r.r,0,Math.sin(a)*r.r));
                const pivot=chair.transformPoint(new Vec3());
                const seat=chair.transformPoint(new Vec3(0,-r.length,0));
                assert.ok(pivot.distance(attachment)<.00001);
                assert.ok(Math.abs(seat.distance(pivot)-r.length)<.00001);
                if(j===0||j===80)assert.ok(Math.abs(seat.y+r.y-.795)<.001);
                if(j===40){
                    assert.ok(seat.y+r.y>r.rise);
                    assert.ok(Math.hypot(seat.x,seat.z)>r.r+1);
                }
            }
        }
    }
});
