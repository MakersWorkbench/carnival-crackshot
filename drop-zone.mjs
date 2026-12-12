// Coordinates are metres along the board, positive z downhill toward the player.
export const tilt=14, slope=Math.sin(tilt*Math.PI/180), run=Math.cos(tilt*Math.PI/180);
export const deckY=.19+2.4*slope;
export function dropPattern(seed){
    const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const holes=[];
    for(let i=0;i<36;i++){
        const value=[50,5,40,15,30,20,45,10,35,25][i%10],r=.178-.001*value;
        for(let tries=0;tries<3000;tries++){
            const prev=holes.at(-1),near=i%2&&tries<80;
            const a=rand()*Math.PI*2;
            const x=near?prev.x+.51*Math.cos(a):(rand()-.5)*2.26;
            const z=near?prev.z+.51*Math.sin(a):(rand()-.5)*4.16+.095;
            if(Math.abs(x)>1.17||z< -1.99||z>2.18)continue;
            if(holes.some(h=>Math.hypot(x-h.x,(z-h.z)*.74)<r+h.r+.057))continue;
            holes.push({x,z,r,value});break;
        }
    }
    return holes;
}
export const patterns=[741,742,743].map(dropPattern);
export function slide(f,holes,dt){
    const steps=Math.max(1,Math.ceil(dt/.005)),d=dt/steps;
    for(let i=0;i<steps;i++){
        if(Math.abs(f.sx)>1.4||Math.abs(f.sz)>2.4)return 0;
        for(const h of holes){
            const x=f.sx-h.x,z=f.sz-h.z,r=Math.hypot(x,z);
            if(r<h.r-.043)return h.value;
            if(r>h.r+.022||f.rim===h)continue;
            const nx=x/r,nz=z/r,normal=nx*f.vx+nz*f.vz;
            const tangent=nx*f.vz-nz*f.vx;
            // Glancing contact redirects the inward component and gives the bag spin.
            if(normal<0&&Math.abs(tangent)>-normal*.91){
                f.vx-=1.32*normal*nx;f.vz-=1.32*normal*nz;
                f.spin+=tangent*105;f.rim=h;
            }
        }
        const drag=Math.exp(-1.28*d);
        f.vx*=drag;f.vz=(f.vz+9.81*slope*d)*drag;
        f.sx+=f.vx*d;f.sz+=f.vz*d;f.turn+=f.spin*d;f.spin*=drag;
    }
    return null;
}
