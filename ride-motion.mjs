// The steel, the seated guests and the player's head all sample the same
// rigid frames. Coordinates are ride-local metres, Y up. For chairs +Z is
// the direction of travel and +X points towards the outside of the crown.
import {Mat4, Vec3} from "playcanvas";

export const TAU=Math.PI*2;
const {sin,cos,PI}=Math;
export const clamp01=t=>Math.max(0,Math.min(1,t));
export function ease(t){const u=clamp01(t);return u*u*(3-2*u);}
const ramp=(t,a,b)=>ease((t-a)/(b-a));
const mod=(a,n)=>((a%n)+n)%n;

export const motionTypes={
    "Firecracker":[1,2],"Moon Diver":[3,4],"Sidewinder":[5,6,17],
    "Star Swings":[7,16],"Sky Clipper":[8],"Comet Flyer":[9,18],
    "Sky Plunge":[10],"Lookout":[11],"Thunder Pendulum":[12,13],
    "Golden Gallop":[14,15]
};
const turns={Firecracker:1,"Moon Diver":1,Sidewinder:2,"Star Swings":3,
    "Comet Flyer":4,"Sky Plunge":1,Lookout:1,"Thunder Pendulum":3,"Golden Gallop":2};

export const chairRides={
    "Star Swings":{n:16,r:6.16,length:5.76,rise:8.1,y:15,crown:7,chair:16,phase:0},
    "Comet Flyer":{n:12,r:5.14,length:5.25,rise:25.5,y:18,crown:9,chair:18,phase:-PI/2}
};

// Integrate a cubic speed ramp at either end. Every cycle closes at zero
// speed at the same gate, without rewinding a hinge or snapping a chair.
function progress(t,run){
    const len=run*.19,accel=u=>len*u*u*u*(1-.5*u);
    if(t<len)return accel(t/len)/(run-len);
    if(t>run-len)return 1-accel((run-t)/len)/(run-len);
    return (t-len*.5)/(run-len);
}
export function rideMotion(name,t,duration){
    t=Math.min(duration,Math.max(0,t));
    const u=progress(t,duration),power=ramp(t,0,.19*duration)*ramp(duration-t,0,.19*duration);
    const angle=(turns[name]??0)*TAU*u;
    let lift=0,tilt=0,rock=0,orbit=0;
    const chair=chairRides[name];
    if(chair){
        // A conical pendulum: tan(theta) = omega² (r + L sin theta) / g.
        // Settle the chairs before lowering the last metre to the platform.
        const omega=turns[name]*TAU/(duration*.81)*power;
        let theta=0;
        for(let i=0;i<5;i++)theta=Math.atan(omega*omega*(chair.r+chair.length*sin(theta))/9.81);
        tilt=Math.min(.76,theta);
        lift=chair.rise*ramp(t,0,.29*duration)*ramp(duration-t,0,.29*duration);
        rock=.018*sin(angle*2)*power;
    }else if(name==="Firecracker"){
        orbit=u*44.56637061436;
        rock=.117*power;
    }else if(name==="Moon Diver"){
        rock=.083*power;
    }else if(name==="Sidewinder"){
        lift=9.16*power;
        tilt=.215*power;orbit=-TAU*3*u;
        rock=.44*power;
    }else if(name==="Sky Clipper"){
        tilt=.91*sin(3*TAU*u)*power;
    }else if(name==="Thunder Pendulum"){
        tilt=1.04*sin(5*TAU*u)*power;
    }else if(name==="Lookout")lift=27*(.5-.5*cos(u*TAU));
    else if(name==="Sky Plunge"){
        lift=34*ramp(t,2,14);
        if(t>17.5){
            const d=clamp01((t-17.5)/3.3);
            // Quadratic free fall followed by a tangent-continuous magnetic brake.
            lift=34*(d<.72?1-d*d/.72:(1-d)**2/.28);
        }
    }else if(name==="Golden Gallop")rock=.305*power;
    return {angle,lift,tilt,rock,orbit};
}

// Brake a previously running ride as the player comes to its gate. Choose
// the short arc to the loading mark even when the ride has made many turns.
export function parkMotion(source,amount){
    const f=1-ease(amount);
    const angle=mod(source.angle+PI,TAU)-PI;
    const orbit=Math.abs(source.orbit)>TAU&&source.orbit>0?
        mod(source.orbit+22.28318530718,44.56637061436)-22.28318530718:
        source.orbit<0?mod(source.orbit+PI,TAU)-PI:source.orbit;
    return {angle:angle*f,lift:source.lift*f,tilt:source.tilt*f,rock:source.rock*f,orbit:orbit*f};
}

