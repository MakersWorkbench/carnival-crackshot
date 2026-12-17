import {Mat4, Quat, Vec3} from "playcanvas";
import {TAU, chairRides, setFrame, rideMotion, ease} from "./ride-motion.mjs";
import {gates} from "./park-map.mjs";
import {TANK} from "./tank-rally.mjs";

const {sin,cos,PI}=Math;
const eye=new Vec3(), target=new Vec3(), up=new Vec3();
const radial=(a,r,y)=>[cos(a)*r,y,sin(a)*r];
const base=new Mat4();
const toDegrees=180/PI;
const maxLook=1.03;
const clampPitch=a=>Math.max(-1.16,Math.min(1.16,a));
const shortArc=a=>Math.atan2(sin(a),cos(a));

// Seat origins are at cushion height. +Z points through the rider's knees.
// The first entry in every list is reserved for the player.
export function rideSeats(name){
    const seats=[];
    const seat=(mode,index,position,angle=0,kind="chair")=>{
        const local=new Mat4().setTRS(new Vec3(...position),new Quat().setFromEulerAngles(0,angle*toDegrees,0),Vec3.ONE);
        seats.push({mode,index,local,kind,world:new Mat4()});
    };
    if(chairRides[name]){
        const {chair,n,length}=chairRides[name];
        for(let i=0;i<n;i++)seat(chair,i,[0,.213-length,-.017],0,"swing");
    }else if(name==="Moon Diver"||name==="Firecracker"){
        const fire=name==="Firecracker";
        for(let i=0;i<(fire?12:16);i++)seat(fire?2:4,i,[0,-.238,-.151],0,"cabin");
    }else if(name==="Golden Gallop"){
        for(let j=0;j<18;j++){
            const i=(j+9)%18,a=TAU*i/18;
            seat(15,24+i,radial(a,7,-2.61),-a,"horse");
        }
        for(let i=0;i<14;i++){
            const a=TAU*i/14;
            seat(15,10+i,radial(a,5.1,-2.61),-a,"horse");
        }
    }else if(name==="Sky Clipper"){
        for(const row of [0,2,4,6,-2,-4,-6]){
            seat(8,0,[row+.38,-12.289+.04*row*row,0],row>=2?-PI/2:PI/2,"bench");
        }
    }else if(name==="Sidewinder"){
        for(let i=0;i<16;i++)seat(6,i,[0,.635,.019],0,"car");
    }else if(name==="Sky Plunge"||name==="Thunder Pendulum"){
        const drop=name==="Sky Plunge";
        for(let i=0;i<12;i++){
            const a=(drop?-PI/2:PI/2)+i*TAU/12;
            seat(drop?10:13,0,radial(a,drop?3.04:5.34,drop?-19.35:-17.046),PI/2-a,"harness");
        }
    }else if(name==="Lookout"){
        for(let i=0;i<14;i++){
            const a=-PI/2+PI/28+i*TAU/14;
            seat(11,0,radial(a,3.33,-18.335),PI/2-a,"bench");
        }
    }
    return seats;
}
export function attachSeats(ride,frames){
    for(const seat of ride.seats){
        base.mul2(ride.node.getWorldTransform(),frames.matrix(seat.mode,seat.index));
        seat.world.mul2(base,seat.local);
    }
}
const seatLook={
    "Golden Gallop":[.91,.16,.34,.05,.176],
    "Moon Diver":[.739,0,.26,.23],
    "Firecracker":[.739,0,.21,.23],
    "Sidewinder":[.696,0,.32,.11],
    "Star Swings":[.777,.158,.3,.13],
    "Sky Clipper":[.913,-.435,.073,.029],
    "Comet Flyer":[.793,.15,.344,.13],
    "Sky Plunge":[.814,0,.34,.11],
    "Lookout":[.802,0,.31,.095],
    "Thunder Pendulum":[.866,0,.33,.13]
};
function view(camera,m,p,f,u,yaw,pitch){
    m.transformPoint(eye.set(...p),eye);
    m.transformVector(target.set(...f),target).normalize();
    m.transformVector(up.set(...u),up).normalize();
    // The seat still banks with the vehicle, but the rider counterbalances
    // with their head. Apply look in horizon space to prevent pitch inversion.
    const azimuth=Math.atan2(target.x,-target.z)+yaw;
    const elevation=clampPitch(Math.asin(Math.max(-1,Math.min(1,target.y)))+
        Math.max(-maxLook,Math.min(maxLook,pitch)));
    target.set(sin(azimuth)*cos(elevation),sin(elevation),-cos(azimuth)*cos(elevation));
    up.lerp(Vec3.UP,up,.39).normalize();
    camera.setPosition(eye);
    camera.lookAt(target.add(eye),up);
    camera.camera.fov=67;
}
export function trainView(camera,train,yaw,pitch){
    const back=train.side*2.077*(1-ease((train.time-.82)/3.12));
    view(camera,train.cars[0].getWorldTransform(),[.036,1.799,train.side*.324],[1,-.28,0],[0,1,0],yaw+back,pitch);
}

