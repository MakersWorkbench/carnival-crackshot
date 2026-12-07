// Ski Slopes: a 13 ft Skee-Ball alley. The ball rolls up a polished, gently rising lane,
// leaves the ball-hop, and lands on a 35° target board. On the board it hits raised ring
// walls and drops into cups.
// The same skee-layout.json drives the Blender build, so the walls the ball hits are the
// ones the player sees.
// Coordinates are local to the booth: x is sideways (world x), y is up, and z (s in the
// layout) runs from the booth front into the booth.
// Scoring is the traditional layout:
//   - The bottom gutter pays 10.
//   - A ball that lands inside the big ring and misses the cups rolls down into the 20 hole.
//   - The raised cups pay 30, 40 and 50, and the corner cups pay 100.
//   - A ball that doesn't clear the hop rolls back and scores nothing.
import L from "./skee-layout.json" with {type:"json"};
export const SKEE=L;
const G=9.8, R=L.ball.r, T=L.wall/2, B=L.board, LN=L.lane, HOP=L.hop;
const TH=B.tilt*Math.PI/180, SIN=Math.sin(TH), COS=Math.cos(TH);
// Backstop: its face normal tips (tilt - backLean) degrees up off the board; 0 lean is plumb.
const BACK=(B.tilt-(B.backLean??0))*Math.PI/180, BACK_S=Math.sin(BACK), BACK_C=Math.cos(BACK);
const HOP_A=Math.atan2(HOP.rise,HOP.run);
const laneTop=z=>LN.y0+(Math.min(z,LN.end)-LN.start)*LN.slope;
const HOP_TOP=laneTop(LN.end)+HOP.rise, HOP_END=LN.end+HOP.run;
const BIG=L.rings.find(r=>r.kind==="ring");
// Rolling on the slope: a solid ball rolls down at 5/7 of the sliding rate.
const LANE_DECEL=G*Math.sin(Math.atan(LN.slope))*5/7, LANE_DRAG=.07, HOP_DECEL=G*Math.sin(HOP_A)*5/7;
export const STEP=1/600;

// The push sets the roll speed. The whole meter is in play: only the faintest push (under about .06)
// fails to clear the hop, then 10, 20, 30, 40 and 50 each take a fifth of the meter in order, with a
// few backstop bounces at the very top. 2026-12-07: widened from 1.15+4.6p (half the meter dead or
// slamming), then retuned to 2.25+2.25p for the taller hop (4.3 in, was 3).
export const rollSpeed=power=>2.25+2.25*Math.max(0,Math.min(1,power));

// lane: alley centre (booth x). u: where the ball sits across the lane when it's let go.
// slope: the push's screen-x per unit forward (+ = right; screen right is world -x).
export function launchSkee(lane,u,power,slope=0){
    const vz=rollSpeed(power), side=Math.max(-.9,Math.min(.9,slope));
    const x=lane+Math.max(-(LN.half-R),Math.min(LN.half-R,u));
    return {lane,x,y:laneTop(LN.start)+R,z:LN.start,vx:(-side*vz*.24)||0,vy:0,vz,power,
        phase:"lane",age:0,points:0,call:"",hit:null,hits:0,where:null};
}

// Board frame helpers.
function toBoard(b){
    const px=b.x-b.lane, py=b.y-B.y0, pz=b.z-B.s0;
    return {u:px,v:py*SIN+pz*COS,w:py*COS-pz*SIN};
}
function fromBoard(b,u,v,w){
    b.x=b.lane+u;b.y=B.y0+v*SIN+w*COS;b.z=B.s0+v*COS-w*SIN;
}
// The 3D direction of a board-frame vector (u, v, w).
const dir=(du,dv,dw)=>[du,dv*SIN+dw*COS,dv*COS-dw*SIN];
function bounce(b,d,e,friction=1){
    const vn=b.vx*d[0]+b.vy*d[1]+b.vz*d[2];
    if(vn>=0)return 0;
    // Split into normal and tangential parts: the normal part rebounds, the tangential part loses some speed.
    const nx=vn*d[0],ny=vn*d[1],nz=vn*d[2];
    b.vx=(b.vx-nx)*friction-e*nx;b.vy=(b.vy-ny)*friction-e*ny;b.vz=(b.vz-nz)*friction-e*nz;
    return -vn;
}
function hit(b,type,speed){
    if(speed<.12)return;
    if(!b.hit||speed>b.hit.speed)b.hit={type,speed,vel:Math.min(1,speed/4)};
}
function finish(b,points,call){
    b.phase="done";b.points=points;b.call=call;
}
// Ring and cup walls are thin bands cut flat on top: the same height all the way round.
export const wallHeight=ring=>ring.h;
// The cup, hole or gutter a ball has come to rest in, by where it is on the board.
function region(p){
    if(Math.hypot(p.u-BIG.u,p.v-BIG.v)<BIG.r)return 20;
    return 10;
}

