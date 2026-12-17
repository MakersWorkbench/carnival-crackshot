import {Mat4, Quat, Vec3} from "playcanvas";

// Uniform periodic cubic B-splines. The first and last control points form
// the level station run. All dimensions in world metres. Curvature stays
// continuous through the crests and on either side of the station seam.
const steel=[
    [24,2.4,-34],[29,2.4,-34],[38,6,-34],[45,13,-36],[47,17,-43],
    [43,15,-51],[34,17,-54],[24,24,-54],[16,25,-54],[7,15,-54],
    [0,6,-53],[-8,10,-49],[-8,14,-41],[-3,9,-35],[5,2.4,-34],
    [10,2.4,-34],[15,2.4,-34],[19,2.4,-34]
];
const timber=[
    [-70,2.4,78],[-65,2.4,78],[-58,8,78],[-50,18,78],[-45,26,81],
    [-43,22,88],[-43,7,95],[-46,4,103],[-53,14,108],[-62,14,106],
    [-68,5,101],[-75,6,97],[-83,13,95],[-90,9,90],[-89,3,81],
    [-84,2.4,78],[-80,2.4,78],[-75,2.4,78]
];

function point(knots,u){
    const i=Math.floor(u),t=u-i,n=knots.length;
    const a=knots[(i+n-1)%n],b=knots[i%n],c=knots[(i+1)%n],d=knots[(i+2)%n];
    return a.map((v,k)=>(v*(1-t)**3+b[k]*(4-6*t*t+3*t**3)+c[k]*(1+3*t+3*t*t-3*t**3)+d[k]*t**3)/6);
}
const wrap=(x,n)=>(x%n+n)%n;
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const unit=p=>{const h=Math.hypot(...p);return p.map(v=>v/h);};
const diff=(a,b)=>a.map((v,k)=>v-b[k]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
const rotate=(a,b,t)=>a.map((v,k)=>v*Math.cos(t)+b[k]*Math.sin(t));
const blend=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const vec=p=>new Vec3(...p);

// Allow the top, inside edges of adjacent cars to close up in a banked valley.
export const carSpacing=2.31;
export function buildTrack(wooden){
    const knots=wooden?timber:steel,n=1536;
    const samples=Array.from({length:n+1},(_,i)=>({p:point(knots,knots.length*i/n),s:0,t:0}));
    for(let i=1;i<=n;i++)samples[i].s=samples[i-1].s+Math.hypot(...diff(samples[i].p,samples[i-1].p));
    const length=samples[n].s;
    function interval(key,d){
        let lo=0,hi=n;
        while(hi-lo>1){
            const m=(lo+hi)>>1;
            if(samples[m][key]<=d)lo=m;else hi=m;
        }
        const a=samples[lo],b=samples[hi];
        return [a,b,(d-a[key])/(b[key]-a[key])];
    }
    function at(s){
        const [a,b,f]=interval("s",wrap(s,length));
        return mix(a.p,b.p,f);
    }
    function axis(s){return unit(diff(at(s+.52),at(s-.52)));}
    const peak=samples.reduce((best,q)=>q.p[1]>best.p[1]?q:best);
    for(const q of samples){
        const s=q.s,forward=axis(s),side=unit(cross(forward,[0,1,0]));
        const curvature=diff(axis(s+.8),axis(s-.8)).map(c=>c/1.6);
        const turn=dot(curvature,side);
        const gravity=Math.sqrt(3.55**2+17.6*(peak.p[1]-q.p[1]));
        const lift=s<peak.s?3.55:gravity;
        const limit=Math.sqrt(13/Math.max(.001,Math.hypot(...curvature)));
        q.speed=Math.min(lift,limit,Math.sqrt(4.4*s),Math.sqrt(9*(length-s)));
        q.lean=clamp(Math.atan(turn*q.speed*q.speed/9.81)*.73,-.44,.44)*blend((length-s-10)/6);
    }
    // Coast, then brake into tighter turns instead of a velocity snap at a knot.
    for(let i=n-1;i>=0;i--){
        const q=samples[i],next=samples[i+1];
        q.speed=Math.min(q.speed,Math.sqrt(next.speed**2+8*(next.s-q.s)));
    }
    for(let i=1;i<=n;i++){
        const q=samples[i],prev=samples[i-1];
        q.speed=Math.min(q.speed,Math.sqrt(prev.speed**2+14*(q.s-prev.s)));
        q.t=prev.t+2*(q.s-prev.s)/(q.speed+prev.speed);
    }
    function lean(s){
        const [a,b,f]=interval("s",wrap(s,length));
        return a.lean+(b.lean-a.lean)*f;
    }
    function frame(s){
        const forward=axis(s),across=unit(cross(forward,[0,1,0])),vertical=cross(across,forward);
        const bank=(lean(s-2)*.1+lean(s-1)*.24+lean(s)*.32+lean(s+1)*.24+lean(s+2)*.1);
        const up=rotate(vertical,across,bank),side=rotate(across,vertical,-bank);
        const p=at(s);
        return {p,forward,side,up,bank,offset:(z,y=0)=>p.map((c,k)=>c+side[k]*z+up[k]*y)};
    }
    const seconds=samples[n].t;
    function distance(t){
        if(t<=0)return 0;
        if(t>=seconds)return length;
        const [a,b,f]=interval("t",t);
        return a.s+(b.t-a.t)*f*(a.speed+.5*(b.speed-a.speed)*f);
    }

    // Orient model +X along the actual velocity and +Y along the banking
    // normal. Applying pitch as a world Euler angle used to reverse it when
    // the train turned back on itself, throwing the camera through the rails.
    const frames=samples.map(q=>{
        const f=frame(q.s),m=new Mat4();
        m.set([ ...f.forward,0, ...f.up,0, ...f.side,0, 0,0,0,1 ]);
        return {position:vec(f.offset(0,.15)),orientation:new Quat().setFromMat4(m)};
    });
    const pos=new Vec3(),rot=new Quat();
    function move(cars,time){
        const lead=distance(time);
        for(let i=0;i<cars.length;i++){
            const [a,b,f]=interval("s",wrap(lead-i*carSpacing,length));
            const j=a.index;
            pos.lerp(frames[j].position,frames[j+1].position,f);
            rot.slerp(frames[j].orientation,frames[j+1].orientation,f);
            cars[i].setLocalPosition(pos);
            cars[i].setLocalRotation(rot);
        }
    }
    for(let i=0;i<=n;i++)samples[i].index=i;
    move.seconds=seconds;
    return {length,seconds,frame,distance,move};
}
