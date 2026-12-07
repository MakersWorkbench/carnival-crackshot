// The two sports booths. Ski Slopes plays in skee-ball.mjs and ski-slopes.js; Hoopin' plays here and in hoopin.js.
import H from "./hoop-layout.json" with {type:"json"};
export const SPORTS = {
    ski:{title:"Ski Slopes",x:8.65,balls:9}, // alleys and play: skee-layout.json, skee-ball.mjs, ski-slopes.js
    hoops:{title:"Hoopin'",x:-7.10,balls:H.ball.count,stations:H.hoops}
};
export const SPORTS_Z=17.7;
export const HOOPS=H;
// Hoopin' is a one-minute shootout, 100 a basket: 8 baskets wins 10 tickets and the arena lizard, 5 wins 4 and a
// basketball plush (stats.mjs ticketsFor). 2026-12-07: was three shots, one in wins.
export const HOOP_ROUND=60;
export const sportsPrize=(id,score)=> id==="ski"
    ? score>=360?"Abominable snowman":score>=270?"Snowman plush":score>=200?"Snowy mountain plush":""
    : score>=800?"Team mascot plush (Gecko or Opossum)":score>=500?"Basketball plush":"";

// Hoopin': aim, hold, meter.
//   - The reticle's height on the backboard sets the arc and its side-to-side position sets the direction.
//   - Holding LMB runs the shot meter; where it is when you let go sets the release speed.
// The ball is a size 7 (r .12) and the rim is a carnival 16 in at 3.2 m, so a clean swish needs a good release.
const G=9.8, R=H.ball.r, RIM=H.rim, BOARD=H.board, RAMP=H.ramp, WALLS=H.walls;
const clamp01=v=>Math.max(0,Math.min(1,v));
export const STEP=1/240;
export const hoopAngle=arc=>(H.arc[0]+(H.arc[1]-H.arc[0])*clamp01(arc))*Math.PI/180;
export const hoopSpeed=power=>H.speed[0]+(H.speed[1]-H.speed[0])*clamp01(power);
export const releasePoint=lane=>({x:lane+H.release.x,y:H.release.y,z:H.release.z});
export const rampY=z=>RAMP.y0+(Math.max(RAMP.z0,Math.min(RAMP.z1,z))-RAMP.z0)*(RAMP.y1-RAMP.y0)/(RAMP.z1-RAMP.z0);
const RAMP_A=Math.atan2(RAMP.y1-RAMP.y0,RAMP.z1-RAMP.z0);