export function cageHub(i,distance){
    const trackLength=32+4*PI;
    const u=mod(32+3*PI+distance+i*trackLength/12,trackLength);
    if(u<16)return [2,u-8];
    if(u<16+2*PI)return [2*cos((u-16)/2),8+2*sin((u-16)/2)];
    if(u<32+2*PI)return [-2,24+2*PI-u];
    return [-2*cos((u-32-2*PI)/2),-8-2*sin((u-32-2*PI)/2)];
}

// Matrix Rz(swing) * Ry(-spin) * Rz(bank) * Rx(pitch), with a translated
// pivot. A column is one axis; composing in the ride's frame is important
// when the chair leans on a rotating arm.
function rigid(m,x,y,z,spin=0,swing=0,bank=0,pitch=0){
    const d=m.data,c=cos(spin),s=sin(spin),u=cos(swing),v=sin(swing),
        g=cos(bank),h=sin(bank),a=cos(pitch),b=sin(pitch);
    d[0]=u*c*g-v*h;d[1]=v*c*g+u*h;d[2]=s*g;d[3]=0;
    const bx=-u*c*h-v*g,by=-v*c*h+u*g,bz=-s*h;
    d[4]=bx*a-u*s*b;d[5]=by*a-v*s*b;d[6]=bz*a+c*b;d[7]=0;
    d[8]=-bx*b-u*s*a;d[9]=-by*b-v*s*a;d[10]=-bz*b+c*a;d[11]=0;
    d[12]=x;d[13]=y;d[14]=z;d[15]=1;
    return m;
}
export function setFrame(m,mode,i,state){
    const {angle:t,lift,tilt,rock,orbit}=state;
    if(mode===1)return rigid(m,0,0,2.25,0,-t);
    if(mode===2){
        const [x,y]=cageHub(i,orbit);
        return rigid(m,x*cos(t)+y*sin(t),y*cos(t)-x*sin(t),3.7,0,0,0,rock*sin(4*t+i));
    }
    if(mode===3)return rigid(m,0,0,0,0,t);
    if(mode===4){
        const a=t-PI/2+i*TAU/16;
        return rigid(m,11*cos(a),11*sin(a),0,0,0,0,rock*sin(6*t+i));
    }
    if(mode===17){
        rigid(m,0,-10,0);
        m.data[5]=(.84+lift)/10;
        return m;
    }
    if(mode===5)return rigid(m,0,lift-9.16,0,t,tilt);
    if(mode===6){
        const arm=Math.floor(i/4)*PI/2+t,seat=(i%4)*PI/2+t+orbit;
        const x=6.7*cos(arm)+2.35*cos(seat),z=6.7*sin(arm)+2.35*sin(seat);
        return rigid(m,x*cos(tilt),x*sin(tilt)+lift-9.16,z,seat+rock*sin(3*t+i),tilt);
    }
    if(mode===7||mode===9||mode===16||mode===18){
        const ride=mode===7||mode===16?chairRides["Star Swings"]:chairRides["Comet Flyer"];
        const y=.795-ride.y+ride.length+lift;
        if(mode===ride.crown)return rigid(m,0,y,0,t);
        const a=t+ride.phase+i*TAU/ride.n;
        return rigid(m,ride.r*cos(a),y,ride.r*sin(a),a,0,tilt+rock*cos(i),rock*sin(i));
    }
    if(mode===8)return rigid(m,0,0,2.45,0,tilt);
    if(mode===10||mode===11)return rigid(m,0,lift,0,t);
    if(mode===12||mode===13)return rigid(m,0,0,0,mode===13?t:0,tilt);
    if(mode===14||mode===15)return rigid(m,0,mode===15?rock*sin(t*5+i*1.7):0,0,t);
    return m.setIdentity();
}

// One transform per assembly, stored as the columns of a 4-texel wide
// texture. Reuse slots for repeated pivots such as carousel poles.
export function rideFrames(){
    const table=new Map(),parts=[{m:new Mat4()}],data=new Float32Array(4*256*4);
    data.set(parts[0].m.data);
    function slot(mode,i=0){
        if(!mode)return 0;
        const key=mode*1000+i;
        if(!table.has(key)){
            if(parts.length>=256)throw Error("Too many ride pivots");
            table.set(key,parts.length);
            parts.push({mode,i,m:new Mat4()});
        }
        return table.get(key);
    }
    function matrix(mode,i=0){
        return parts[table.get(mode*1000+i)].m;
    }
    function update(states){
        for(let j=1;j<parts.length;j++){
            const {m,mode,i}=parts[j];
            setFrame(m,mode,i,states[mode]);data.set(m.data,j*16);
        }
    }
    return {slot,matrix,update,data};
}

const local=new Vec3();
export function framePoint(m,x,y,z){
    return m.transformPoint(local.set(x,y,z),new Vec3());
}
