import {gameSpot} from "./guest-games.mjs";
import {arcadeSpot} from "./guest-arcade.mjs";
import {strideLength} from "./guest-pose.mjs";
import {benches,concessions} from "./park-stops.mjs";
import {walkable,gates,stations} from "./park-map.mjs";

// A half-metre occupancy grid is built once. Flood only the connected component
// of the entrance, then cache each destination's distance field on first use.
export function footpaths(boxes,circles){
    const W=320,H=270,N=W*H,open=new Uint8Array(N),todo=new Int32Array(N);
    const index=(x,z)=>Math.round((z+34)*2)*W+Math.round((x+80)*2);
    const point=i=>({x:(i%W)*.5-80,z:Math.floor(i/W)*.5-34});
    for(let i=0;i<N;i++){
        const {x,z}=point(i);
        if(!walkable(x,z))continue;
        if(boxes.some(b=>x>b[0]-.2&&x<b[1]+.2&&z>b[2]-.2&&z<b[3]+.2))continue;
        if(circles.some(([u,v,r])=>(x-u)**2+(z-v)**2<(r+.15)**2))continue;
        open[i]=1;
    }
    const dirs=[-W,1,W,-1,-W+1,W+1,W-1,-W-1];
    function flood(i){
        const dist=new Uint16Array(N);
        let head=0,end=1;
        todo[0]=i;dist[i]=1;
        while(head<end){
            const k=todo[head++];
            for(let d=0;d<8;d++){
                const j=k+dirs[d];
                if(!open[j]||dist[j])continue;
                if(d>3&&(!open[k+dirs[d-4]]||!open[k+dirs[(d-3)%4]]))continue;
                dist[j]=dist[k]+1;todo[end++]=j;
            }
        }
        return dist;
    }
    const connected=flood(index(0,10));
    function nearest(x,z){
        let best=Infinity,cell;
        const k=index(x,z);
        if(connected[k])return k;
        for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
            const l=k+i*W+j;
            if(connected[l]&&i*i+j*j<best){best=i*i+j*j;cell=l;}
        }
        if(cell==null)throw Error("Unreachable fairground destination "+[x,z]);
        return cell;
    }
    const fields=new Map();
    // Traverse every crossed cell, including the two neighbours when a line
    // touches a corner. Sampling at fixed intervals missed grazing collisions.
    function clear(a,b){
        const x=(a.x+80)*2,z=(a.z+34)*2;
        const dx=(b.x-a.x)*2,dz=(b.z-a.z)*2,sx=Math.sign(dx),sz=Math.sign(dz);
        const tx=dx===0?Infinity:1/Math.abs(dx),tz=dz===0?Infinity:1/Math.abs(dz);
        let u=Math.round(x),v=Math.round(z);
        let ax=dx===0?Infinity:(u+sx*.5-x)/dx,az=dz===0?Infinity:(v+sz*.5-z)/dz;
        const endX=Math.round(x+dx),endZ=Math.round(z+dz);
        while(u!==endX||v!==endZ){
            if(u===endX){v+=sz;az+=tz;}
            else if(v===endZ||ax<az){u+=sx;ax+=tx;}
            else{
                if(ax===az&&!connected[v*W+u+sx])return false;
                v+=sz;az+=tz;
            }
            if(!connected[v*W+u])return false;
        }
        return true;
    }
    function route(from,to){
        let k=nearest(from.x,from.z);
        const end=nearest(to.x,to.z),dest=point(end);
        if(clear(from,dest))return [dest];
        if(!fields.has(end))fields.set(end,flood(end));
        const dist=fields.get(end),steps=[];
        let anchor=from;
        while(k!==end){
            let next=k,best=Infinity;
            for(let d=0;d<8;d++){
                const j=k+dirs[d];
                if(!dist[j]||dist[j]>=dist[k])continue;
                if(d>3&&(!open[k+dirs[d-4]]||!open[k+dirs[(d-3)%4]]))continue;
                const dx=j%W-end%W,dz=Math.floor(j/W)-Math.floor(end/W),cost=dx*dx+dz*dz;
                if(cost<best){best=cost;next=j;}
            }
            if(next===k)throw Error("Broken park route");
            if(!clear(anchor,point(next))){anchor=point(k);steps.push(anchor);}
            k=next;
        }
        steps.push(dest);
        return steps;
    }
    return {route,clear,at:(x,z)=>!!connected[index(x,z)],snap:(x,z)=>point(nearest(x,z))};
}