export function riderView(camera,ride,yaw,pitch){
    const name=ride.name;
    if(ride.train)return trainView(camera,ride.train,yaw,pitch);
    if(name===TANK){
        const d=ride.driver;
        camera.setPosition(d.x,1.56+.014*sin(d.time*13)*d.speed/7,d.z);
        camera.setEulerAngles(-13+pitch*toDegrees,-(d.yaw+yaw)*toDegrees,0);
        camera.camera.fov=75;
        return;
    }
    const [h,a,down,forward,lateral=0]=seatLook[name];
    const dip=down+(name==="Sky Plunge"?.24*ease((ride.clock-3)/10)*ease((21-ride.clock)/2):0);
    view(camera,ride.seats[0].world,[lateral,h,forward],[sin(a),-dip,cos(a)],[0,1,0],yaw,pitch);
}

// Also usable without a running engine for the continuity and clearance tests.
export function seatView(camera,node,t,yaw,pitch){
    const name=node.name,duration=gates.find(g=>g.name===name).duration,seat=rideSeats(name)[0];
    const pivot=setFrame(new Mat4(),seat.mode,seat.index,rideMotion(name,t,duration));
    base.mul2(node.getWorldTransform(),pivot);
    seat.world.mul2(base,seat.local);
    riderView(camera,{name,seats:[seat],clock:t},yaw,pitch);
}

// Marks are on the walking surface, up to the open side of the reserved seat.
// The station has a separate clear lane on the stairs, to the right of the line.
export function accessRoute(gate){
    const {name,x,z}=gate;
    switch(name){
        case "Rattler":case "Backwoods Bolt":{
            const s=name==="Rattler"?1:-1,trackZ=name==="Rattler"?-34:78;
            return [[x+.69,0,trackZ+s*9.73],[x+.69,2.78,trackZ+s*3.74],
                [x+1.05,2.78,trackZ+s*2.86],[x+3.99,2.78,trackZ+s*2.12],[x+4.09,2.94,trackZ+s*1.12]];
        }
        case "Star Swings":return [[-55.92,.38,23.49],[-56.48,.38,23.36]];
        case "Comet Flyer":return [[x+.46,.41,85.94],[x+.391,.41,86.51]];
        case "Sky Plunge":return [[x,.42,94.5],[x,1.026,96.19]];
        case "Thunder Pendulum":return [[x,.06,-30.58],[x,1.94,-33.76]];
        case "Lookout":return [[x,.427,82.04],[x+.38,1.107,83.58],[x+.38,1.11,84.19]];
        case "Firecracker":return [[-55.53,.39,z],[-56.081,.865,z]];
        case "Moon Diver":return [[x,.42,80.04],[x,.8,78.69],[x,.8,77.674]];
        case "Golden Gallop":return [[50.7,.28,31],[51.99,.61,31.42],[52.47,.65,31.31]];
        case "Sidewinder":return [[-55.66,1.071,z+.45],[-56.39,1.105,z+.43]];
        case "Sky Clipper":return [[51.24,.553,11.12],[52.94,2.19,11.12]];
        case TANK:return [[50,0,-10.26],[52,.216,-10.64],[54.13,.185,-11.57],[54.73,.34,-11.95]];
    }
}