// lane: the hoop's x. aimX: the booth x the reticle is on at the rim's depth. arc and power: 0..1.
export function launch(lane,aimX,arc,power){
    const p=releasePoint(lane), dx=aimX-p.x, dz=RIM.z-p.z, len=Math.hypot(dx,dz);
    const angle=hoopAngle(arc), speed=hoopSpeed(power), flat=speed*Math.cos(angle);
    return {lane,x:p.x,y:p.y,z:p.z,vx:flat*dx/len,vy:speed*Math.sin(angle),vz:flat*dz/len,ux:dx/len,uz:dz/len,
        power,arc,phase:"flight",age:0,points:0,decided:false,made:false,rim:0,board:0,cross:null,call:"",hit:null,netKick:0};
}
// What the player hears about the shot: makes by how they went in, misses by which way they missed.
function hoopCall(b,made){
    if(made)return b.rim>1?"Rattled in!":b.rim?"In off the rim!":b.board?"Bank shot!":"Swish!";
    if(!b.cross)return b.rim?"Off the rim":b.board?"Off the board":"Airball · short";
    if(b.board&&!b.rim)return "Long · off the board";
    const along=b.cross.dx*b.ux+b.cross.dz*b.uz, right=-b.cross.dx*b.uz+b.cross.dz*b.ux;
    const side=Math.abs(right)>Math.abs(along)?(right>0?"Left":"Right"):along<0?"Short":"Long";
    return b.rim?"Rim out · "+side.toLowerCase():side;
}
function hit(b,type,speed){
    if(speed<.25)return;
    if(!b.hit||speed>b.hit.speed)b.hit={type,speed,vel:Math.min(1,speed/7)};
}
function decide(b,made){
    if(b.decided)return;
    b.decided=true;b.made=made;b.points=made?100:0;b.call=hoopCall(b,made);
}
function contacts(b){
    // The acrylic backboard: its face, then its edges as a thin slab.
    const bx=b.x-b.lane;
    if(b.vz>0 && b.z+R>=BOARD.z && b.z<BOARD.z+BOARD.thick && Math.abs(bx)<BOARD.half && b.y>BOARD.low-R*.5 && b.y<BOARD.high+R*.5){
        hit(b,"board",b.vz);
        b.z=BOARD.z-R;b.vz*=-.9;b.vx*=.95;b.board++;
    }
    // The rim: a torus. An over-inflated carnival ball comes off it lively.
    const dx=b.x-b.lane, dz=b.z-RIM.z, flat=Math.hypot(dx,dz)||1e-6;
    const qx=b.lane+dx/flat*RIM.r, qz=RIM.z+dz/flat*RIM.r;
    let nx=b.x-qx, ny=b.y-RIM.y, nz=b.z-qz;
    const d=Math.hypot(nx,ny,nz), reach=R+RIM.tube;
    if(d<reach && d>1e-6){
        nx/=d;ny/=d;nz/=d;
        const vn=b.vx*nx+b.vy*ny+b.vz*nz;
        if(vn<0){
            b.vx=(b.vx-vn*nx)*.88-.66*vn*nx;b.vy=(b.vy-vn*ny)*.88-.66*vn*ny;b.vz=(b.vz-vn*nz)*.88-.66*vn*nz;
            hit(b,"rim",-vn);if(-vn>.35)b.rim++;
        }
        b.x=qx+nx*reach;b.y=RIM.y+ny*reach;b.z=qz+nz*reach;
    }
    // The bracket that holds the rim off the board.
    if(Math.abs(dx)<.06 && b.z>RIM.z+RIM.r && b.z<BOARD.z && Math.abs(b.y-RIM.y)<R+.02 && b.vy<0){
        b.y=RIM.y+R+.02;b.vy*=-.4;hit(b,"rim",1);b.rim++;
    }
}
// Walls, the back wall and the netted return ramp that carries every ball back to the counter trough.
function court(b){
    if(Math.abs(b.x)>WALLS.half-R){const s=Math.abs(b.vx);b.x=Math.sign(b.x)*(WALLS.half-R);b.vx*=-.5;hit(b,"wall",s);}
    if(b.z>WALLS.back-R){const s=b.vz;b.z=WALLS.back-R;b.vz*=-.45;hit(b,"wall",s);}
    if(b.z<RAMP.z0 && b.vz<0 && b.phase==="flight"){b.z=RAMP.z0;b.vz*=-.3;}
    const floor=rampY(b.z)+R;
    if(b.y<floor){
        // Bounce off the sagging net (normal tilted back up the slope), then roll down it.
        const ny=Math.cos(RAMP_A), nz=-Math.sin(RAMP_A), vn=b.vy*ny+b.vz*nz;
        b.y=floor;
        if(vn<0){
            hit(b,"ramp",-vn);
            const e=-vn>1.2?.32:0;
            b.vy-=(1+e)*vn*ny;b.vz-=(1+e)*vn*nz;b.vx*=.8;b.vz*=.85;
        }
        if(b.phase==="flight"){b.phase="return";decide(b,false);}
    }
}
// Advance one fixed step. Returns true once the ball is back in the counter trough.
export function stepBall(b,dt=STEP){
    if(b.phase==="done")return true;
    b.age+=dt;b.hit=null;
    if(b.phase==="return" && b.y<=rampY(b.z)+R+.002){
        // Rolling down the ramp net: gravity along it, a little drag from the mesh.
        const a=G*Math.sin(RAMP_A)*5/7;
        b.vz-=a*Math.cos(RAMP_A)*dt;b.vy=0;
        const k=Math.max(0,1-.6*dt);b.vx*=k;
        b.x+=b.vx*dt;b.z+=b.vz*dt;b.y=rampY(b.z)+R;
        if(Math.abs(b.x)>WALLS.half-R){b.x=Math.sign(b.x)*(WALLS.half-R);b.vx*=-.4;}
        if(b.z<=RAMP.z0){b.z=RAMP.z0;b.phase="done";decide(b,b.made);return true;}
        return false;
    }
    const oldY=b.y;
    b.vy-=G*dt;
    // The net slows a made ball and guides it straight down.
    const inNet=b.made && b.y<RIM.y && b.y>RIM.y-H.net.length-R && Math.hypot(b.x-b.lane,b.z-RIM.z)<RIM.r+.05;
    if(inNet){
        const k=Math.max(0,1-9*dt);b.vx*=k;b.vz*=k;b.vy*=Math.max(0,1-3*dt);
        b.vx+=(b.lane-b.x)*30*dt;b.vz+=(RIM.z-b.z)*30*dt;b.netKick=Math.max(b.netKick,1);
    }
    b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
    if(b.phase==="flight"){
        contacts(b);
        // Where it first comes down through the rim's height says which way a miss went...
        if(oldY>=RIM.y && b.y<RIM.y){const dx=b.x-b.lane,dz=b.z-RIM.z;if(Math.hypot(dx,dz)>=RIM.r)b.cross??={dx,dz};}
        // ...and it only counts once the whole ball is through the ring, so a rattle can still pop out.
        const through=RIM.y-R*.9;
        if(!b.decided && oldY>=through && b.y<through && Math.hypot(b.x-b.lane,b.z-RIM.z)<RIM.r-.02)decide(b,true);
        // Well below the rim and still falling: that's a miss, even before it reaches the ramp.
        if(!b.decided && b.vy<0 && b.y<RIM.y-.45)decide(b,false);
    }
    court(b);
    return b.age>8;
}
// Run a shot until it is decided (tests, tuning and the meter's green window).
export function shootHoop(lane,aimX,arc,power,full=false){
    const b=launch(lane,aimX,arc,power);
    for(let i=0;i<8/STEP;i++){if(stepBall(b)||(!full&&b.decided))break;}
    return b;
}
// The green window: the run of meter powers that score for this aim, sampled every 0.5%.
// Hard shots can bank in off the springy board too, but the meter shows the clean run: the one
// with the most swishes. Returns [low, high], or null when nothing goes in from here.
export function greenWindow(lane,aimX,arc){
    let best=null,start=null,clean=0;
    for(let i=0;i<=200;i++){
        const p=i/200, b=i<200?shootHoop(lane,aimX,arc,p):null, made=!!b?.made;
        if(made){if(start===null){start=p;clean=0;}if(!b.board)clean+=b.rim?1:2;}
        else if(start!==null){
            const run=[start,p-.005,clean];
            if(!best||run[2]>best[2]||run[2]===best[2]&&run[1]-run[0]>best[1]-best[0])best=run;
            start=null;
        }
    }
    return best&&[best[0],best[1]];
}
