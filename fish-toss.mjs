// Something's Fishy: ping-pong balls lobbed at a tiered field of 169 glass bowls.
// Pure maths (no PlayCanvas) so tests can run it. Coordinates are booth-local: x across, y up, z toward the aisle.
// The same fish-layout.json drives the Blender build, so the colliders match the glass the player sees.
import L from "./fish-layout.json" with {type:"json"};

export const LAYOUT=L;
const G=9.81, DRAG=.12;                 // a ping-pong ball is light: air drag noticeably softens the lob
const P=L.pitch, N=L.half, CZ=L.centerZ, R=L.ballRadius;
const RIM_H=L.rimHeight, RIM_R=L.rimRadius, TUBE=L.rimTube, WATER=L.waterHeight;
const PROFILE=L.profile, TOP=PROFILE[PROFILE.length-1][0];
const BELLY=Math.max(...PROFILE.map(p=>p[1]));
const SUB=1/240;

/** Height of the bowl bottoms on row j (j=-N is the back row, j=N the front). With rise 0 the platform is level. */
export const baseY=j=>L.deckY+(N-j)*L.rise;
export const bowlKey=(i,j)=>(i+N)*(2*N+1)+(j+N);
export const bowlAt=key=>{const i=Math.floor(key/(2*N+1))-N, j=key%(2*N+1)-N;return {i,j,x:i*P,z:CZ+j*P,y:baseY(j)};};
export const BOWLS=(2*N+1)**2;

/** Outer radius of the glass at height h above its base. */
export function outerRadius(h){
    if(h<=0)return PROFILE[0][1];
    for(let k=1;k<PROFILE.length;k++){
        const [h0,r0]=PROFILE[k-1],[h1,r1]=PROFILE[k];
        if(h<=h1)return r0+(r1-r0)*(h-h0)/(h1-h0);
    }
    return PROFILE[PROFILE.length-1][1];
}
/** Inner radius: the glass wall is L.glass thick, closing to the rim's inner edge at the lip. */
export const innerRadius=h=>h>=RIM_H-TUBE?RIM_R-TUBE:Math.max(RIM_R-TUBE,outerRadius(h)-L.glass);

/** What a ball lands on at (x,z) when nothing else is in the way: the bowl island, the counter, or the deck. */
export function groundAt(x,z){
    if(Math.abs(x)<=L.islandHalf&&Math.abs(z-CZ)<=L.islandHalf){
        const j=Math.max(-N,Math.min(N,Math.round((z-CZ)/P)));
        return baseY(j);
    }
    if(z>=L.counter.z0&&z<=L.counter.z1&&Math.abs(x)<4.8)return L.counter.top;
    return L.floorY;
}
const surfaceAt=(x,z)=>Math.abs(x)<=L.islandHalf&&Math.abs(z-CZ)<=L.islandHalf?"island":z>=L.counter.z0&&z<=L.counter.z1?"counter":"floor";

/** The stairs and landing in front of the counter (as at Bottle Wrangler), in world space for the booth at (bx, bz) turned 180°. */
export function fishPlatformHeight(x,z,bx=-17.65,bz=21.5){
    const p=L.platform;
    if(Math.abs(x-bx)>p.width/2)return 0;
    const distance=bz-p.front-z, top=p.steps*p.rise, run=(p.steps-1)*p.tread+p.tread*.9;
    if(distance<=p.landingDepth)return distance<0?0:top;
    if(distance>=p.landingDepth+run)return 0;
    const u=(distance-p.landingDepth)/run;
    return top*(1-u*u*(3-2*u)*.25-u*.75);
}

/** Where a sight line from (o) along (d) first meets the rims of the field (or the floor beyond it). */
export function aimPoint(o,d){
    let x=o.x,y=o.y,z=o.z;
    const len=Math.hypot(d.x,d.y,d.z)||1, sx=d.x/len*.02, sy=d.y/len*.02, sz=d.z/len*.02;
    for(let k=0;k<700;k++){
        x+=sx;y+=sy;z+=sz;
        const onIsland=Math.abs(x)<=L.islandHalf&&Math.abs(z-CZ)<=L.islandHalf;
        const surface=onIsland?groundAt(x,z)+TOP:groundAt(x,z)+R;
        if(y<=surface)return {x,y:surface,z};
    }
    return {x,y,z};
}

