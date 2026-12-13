export const range=n=>Array.from({length:n},(_,i)=>i);
export const lines=[...range(5).flatMap(i=>[range(5).map(j=>5*i+j),range(5).map(j=>5*j+i)]),[0,6,12,18,24],[4,8,12,16,20]];
const rings=[[4,.51],[8,1.16],[10,1.81],[14,2.46]];
export const pocketCount=rings.reduce((sum,[count])=>sum+count,0);
export function deal(seed,players,size=pocketCount){
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function shuffle(){
        const a=range(size).map(i=>i+1);
        for(let i=size-1;i;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
        return a;
    }
    const cards=[];
    while(cards.length<players+3){
        const a=shuffle().slice(0,24);a.splice(12,0,0);
        if(!cards.some(c=>c.every((n,i)=>n===a[i])))cards.push(a);
    }
    const numbers=shuffle(),holes=[];
    for(const [count,r] of size===24?[[4,.51],[8,1.19],[12,1.89]]:rings){
        const phase=random()*Math.PI*2;
        for(let i=0;i<count;i++){
            const a=phase+(i+random()*.19)*Math.PI*2/count,d=r+(random()-.5)*.13;
            holes.push({ring:r,closed:false,x:Math.sin(a)*d,z:Math.cos(a)*d,n:numbers.pop()});
        }
    }
    return {cards,holes,players,called:new Set([0]),turns:0};
}
export function call(g,n){
    if(g.done)return;
    g.turns++;g.called.add(n);
    const pocket=g.holes.find(h=>h.n===n);
    if(pocket)pocket.closed=true;
    g.best=g.cards.map(c=>Math.max(...lines.map(l=>l.filter(i=>g.called.has(c[i])).length)));
    g.house=g.best.slice(g.players).includes(5);
    g.win=g.best.slice(0,g.players).includes(5);
    g.done=g.house||g.win||g.turns===60;
    g.points=g.best.slice(0,g.players).map(k=>k===5?(g.house?400:1000):!g.win&&k===4?200:0);
}
// Ten base-37 digits fit in a safe integer. Older saved games used base 25.
export function recordCall(stats,n){
    const key="log"+Math.floor(stats.turns/10);
    stats[key]=(stats[key]||0)+n*(pocketCount+1)**(stats.turns%10);
    stats.turns++;
}
export const limits={wheel:pocketCount,seed:4294967295,players:3,turns:60,...Object.fromEntries(range(6).map(i=>['log'+i,(pocketCount+1)**10-1]))};
export function validateBingo(score,s){
    if(![s.seed,s.players,s.turns].every(Number.isInteger)||!s.players||!s.turns)return false;
    const size=s.wheel??24,base=size+1;
    if(s.wheel!==undefined&&(size!==pocketCount||s.turns>size))return false;
    const g=deal(s.seed,s.players,size);
    for(let i=0;i<s.turns;i++){
        const v=s['log'+Math.floor(i/10)];
        if(!Number.isSafeInteger(v)||g.done)return false;
        const n=Math.floor(v/base**(i%10))%base;
        if(size!==24&&g.called.has(n))return false;
        call(g,n);
    }
    return g.done&&score===Math.max(...g.points);
}
export const settings={spin:.34,friction:.16,ballFriction:.22,rollingDrag:.82,grade:.09,bank:5,bounce:.63,radius:2.91,wobble:.026,ball:.093,mouth:.215};
export const ramp={angle:.57,start:3.94,lip:settings.radius+.11,grade:.21};
export function tilt(angle,k=settings){
    const phase=angle*3.2;
    return {x:k.wobble*Math.cos(phase),z:k.wobble*Math.sin(phase)};
}
export function launch(seat,offset,power){
    const angle=seat*ramp.angle;
    return {angle,offset,speed:2.3+power*3.8,d:ramp.start,t:0,y:1.18,x:Math.sin(angle)*ramp.start,z:Math.cos(angle)*ramp.start};
}
export function step(b,holes,angle,dt,k=settings){
    b.t+=dt;
    if(b.d>ramp.lip){
        b.d-=b.speed*dt;
        b.x=Math.sin(b.angle)*b.d;b.z=Math.cos(b.angle)*b.d;
        b.y=1.18+(ramp.start-b.d)*ramp.grade;
        b.vx=-Math.sin(b.angle-b.offset)*b.speed;b.vz=-Math.cos(b.angle-b.offset)*b.speed;
        // Store the two rolling components as rim speeds (angular speed times radius).
        b.rollX=b.vx;b.rollZ=b.vz;
        b.vy=b.speed*ramp.grade;return;
    }
    b.x+=b.vx*dt;b.z+=b.vz*dt;b.vy-=9.81*dt;b.y+=b.vy*dt;
    const slope=tilt(angle,k);
    const surface=1.1+k.ball+slope.x*b.x+slope.z*b.z;
    if(!b.landed&&b.y>surface)return;
    b.landed=true;b.y=surface;
    b.vy=0;
    const d=Math.hypot(b.x,b.z),edge=k.radius-k.ball;
    if(d>edge){
        const nx=b.x/d,nz=b.z/d,v=Math.max(0,nx*b.vx+nz*b.vz)*(1+k.bounce);
        b.x=edge*nx;b.z=edge*nz;b.vx-=v*nx;b.vz-=v*nz;
    }
    const c=Math.cos(angle),s=Math.sin(angle),x=b.x*c-b.z*s,z=b.z*c+b.x*s;
    let outer=0;
    for(const h of holes){
        if(h.closed)continue;
        if(Math.hypot(x-h.x,z-h.z)<k.mouth-k.ball*.65)return h.n;
        outer=Math.max(outer,h.ring);
    }
    // A slight downhill bias and a bank inside the rail keep slow balls crossing
    // the outermost ring still in play, even when every outside pocket is sealed.
    const bank=k.bank*Math.max(0,d-((outer||rings.at(-1)[1])-.18))/(d||1);
    b.vx-=(9.81*slope.x+bank*b.x)*dt;
    b.vz-=(9.81*(k.grade+slope.z)+bank*b.z)*dt;

    // Slip at the point of contact includes the sphere's spin and wheel velocity.
    // I = 2mr²/5, so an impulse changes rim speed 2.5 times as much as centre speed.
    const drag=Math.exp(-k.rollingDrag*dt);
    b.rollX*=drag;b.rollZ*=drag;
    const u=b.vx-b.rollX-k.spin*b.z,v=b.vz-b.rollZ+k.spin*b.x;
    const mu=Math.sqrt(k.friction*k.ballFriction);
    const f=Math.min(1/3.5,mu*9.81*dt/(Math.hypot(u,v)||1));
    b.vx-=u*f;b.vz-=v*f;
    b.rollX+=2.5*u*f;b.rollZ+=2.5*v*f;
}
