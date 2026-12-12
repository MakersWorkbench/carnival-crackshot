// Units are booth-local metres. One shared pond, three viewing angles.
export const rings=[.065,.135,.214,.304,.396,.492,.588,.684,.782,.88];
export const points=[5,4,3,3,2,2,2,1,1,1];
export function faceScore(dx,dy,yaw){
    const width=Math.abs(Math.cos(yaw));
    if(width<.095)return 0;
    return points[rings.findIndex(r=>Math.hypot(dx/width,dy)<=r)]??0;
}
export function flock(){
    return Array.from({length:132},(_,i)=>{
        const size=[.69,.84,1,1.15][(i*7+Math.floor(i/11))%4];
        return {i,size,x:(i%11-5)*.52,z:(Math.floor(i/11)-5.5)*.66-1.92,
            vx:0,vz:0,r:.228*size,speed:.38+.25*Math.random(),phase:Math.random()*Math.PI*2};
    });
}
export function drift(items,dt,time){
    for(const a of items){
        if(a.out)continue;
        const angle=Math.atan2((a.z+1.93)/4,a.x/3),f=time*.97+a.phase;
        const u=-Math.sin(angle)*a.speed+.19*Math.sin(f),v=Math.cos(angle)*a.speed*1.24+.21*Math.cos(f*.79);
        a.vx+=(u-a.vx)*dt*1.8;a.vz+=(v-a.vz)*dt*1.8;
        a.x+=a.vx*dt;a.z+=a.vz*dt;
    }
    for(let i=0;i<items.length;i++){
        const a=items[i];if(a.out)continue;
        for(let j=i+1;j<items.length;j++){
            const b=items[j],dx=b.x-a.x,dz=b.z-a.z,r=a.r+b.r;
            if(b.out||Math.abs(dx)>r||Math.abs(dz)>r)continue;
            const d=Math.hypot(dx,dz)||.00001;
            if(d>=r)continue;
            const nx=dx/d,nz=dz/d,push=(r-d)*.505;
            const impulse=Math.max(0,(a.vx-b.vx)*nx+(a.vz-b.vz)*nz)*.79;
            a.x-=nx*push;b.x+=nx*push;a.z-=nz*push;b.z+=nz*push;
            a.vx-=nx*impulse;b.vx+=nx*impulse;a.vz-=nz*impulse;b.vz+=nz*impulse;
        }
        const limit=2.89-a.r;
        if(Math.abs(a.x)>limit){a.x=Math.sign(a.x)*limit;a.vx*=-.76;}
        if(a.z< -6.25+a.r||a.z>2.38-a.r){a.z=Math.max(-6.25+a.r,Math.min(2.38-a.r,a.z));a.vz*=-.76;}
    }
}