function fly(sx,sy,sz,vx,vy,vz,T){
    let x=sx,y=sy,z=sz;
    for(let t=0;t<T-1e-9;t+=SUB){
        const dt=Math.min(SUB,T-t), s=Math.hypot(vx,vy,vz), k=1-DRAG*s*dt;
        vx*=k;vy=vy*k-G*dt;vz*=k;x+=vx*dt;y+=vy*dt;z+=vz*dt;
    }
    return {x,y,z};
}
/** Launch velocity that carries a drag-slowed ball from s to t in T seconds (shooting method, a few passes). */
export function solveLaunch(s,t,T){
    let vx=(t.x-s.x)/T, vy=(t.y-s.y)/T+G*T/2, vz=(t.z-s.z)/T;
    for(let it=0;it<6;it++){
        const p=fly(s.x,s.y,s.z,vx,vy,vz,T);
        vx+=(t.x-p.x)/T;vy+=(t.y-p.y)/T;vz+=(t.z-p.z)/T;
    }
    return {vx,vy,vz};
}
const gauss=rng=>{let s=0;for(let k=0;k<4;k++)s+=rng();return (s-2)*1.732;};

/**
 * A round's worth of balls. onEvent(type, info) reports contacts for sound:
 * rim, glass, wood (island, counter), floor, ball, plop (caught in water; info.scored), wall.
 */