function stepFree(b,dt){
    b.vy-=G*dt;
    let p=toBoard(b);
    const onBoard=p.w<R+.004 && p.v>=B.gutter && p.v<=B.length;
    if(onBoard){
        // While rolling on the board, cancel 2/7 of gravity down the slope (rolling inertia),
        // and lose a little to rolling resistance.
        const a=G*SIN*2/7;b.vy+=a*SIN*dt;b.vz+=a*COS*dt;
        const k=Math.max(0,1-.35*dt);b.vx*=k;b.vy*=k;b.vz*=k;
    }
    // A real ball is never balanced on a wall or a rim: one that stalls rolls off to the side.
    // Alternate sides so a ball wedged against one wall tries the other way next.
    if(p.w<.2 && Math.hypot(b.vx,b.vy,b.vz)<.04){
        b.nudges=(b.nudges||0)+1;
        const first=Math.sign(p.u)||((Math.round(b.power*997)&1)?1:-1);
        // Against a side wall (the back corners behind the 100 cups) the only way out is toward the middle.
        const walled=Math.abs(p.u)>B.half-R-.01;
        b.vx+=(walled?-first:b.nudges&1?first:-first)*.18;
    }
    b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
    p=toBoard(b);
    // Gutter along the bottom edge: anything that falls in pays 10.
    if(p.v<B.gutter && p.w<R+.01 || b.y<B.y0-.2){finish(b,10,"10");return;}
    // The board itself.
    if(p.w<R && p.v>=B.gutter){
        // A landing loses some speed along the board; a ball already rolling on it doesn't
        // (rolling resistance is handled above).
        const n=dir(0,0,1), vn=-(b.vx*n[0]+b.vy*n[1]+b.vz*n[2]);
        const s=bounce(b,n,vn>.3?.26:0,vn>.3?.9:1);
        hit(b,"board",s);
        p.w=R;fromBoard(b,p.u,p.v,p.w);
    }
    // Cage sides (the U backstop), the top backstop and the cage roof.
    const half=b.z<B.s0?LN.half+.04:B.half;
    if(Math.abs(p.u)>half-R){
        const s=bounce(b,[-Math.sign(p.u),0,0],.42,.96);hit(b,"side",s);
        p.u=Math.sign(p.u)*(half-R);fromBoard(b,p.u,p.v,p.w);
    }
    // The backstop rises from the board's top edge a few inches behind the back cups. Square to the
    // board it leaned over the cups; plumb it threw balls back off the board. Its top leans backLean
    // degrees toward the player, so a ball that hits it is sent down onto the rings.
    if((B.length-p.v)*BACK_C+p.w*BACK_S<R){
        const s=bounce(b,dir(0,-BACK_C,BACK_S),.2,.8);hit(b,"backstop",s);
        p.v=B.length-(R-p.w*BACK_S)/BACK_C;fromBoard(b,p.u,p.v,p.w);
    }
    if(p.w>B.cage-R){
        const s=bounce(b,dir(0,0,-1),.3,.9);hit(b,"cage",s);
        p.w=B.cage-R;fromBoard(b,p.u,p.v,p.w);
    }
    // Corner deflectors: padded blocks across the back corners, from the side wall to the backstop,
    // so a ball that drops behind a 100 cup is steered back toward the middle instead of wedging there.
    const k=B.corner;
    if(k){
        const su=Math.sign(p.u)||1, du=k.v1-k.v0, dl=k.u0-k.u1, len=Math.hypot(du,dl);
        const nu=-du/len, nv=-dl/len;                       // unit normal, pointing toward the middle and down the board
        const d=(Math.abs(p.u)-k.u0)*nu+(p.v-k.v0)*nv;
        if(d<R && p.v>k.v0-R){
            const s=bounce(b,dir(su*nu,nv,0),.26,.9);hit(b,"backstop",s);
            p.u+=su*nu*(R-d);p.v+=nv*(R-d);fromBoard(b,p.u,p.v,p.w);
        }
    }
    // Ring and cup walls: thin cylinders standing up from the board.
    for(const ring of L.rings){
        const du=p.u-ring.u, dv=p.v-ring.v, rho=Math.hypot(du,dv)||1e-6, ru=du/rho, rv=dv/rho;
        const h=wallHeight(ring);
        if(p.w<h){
            if(Math.abs(rho-ring.r)<R+T){
                const inside=rho<ring.r, target=inside?ring.r-R-T:ring.r+R+T;
                p.u=ring.u+ru*target;p.v=ring.v+rv*target;fromBoard(b,p.u,p.v,p.w);
                const d=inside?dir(-ru,-rv,0):dir(ru,rv,0), vn=-(b.vx*d[0]+b.vy*d[1]+b.vz*d[2]);
                const s=bounce(b,d,vn>.3?.35:0,vn>.3?.92:1);hit(b,"ring",s);
            }
        }else{
            // The flat-cut top edge of the wall.
            const er=rho-ring.r, ew=p.w-h, d=Math.hypot(er,ew);
            if(d<R+T && d>1e-6){
                const nu=ru*er/d, nv=rv*er/d, nw=ew/d, push=R+T-d;
                p.u+=nu*push;p.v+=nv*push;p.w+=nw*push;fromBoard(b,p.u,p.v,p.w);
                // A knock off the edge loses speed; a ball resting against it rolls along freely.
                const d3=dir(nu,nv,nw), vn=-(b.vx*d3[0]+b.vy*d3[1]+b.vz*d3[2]);
                const s=bounce(b,d3,vn>.3?.22:0,vn>.3?.9:1);hit(b,"rim",s);
            }
        }
        // A ball that reaches the board inside a cup drops through its hole.
        if(ring.kind==="cup" && rho<ring.r-T && p.w<R+.006){finish(b,ring.points,String(ring.points));return;}
    }
    for(const hole of L.holes){
        if(p.w<R+.006 && Math.hypot(p.u-hole.u,p.v-hole.v)<hole.r){finish(b,hole.points,String(hole.points));return;}
    }
    if(b.age>6)finish(b,region(p),String(region(p)));
}