// Visitors reserve a physical lane, never the player's wallet, controls or round.
export function destinations(booths,pavilion,pusher){
    const sites=[];
    const add=(id,x,z,yaw,action,weight=1)=>sites.push({id,x,z,yaw,action,weight,count:0});
    for(const [id,x,z] of booths)sites.push(gameSpot(id,x,z));
    function machine(id,x,z,dir,weight){
        sites.push({...arcadeSpot(id,x,z,dir),action:3,weight,count:0});
    }
    for(const s of [...pavilion.sites,...pavilion.arcadeSites]){
        const dir=s.dir??(s.yaw===180?-1:1);
        machine(s.id,s.x,s.z,dir,s.x<38?1:.48);
    }
    for(const s of pusher.sites)for(const d of [-1,1])machine("pusher",s.x,s.z,d,1);
    for(const g of gates){
        const station=stations.find(s=>s.name===g.name);
        if(station)add(g.name,station.x-4,station.z+station.side*10,station.side>0?Math.PI:0,0,1.4);
        else add(g.name,g.x,g.z,Math.PI-g.heading*Math.PI/180,0,.68);
    }
    for(const b of benches)sites.push({...b.approach,id:b.id,bench:b,yaw:b.yaw,action:0,weight:.45,count:0});
    for(const s of concessions)add(s.name,s.approach.x,s.approach.z,s.yaw+Math.PI,3,1.3);
    return sites;
}

export function selectSite(sites,guest,rng){
    let total=0;
    for(const s of sites){
        const dx=guest.x-s.x,dz=guest.z-s.z;
        // A visitor may cross the park, but usually tries the next row first.
        // Count reservations too, so two groups don't all pick the same empty booth.
        const cost=(1+Math.sqrt(dx*dx+dz*dz)/18)*(1+s.count*3)**2;
        s.odds=s===guest.site||s.count>=2||s.count&&(s.game||s.arcade||!s.action)?0:
            s.weight*(guest.recent.includes(s.id)?.12:1)/cost;
        total+=s.odds;
    }
    let choice=rng()*total;
    for(const s of sites)if((choice-=s.odds)<0)return s;
    return sites.find(s=>s.odds>0);
}

// Four join the train. Returning riders file in from the side platform.
// Shift their order so everyone eventually reaches the exchange at the tail.
export const nextQueueSlot=i=>i<4?4+(i+1)%4:i-4;
export function advanceLine(queue,turn){
    if(queue.turn===turn)return;
    if(queue.turn!=null){
        const previous=queue.slice();
        for(let i=0;i<8;i++)queue[nextQueueSlot(i)]=previous[i];
    }
    queue.turn=turn;
}