// The boarding camera advances at walking speed, looks ahead through the turns
// and settles into a live seat pose. The same path is followed back on exit.
export function boardingPath(camera,ride){
    const start=camera.getPosition().clone(),fov=camera.camera.fov;
    const ground=[ride.x,0,ride.z];
    const route=[ground,...accessRoute(ride)];
    const gateHeading=ride.heading/toDegrees;
    const startHeading=Math.atan2(camera.forward.x,-camera.forward.z);
    const startPitch=Math.asin(Math.max(-1,Math.min(1,camera.forward.y)));
    const marks=[start];
    for(const [x,y,z] of route){
        const v=new Vec3(x,1.72+y,z);
        if(marks.at(-1).distance(v)>.12)marks.push(v);
    }
    const lengths=[0];
    for(let i=1;i<marks.length;i++)lengths.push(lengths.at(-1)+marks[i].distance(marks[i-1]));
    const length=lengths.at(-1),travel=Math.max(1.61,length/2.39),settle=2.16;
    const at=(d,out)=>{
        let i=1;
        while(i<marks.length-1&&lengths[i]<d)i++;
        const a=lengths[i-1],b=lengths[i];
        return out.lerp(marks[i-1],marks[i],clamp((d-a)/(b-a)));
    };
    const clamp=u=>Math.min(1,Math.max(0,u));
    const a=new Vec3(),b=new Vec3(),p=new Vec3(),to=new Vec3(),sitPos=new Vec3();
    const q=new Quat(),walkRot=new Quat(),sitRot=new Quat();
    let exitYaw,exitPitch,lookYaw=0;
    const duration=travel+settle;
    function draw(t,yaw,pitch,leaving=false){
        const d=length*clamp(t/travel),seating=ease((t-travel)/settle);
        riderView(camera,ride,0,0);
        sitPos.copy(camera.getPosition());sitRot.copy(camera.getRotation());
        const endFov=camera.camera.fov;
        at(d-.26,a);at(d+.26,b);at(d,p);
        if(d>.27&&d<length-.27)p.lerp(p,to.lerp(a,b,.5),.38);
        const bob=.023*sin(d*8.6)*ease(d/.45)*ease((length-d)/.45);
        p.y+=bob;
        // Keep a fixed bearing for the entry corridor rather than aiming at
        // a point the eye can pass through. On the coaster stairs turn gently
        // towards the train at the upper landing; reverse this on exit.
        const turn=ease(t/Math.min(1.65,travel));
        const face=leaving?gateHeading+PI:startHeading+shortArc(gateHeading-startHeading)*turn;
        const across=ride.train?ease((d-length+4.4)/2.75):0;
        const heading=face+shortArc((leaving?-PI/2:PI/2)-face)*across;
        const lookDown=leaving?-.08-.23*ease(d/1.6):startPitch+(-.092-startPitch)*turn;
        walkRot.setFromEulerAngles(lookDown*toDegrees,-heading*toDegrees,0);
        if(leaving){
            // Preserve the actual last view, even when turning backwards.
            // Interpolate onto a level walk without spinning through extra turns.
            exitYaw??=yaw;exitPitch??=pitch;
            riderView(camera,ride,exitYaw,exitPitch);
            sitRot.copy(camera.getRotation());
        }
        q.slerp(walkRot,sitRot,seating);
        p.lerp(p,sitPos,seating);
        p.y+=sin(seating*PI)*.087;
        camera.setPosition(p);camera.setRotation(q);
        if(!leaving&&seating>0){
            // Interpolate the fixed seat pose first, then add free look. A
            // changing destination quaternion can flip which arc slerp takes.
            lookYaw+=shortArc(yaw-lookYaw);
            const current=Math.asin(Math.max(-1,Math.min(1,camera.forward.y)));
            const look=clampPitch(current+Math.max(-maxLook,Math.min(maxLook,pitch))*seating);
            camera.rotate(0,-lookYaw*seating*toDegrees,0);
            camera.rotateLocal((look-current)*toDegrees,0,0);
        }
        camera.camera.fov=fov+(endFov-fov)*ease(t/duration);
    }
    return {duration,travel,draw,marks};
}