export function createToss({rng=Math.random,onEvent=()=>{}}={}){
    const balls=[], occupied=new Set();
    let lastNoise=0, clock=0;
    function noise(type,info){
        // Never more than one contact noise per 15 ms per kind of contact, so a rattling ball doesn't buzz.
        const k=type+(info?.surface||"");
        if(clock-(lastNoise[k]||-1)<.015)return;
        lastNoise[k]=clock;onEvent(type,info);
    }
    lastNoise={};
    /** Throw from s toward an aimed point. power 0..1: .5 lands on the aim, less falls short, more carries long. */
    function throwBall(s,target,power,{wobble=true}={}){
        const tx=Math.max(-4.3,Math.min(4.3,target.x)), tz=Math.max(-3,Math.min(3.15,target.z));
        const dist=Math.hypot(tx-s.x,tz-s.z);
        const T=.5+.11*dist;
        const v=solveLaunch(s,{x:tx,y:target.y,z:tz},T);
        // Reach: the meter's sweet spot is the middle. The hand is never perfect: a little speed and line scatter every throw.
        const reach=.9+.2*power;
        const speed=wobble?1+.012*gauss(rng):1, yaw=wobble?.005*gauss(rng):0;
        const c=Math.cos(yaw), sn=Math.sin(yaw);
        const hx=(v.vx*c-v.vz*sn)*reach*speed, hz=(v.vx*sn+v.vz*c)*reach*speed;
        const b={x:s.x,y:s.y,z:s.z,vx:hx,vy:v.vy*(wobble?1+.008*gauss(rng):1),vz:hz,state:"flying",age:0,still:0,inBowl:-1,bowl:-1,scored:false,id:balls.length};
        balls.push(b);return b;
    }
    function bounce(b,nx,ny,nz,e,mu){
        const vn=b.vx*nx+b.vy*ny+b.vz*nz;
        if(vn>=0)return 0;
        const tx=b.vx-vn*nx, ty=b.vy-vn*ny, tz=b.vz-vn*nz;
        b.vx=tx*mu-e*vn*nx;b.vy=ty*mu-e*vn*ny;b.vz=tz*mu-e*vn*nz;
        return -vn;
    }
    function catchBall(b,key,i,j){
        const bowl=bowlAt(key);
        b.state="caught";b.bowl=key;b.vx=b.vy=b.vz=0;
        const lim=Math.max(0,innerRadius(WATER)-R-.002), dx=b.x-bowl.x, dz=b.z-bowl.z, d=Math.hypot(dx,dz);
        if(d>lim){b.x=bowl.x+dx/d*lim;b.z=bowl.z+dz/d*lim;}
        b.y=bowl.y+WATER+R*.55;
        b.scored=!occupied.has(key);
        if(b.scored)occupied.add(key);
        onEvent("plop",{scored:b.scored,key,i,j,x:b.x,y:bowl.y+WATER,z:b.z,ball:b});
    }
    function bowls(b,oldY){
        const ci=Math.round(b.x/P), cj=Math.round((b.z-CZ)/P);
        if(Math.abs(b.x)>L.islandHalf+.1||Math.abs(b.z-CZ)>L.islandHalf+.1)return;
        for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
            const i=ci+di, j=cj+dj;
            if(Math.abs(i)>N||Math.abs(j)>N)continue;
            const key=bowlKey(i,j), bx=i*P, bz=CZ+j*P, by=baseY(j);
            const dx=b.x-bx, dz=b.z-bz, h=b.y-by, d=Math.hypot(dx,dz);
            if(d>BELLY+R+.004||h>TOP+R+.01||h<-R)continue;
            const ux=d>1e-7?dx/d:1, uz=d>1e-7?dz/d:0;
            // Rolled lip: a torus round the mouth. Balls that clip it hop off sideways — often into the next bowl.
            const q=d-RIM_R, w=h-RIM_H, dist=Math.hypot(q,w);
            if(dist<TUBE+R){
                const nr=dist>1e-7?q/dist:0, ny=dist>1e-7?w/dist:1, nd=RIM_R+nr*(TUBE+R);
                b.x=bx+ux*nd;b.z=bz+uz*nd;b.y=by+RIM_H+ny*(TUBE+R);
                // A hair of randomness: no ball ever balances on a rim.
                const jx=(rng()-.5)*.06, jz=(rng()-.5)*.06;
                const s=bounce(b,ux*nr+jx,ny,uz*nr+jz,.72,.96);
                if(s>.08)noise("rim",{vel:Math.min(1.2,s/4)});
                continue;
            }
            if(b.inBowl===key){
                if(h>RIM_H){b.inBowl=-1;continue;}       // bounced back out of the mouth
                if(h-R<=WATER){catchBall(b,key,i,j);return;}
                const lim=innerRadius(h)-R;
                if(d>lim){b.x=bx+ux*lim;b.z=bz+uz*lim;const s=bounce(b,-ux,0,-uz,.55,.97);if(s>.1)noise("glass",{vel:Math.min(1,s/3),inside:true});}
                continue;
            }
            // Dropping through the mouth: the ball is now inside this bowl.
            if(oldY-by>=RIM_H&&h<RIM_H&&d<RIM_R-TUBE){b.inBowl=key;continue;}
            // Outside of the glass: a slanted wall from the foot to the lip.
            // (Only for a ball outside the glass: one over the open mouth is falling in, not hitting the wall.)
            if(h>=0&&h<=TOP&&d>=RIM_R){
                const ro=outerRadius(h);
                if(d<ro+R){
                    const slope=(outerRadius(h+.004)-outerRadius(h-.004))/.008;   // dr/dh
                    const nl=Math.hypot(1,slope), nr=1/nl, ny=-slope/nl;
                    b.x=bx+ux*(ro+R);b.z=bz+uz*(ro+R);
                    const s=bounce(b,ux*nr,ny,uz*nr,.6,.97);
                    if(s>.1)noise("glass",{vel:Math.min(1,s/3)});
                }
            }
        }
    }
    function ground(b,ox,oy,oz,dt){
        const g=groundAt(b.x,b.z);
        if(b.y-R<g){
            const g0=groundAt(ox,oz);
            if(g-g0>.004&&oy-R<g-.002){
                // Ran into a riser (an island step, the island skirt or the counter's inside face): bounce off it.
                let hit=false;
                if(groundAt(b.x,oz)>g0+.004){b.x=ox;b.vx=-b.vx*.5;hit=true;}
                if(groundAt(ox,b.z)>g0+.004){b.z=oz;b.vz=-b.vz*.5;hit=true;}
                if(!hit){b.x=ox;b.z=oz;b.vx*=-.5;b.vz*=-.5;}
                const s=Math.hypot(b.vx,b.vz);
                if(s>.15)noise("wood",{vel:Math.min(1,s/3),surface:surfaceAt(ox,oz)});
                return;
            }
            b.y=g+R;
            if(b.vy<0){
                const s=-b.vy, surface=surfaceAt(b.x,b.z);
                if(s>.3){b.vy=s*(surface==="floor"?.78:.74);b.vx*=.93;b.vz*=.93;noise(surface==="floor"?"floor":"wood",{vel:Math.min(1.2,s/4),surface});}
                else b.vy=0;
            }
        }
        if(b.y-R<=g+.0015&&Math.abs(b.vy)<.05){
            const f=Math.exp(-dt*1.1);b.vx*=f;b.vz*=f;   // rolling, slowly bleeding speed
        }
    }
    function walls(b){
        const W=L.walls.x;
        if(Math.abs(b.x)>W-R){b.x=Math.sign(b.x)*(W-R);const s=bounce(b,-Math.sign(b.x),0,0,.6,.95);if(s>.2)noise("wall",{vel:Math.min(1,s/4)});}
        if(b.z<L.walls.back+R){b.z=L.walls.back+R;const s=bounce(b,0,0,1,.6,.95);if(s>.2)noise("wall",{vel:Math.min(1,s/4)});}
    }
    function contacts(b){
        for(const o of balls){
            if(o===b||o.state==="gone")continue;
            const dx=b.x-o.x, dy=b.y-o.y, dz=b.z-o.z;
            if(Math.abs(dx)>2*R||Math.abs(dy)>2*R||Math.abs(dz)>2*R)continue;
            const d=Math.hypot(dx,dy,dz);
            if(d>=2*R||d<1e-7)continue;
            const nx=dx/d, ny=dy/d, nz=dz/d, moving=o.state==="flying";
            const push=(2*R-d)*(moving?.5:1);
            b.x+=nx*push;b.y+=ny*push;b.z+=nz*push;
            if(moving){o.x-=nx*push;o.y-=ny*push;o.z-=nz*push;}
            const rv=(b.vx-(moving?o.vx:0))*nx+(b.vy-(moving?o.vy:0))*ny+(b.vz-(moving?o.vz:0))*nz;
            if(rv>=0)continue;
            const j=-(1+.82)*rv/(moving?2:1);
            b.vx+=j*nx;b.vy+=j*ny;b.vz+=j*nz;
            if(moving){o.vx-=j*nx;o.vy-=j*ny;o.vz-=j*nz;}
            if(-rv>.15)noise("ball",{vel:Math.min(1,-rv/3)});
        }
    }
    function stepBall(b,dt){
        const ox=b.x, oy=b.y, oz=b.z;
        const s=Math.hypot(b.vx,b.vy,b.vz), k=1-DRAG*s*dt;
        b.vx*=k;b.vy=b.vy*k-G*dt;b.vz*=k;
        b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.age+=dt;
        bowls(b,oy);
        if(b.state!=="flying")return;
        ground(b,ox,oy,oz,dt);
        walls(b);
        contacts(b);
        // Settled: wedged between bowls, or rolled to a stop. A ball that leaves the booth is gone.
        const speed=Math.hypot(b.vx,b.vy,b.vz);
        b.still=speed<.06?b.still+dt:0;
        if(b.still>.4){b.state="rested";b.vx=b.vy=b.vz=0;}
        if(b.y<-1||b.age>14||(b.z>L.counter.z1&&b.y<L.counter.top))b.state=b.z>L.counter.z1?"gone":"rested";
    }
    function step(dt){
        for(let left=dt;left>1e-9;left-=SUB){
            const h=Math.min(SUB,left);clock+=h;
            for(const b of balls)if(b.state==="flying")stepBall(b,h);
        }
    }
    const flying=()=>balls.filter(b=>b.state==="flying").length;
    function clear(){balls.length=0;occupied.clear();}
    return {balls,occupied,throwBall,step,flying,clear,get score(){return occupied.size*100;}};
}