export function makeVisitors(map,sites,rng=Math.random){
    const people=[],queues=stations.map(()=>[]),step=1/15;
    let lag=0;
    function next(p){
        const s=selectSite(sites,p,rng);
        if(p.site)p.site.count--;
        p.site=s;s.count++;p.recent.push(s.id);
        if(p.recent.length>5)p.recent.shift();
        p.path=map.route(p,{x:s.x+(s.count>1?1:0),z:s.z});
        // Cabinet controls and rolling lanes need sub-cell alignment. The
        // final step stays on the clear side of the actual cabinet boundary.
        if((s.arcade||s.game)&&Math.hypot(s.x-p.path.at(-1).x,s.z-p.path.at(-1).z)<.85)
            p.path.push({x:s.x,z:s.z});
        p.action=0;p.wait=0;p.travel=0;p.rest=0;p.playTime=0;
        p.roundScale=.86+rng()*.29;
    }
    for(let id=0;id<60;id++){
        const size=.923+(id*17%19)*.0069;
        const p={id,size,stride:strideLength(id)*size,yaw:0,phase:rng(),pace:1.11+rng()*.43,
            recent:[],action:0,walk:0,prevWalk:0,distance:0,turn:0,velocity:0};
        people.push(p);
        if(id>=44){
            queues[(id-44)>>3].push(p);
            p.queued=true;
            continue;
        }
        // Spread the opening crowd along both aisles, the arcade and the ride paths.
        const start=id<36?map.snap(-42+4.6*(id%18), (id<18?8:47)+rng()*6):
            id<39?map.snap(44+(id-36)*9,46):map.snap(...[[-49,9],[47,12],[-49,64],[8,-22],[-13,81]][id-39]);
        Object.assign(p,start,{px:start.x,pz:start.z});
        next(p);
        // Two parkgoers start their visit with a rest. Further rests compete
        // with game destinations and use the same occupancy reservations.
        const seat=id===40||id===41?sites.find(s=>!s.count&&s.id===(id===40?"bench-1":"bench-12")):null;
        if(seat){
            p.site.count--;p.site=seat;seat.count++;
            const approach=map.snap(seat.x,seat.z);
            Object.assign(p,approach,{px:approach.x,pz:approach.z,yaw:seat.yaw,wait:18,rest:24});
            p.path.length=0;
        }else if(id%3===0&&p.site.action){
            const last=p.path.at(-1);
            Object.assign(p,last,{px:last.x,pz:last.z,yaw:p.site.yaw});
            p.path.length=0;
        }
    }
    function update(p){
        if(p.queued)return;
        p.px=p.x;p.pz=p.z;p.prevWalk=p.walk;p.turn=0;p.distance=0;
        const s=p.site;
        if(!p.path.length){
            if(!p.wait){
                p.wait=s.bench?12+rng()*16:s.action?10+rng()*23:3+rng()*6;
                p.rest=s.bench?p.wait:0;
                p.action=s.action;
                const k=stations.findIndex(q=>q.name===s.id);
                if(k>=0){
                    // Exchange a departing visitor at the foot of the loading ramp.
                    const q=queues[k],leaver=q[7];
                    leaver.queued=false;leaver.x=leaver.px=p.x;leaver.z=leaver.pz=p.z;
                    leaver.recent.push(s.id);next(leaver);
                    s.count--;p.site=null;p.queued=true;q[7]=p;return;
                }
            }
            p.wait-=step;p.playTime+=step;p.velocity=0;p.walk*=.69;
            const angle=Math.atan2(Math.sin(s.yaw-p.yaw),Math.cos(s.yaw-p.yaw));
            p.turn=Math.max(-.26,Math.min(.26,angle*.32));p.yaw+=p.turn;
            if(p.wait<=0)next(p);
            return;
        }
        const goal=p.path[0],dx=goal.x-p.x,dz=goal.z-p.z,l=Math.hypot(dx,dz);
        if(l<.015){p.path.shift();return;}
        let vx=dx/l,vz=dz/l;
        // Pass on the right, and separate walkers in narrow passages.
        for(const q of people){
            if(q===p||q.queued)continue;
            const x=p.x-q.x,z=p.z-q.z,d=x*x+z*z;
            if(d>=1||d<.00001)continue;
            const f=(1-d)*.75;
            vx+=x*f+dz/l*f*.75;vz+=z*f-dx/l*f*.75;
        }
        // Brake before stopping or making a sharp about-face. Turns are
        // interpolated between navigation steps just like the position.
        const want=Math.atan2(vx,vz),turn=Math.atan2(Math.sin(want-p.yaw),Math.cos(want-p.yaw));
        p.turn=Math.min(.29,Math.max(-.29,turn*.49));p.yaw+=p.turn;
        const arrive=p.path.length===1?Math.min(1,Math.sqrt(l/.51)):1;
        const speed=p.pace*arrive*Math.max(.06,Math.cos(turn*.69));
        p.velocity+=Math.max(-.301,Math.min(.286,speed-p.velocity));
        const delta=Math.min(l,step*p.velocity),scale=delta/Math.max(1,Math.hypot(vx,vz));
        const x=p.x+vx*scale,z=p.z+vz*scale;
        p.travel+=step;
        if(p.travel<2&&map.at(x,z)&&map.clear({x,z},goal)){p.x=x;p.z=z;}
        else{p.x+=dx/l*delta;p.z+=dz/l*delta;}
        if(p.travel>2.6)p.travel=0;
        p.distance=Math.hypot(p.x-p.px,p.z-p.pz);
        p.phase=(p.phase+p.distance/p.stride)%1;
        p.walk+=(Math.min(1,p.distance/(step*p.pace*.78))-p.walk)*.58;
        if(p.distance>=l-.0001&&Math.hypot(p.x-goal.x,p.z-goal.z)<.016)p.path.shift();
    }
    return {people,queues,sites,tick(dt){
        lag+=Math.min(.2,dt);
        while(lag>=step){for(const p of people)update(p);lag-=step;}
        return lag/step;
    }};
}
