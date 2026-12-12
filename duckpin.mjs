export const HEAD=30*.3048;
export function rack(){
    const pins=[];
    for(let row=0;row<4;row++)for(let i=0;i<=row;i++){
        const x=.3048*(i-row/2),d=HEAD+.3048*Math.sqrt(.75)*row;
        pins.push({x,d,v:0,w:0,r:.0524,m:.68,down:false,out:false});
    }
    return pins;
}

// Parse all deliveries together so bonus balls can count for earlier frames.
export function card(rolls){
    let score=0,i=0;
    for(let frame=1;frame<=10;frame++){
        const [a,b,c]=rolls.slice(i);
        const strike=a===10,spare=!strike&&a+b===10;
        score+=(a??0)+(b??0)+(c??0);
        const n=rolls.length-i;
        if(frame===10||n<(strike?1:spare?2:3)){
            const fresh=n===0||n===1&&strike||n===2&&(spare||strike&&b===10);
            return {score,frame,ball:n+1,fresh,done:n===3};
        }
        i+=strike?1:spare?2:3;
    }
}

// Fixed-step planar impulse model. Fallen pins can scatter others until pickup.
export function advance(bodies,dt,onContact){
    for(const p of bodies){
        if(p.out)continue;
        p.x+=dt*p.v;p.d+=dt*p.w;
        if(p.ball){
            if(Math.abs(p.x)>.53||p.gutter){
                p.x=Math.sign(p.x)*.625;p.gutter=true;p.v=0;
            }
            p.w-=dt*(Math.abs(p.x)<.3?.19:.42);
        }else{
            const drag=Math.exp(-dt*3.5);
            p.v*=drag;p.w*=drag;
            if(Math.abs(p.x)>.53||p.d>HEAD+1.37){p.down=p.out=true;continue;}
        }
    }
    for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
        const a=bodies[i],b=bodies[j];
        if(a.out||b.out||a.gutter||b.gutter)continue;
        const dx=b.x-a.x,dz=b.d-a.d,s=Math.hypot(dx,dz);
        if(!s||s>a.r+b.r)continue;
        const u=dx/s,v=dz/s,vel=(a.v-b.v)*u+(a.w-b.w)*v;
        if(vel<=0)continue;
        if(vel>.35)onContact?.(!!(a.ball||b.ball),vel);
        const impulse=1.48*vel/(1/a.m+1/b.m);
        for(const [p,sign] of [[a,-1],[b,1]]){
            p.v+=sign*u*impulse/p.m;p.w+=sign*v*impulse/p.m;
            if(!p.ball&&Math.hypot(p.v,p.w)>.44)p.down=true;
        }
    }
}