// Advance one fixed step. Returns true once the ball has scored, or rolled back.
export function stepSkee(b,dt=STEP){
    if(b.phase==="done")return true;
    b.age+=dt;b.hit=null;
    if(b.phase==="lane"||b.phase==="back"){
        const dirz=Math.sign(b.vz)||1;
        b.vz-=(LANE_DECEL+LANE_DRAG*dirz)*dt;
        if(b.phase==="lane"&&b.vz<=0){b.phase="back";b.vz=Math.min(b.vz,-.01);}
        b.x+=b.vx*dt;b.z+=b.vz*dt;
        const lim=LN.half-R;
        if(Math.abs(b.x-b.lane)>lim){
            const s=Math.abs(b.vx);b.vx*=-.45;b.vz*=.97;b.x=b.lane+Math.sign(b.x-b.lane)*lim;hit(b,"rail",s);
        }
        b.y=laneTop(b.z)+R;
        if(b.phase==="back"&&b.z<=LN.start){b.z=LN.start;finish(b,0,"Too soft");return true;}
        if(b.phase==="lane"&&b.z>=LN.end){b.phase="hop";b.sp=b.vz*.97;hit(b,"hop",b.vz*.5);}
        return false;
    }
    if(b.phase==="hop"){
        b.sp-=HOP_DECEL*dt;
        if(b.sp<=0){b.phase="back";b.vz=-.02;b.z=Math.min(b.z,LN.end-.001);return false;}
        b.vz=b.sp*Math.cos(HOP_A);
        b.z+=b.vz*dt;b.x+=b.vx*dt;
        b.y=laneTop(LN.end)+(Math.min(b.z,HOP_END)-LN.end)*Math.tan(HOP_A)+R;
        if(b.z>=HOP_END){b.phase="free";b.vy=b.sp*Math.sin(HOP_A);b.vz=b.sp*Math.cos(HOP_A);}
        return false;
    }
    stepFree(b,dt);
    return b.phase==="done";
}

// Run a roll to the end (tests and tuning).
export function rollSkee(lane,u,power,slope=0){
    const b=launchSkee(lane,u,power,slope);
    for(let i=0;i<12/STEP;i++)if(stepSkee(b))return b;
    return b;
}
export {HOP_TOP,HOP_END};
