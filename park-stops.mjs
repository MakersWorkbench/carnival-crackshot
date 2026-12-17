// Bench and counter positions are shared by the prop, ropes and visitor planner.
// The front is local +Z. Positive angles turn it towards world +X.
export function local(x,z,a){
    const c=Math.cos(a),s=Math.sin(a);
    return (u,y,v)=>[x+u*c+v*s,y,z-u*s+v*c];
}
export const benches=[
    [-47.32,14,-90],[-47.55,26.03,-90],[-40,-22,180],[-17,-26,180],[10,-18.3,180],
    [30,-18.13,180],[-57,65,0],[-36.43,73.32,-16],[-21,75,0],[4,85,0],[30,92,180],
    [44.53,19,90],[44.53,26,90]
].map(([x,z,heading],i)=>{
    const yaw=heading*Math.PI/180,at=local(x,z,yaw);
    const [u,,v]=at(0,0,1.72);
    return {x,z,heading,yaw,at,approach:{x:u,z:v},id:"bench-"+i};
});

export const concessions=[
    ["Hot Dogs",-54.65,10.75,90],
    ["Candy Floss",50.45,16.3,-90],
    ["Popcorn",-21,81.97,168]
].map(([name,x,z,heading],i)=>{
    const yaw=heading*Math.PI/180,at=local(x,z,yaw);
    const [u,,v]=at(0,0,i===0?3.5:2.38);
    return {name,x,z,heading,yaw,at,i,approach:{x:u,z:v}};
});

export const nearSnack=({x,z})=>concessions.find(s=>(x-s.x)**2+(z-s.z)**2<5.05**2);

// Remove any regular rope span through a bench or serving apron. A separate
// three-sided return leaves the whole front of each bench accessible.
export function clearFront(x,z,padding=0){
    for(const b of benches){
        const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
        const side=dx*c-dz*s,depth=dx*s+dz*c;
        if(Math.abs(side)<1.32+padding&&depth>-.72-padding&&depth<1.76+padding)return false;
    }
    for(const b of concessions){
        const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
        const side=dx*c-dz*s,depth=dx*s+dz*c;
        if(Math.hypot(dx,dz)<2.57+padding||
            (Math.abs(side)<1.86+padding&&depth>0&&depth<3.75+padding))return false;
    }
    return true;
}
export function benchRails(b){
    const points=[[-1.15,.42],[-1.15,-.61],[1.15,-.61],[1.15,.42]];
    return points.map(([u,v])=>b.at(u,0,v));
}
