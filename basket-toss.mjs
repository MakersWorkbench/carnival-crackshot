import { World, Body, Vec3, Box, Sphere, Quaternion, Cylinder, Material, ContactMaterial } from "cannon-es";
// South row, in Critter Crack Shot's old bay (swapped 2026-12-07). The booth is turned to face north;
// the physics run in the booth's own frame, so nothing here depends on where it stands.
export const basketX = 17.65;
export const tilt = 55 * Math.PI / 180;
export const base = new Vec3(0, 1.19, -1.85);
const radius = .0485;
const height = .32;
export function basketPhysics(onHit) {
    const world = new World({gravity:new Vec3(0,-9.81,0),allowSleep:true});
    const wood=new Material(), leather=new Material(), veneer=new Material();
    world.addContactMaterial(new ContactMaterial(wood,leather,{friction:.41,restitution:.31}));
    world.addContactMaterial(new ContactMaterial(leather,leather,{friction:.55,restitution:.25}));
    world.addContactMaterial(new ContactMaterial(veneer,leather,{friction:.14,restitution:.18}));
    const target=new Body({mass:0,position:base,material:wood});
    target.quaternion.setFromAxisAngle(new Vec3(1,0,0),tilt);
    target.addShape(new Cylinder(.198,.198,.026,24),new Vec3(0,0,0));
    for(let i=0;i<32;i++){
        const yaw=2*Math.PI*i/32, orientation=new Quaternion();
        orientation.setFromEuler(0,yaw,0);
        const taper=new Quaternion();taper.setFromAxisAngle(new Vec3(1,0,0),Math.atan2(.055,height));
        const stave=new Box(new Vec3(.025,.163,.008));stave.material=veneer;
        target.addShape(stave,new Vec3(.226*Math.sin(yaw),height/2,.226*Math.cos(yaw)),orientation.mult(taper));
    }
    world.addBody(target);
    const balls=[];
    function launch(vx,vy,vz){
        const body=new Body({mass:.19,shape:new Sphere(radius),material:leather,position:new Vec3(.095,.99,4.02),velocity:new Vec3(vx,vy,vz),sleepSpeedLimit:.12,sleepTimeLimit:.22});
        world.addBody(body);const ball={body,age:0,still:0,outcome:null};balls.push(ball);
        if(onHit)body.addEventListener("collide",e=>onHit(ball,e));
        return ball;
    }
    function lob(aimX,aimY,power){
        const flight=1.04;
        const reach=.90+power*.19;
        return launch((aimX-.095)/flight,(aimY-.99)/flight+4.905*flight,(-1.63-4.02)*reach/flight);
    }
    function step(dt){
        world.step(1/180,dt,36);
        for(const b of balls){
            b.age+=dt;
            if(b.outcome)continue;
            const p=target.pointToLocalFrame(b.body.position);
            const inside=p.y>=0 && p.y<height-radius*.6 && Math.hypot(p.x,p.z)<.2;
            // Once the ball has been down inside the bushel, a later miss counts as a rim-out.
            if(p.y>.02 && p.y<height*.8 && Math.hypot(p.x,p.z)<.21)b.entered=true;
            b.still=inside && b.body.velocity.length()<.19?b.still+dt:0;
            if(b.still>.3)b.outcome="kept";
            else if(b.body.position.y<.25||b.age>6)b.outcome="miss";
        }
    }
    function remove(b){world.removeBody(b.body);balls.splice(balls.indexOf(b),1);}
    return {launch,lob,step,remove,balls,target,height};
}


