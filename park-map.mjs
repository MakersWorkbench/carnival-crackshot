// The same polylines feed the path meshes, tree clearing, walker and guest navigation.
// The main aisles remain open along their full width, including the two ends of Stadium Walk.
export const paths = [
    [[-43,10.75],[-50,10.75],[-51,0],[-50,-12],[-49,-24],[-32,-26],[-15,-30],[-5,-25],[9,-21],[20,-20.5],[36,-21],[44,-10],[46,0],[47,6],[47,10.75],[47,15],[47,23],[47,31],[49.5,31]],
    [[-50,10.75],[-50,23],[-51,36],[-52,42],[-52,51],[-52,56.9],[-49,62],[-49,69],[-44,73],[-34,77],[-32,77],[-23,78],[-12,81],[0,87],[14,90],[27,90],[36,85],[39,84.6],[39,81]],
    [[-49,69],[-60,68],[-69,65.1],[-74,64],[-74,66.3]],
    [[-43,56.9],[-52,56.9]], [[-43,42.9],[-52,42]],
    [[37,6],[47,6]], [[47,10.75],[51,10.75]], [[37,15],[47,15]],
    [[-51,0],[-55,-2.4]], [[-50,23],[-54,23]], [[-52,51],[-54,51]],
    [[-32,-26],[-31,-30]], [[-32,77],[-32,80]], [[-12,81],[-12,85]],
    [[44,-10],[48,-10]], [[14,90],[14,92]], [[20,-20.5],[20,-23.25]]
];
export const stations = [
    {name:"Rattler", x:24, z:-34, side:1},
    {name:"Backwoods Bolt", x:-70, z:78, side:-1}
];
// Gate position and heading (degrees, north = -Z). The sign faces the arriving visitor.
export const gates = [
    ["Firecracker",-55,-2.4,-90,25], ["Star Swings",-54,23,-90,31],
    ["Sidewinder",-54,51,-90,26], ["Thunder Pendulum",-31,-30,0,45],
    ["Sky Clipper",51,10.75,90,30], ["Golden Gallop",49.5,31,90,29.92],
    ["Lookout",-32,80,180,57.12], ["Comet Flyer",-12,85,180,45],
    ["Sky Plunge",14,92,180,21], ["Moon Diver",39,81,0,34.91],
    ["Tiny Tank Rally",48,-10,90,0],
    ...stations.map(s=>[s.name,s.x-4,s.z+s.side*(s.side===1?10.75:11.7),s.side===1?0:180,0])
].map(([name,x,z,heading,duration])=>({name,x,z,heading,duration}));

export function nearGate({x,z}) {
    return gates.find(g=>(x-g.x)**2+(z-g.z)**2<3.6**2);
}

export const segments = paths.flatMap(line=>line.slice(1).map(([u,v],i)=>{
    const [x,z]=line[i], dx=u-x, dz=v-z;
    return {x,z,dx,dz,inv:1/(dx*dx+dz*dz)};
}));
export function onTrail(x,z,width) {
    for(const s of segments) {
        const a=x-s.x,b=z-s.z,t=Math.min(1,Math.max(0,(a*s.dx+b*s.dz)*s.inv));
        if((a-t*s.dx)**2+(b-t*s.dz)**2<width*width)return true;
    }
    return false;
}

const aisles = [
    [-45,38,3.9,17.6],[-1.9,1.3,17,43],[-45,38,41.86,58.4],
    [37,40.7,7.55,13.95],[37,39,43.72,55.88],[38.5,71.1,41.9,58]
];
export function walkable(x,z) {
    for(const r of aisles)if(x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3])return true;
    return onTrail(x,z,1.48);
}

// Project onto the nearest open surface. Restrict travel to the corridors rather than
// extending the old bounding rectangle through booths and the backs of the rides.
export function constrainPark(p) {
    const {x,z}=p;
    if(walkable(x,z))return;
    let dist=Infinity;
    for(const [x0,x1,z0,z1] of aisles) {
        const a=Math.max(x0,Math.min(x1,x)), b=Math.max(z0,Math.min(z1,z));
        const d=(x-a)**2+(z-b)**2;
        if(d<dist){dist=d;p.x=a;p.z=b;}
    }
    for(const s of segments) {
        const t=Math.min(1,Math.max(0,((x-s.x)*s.dx+(z-s.z)*s.dz)*s.inv));
        const a=s.x+t*s.dx,b=s.z+t*s.dz,l=Math.sqrt((x-a)**2+(z-b)**2);
        if((l-1.48)**2<dist){dist=(l-1.48)**2;p.x=a+(x-a)*1.479/l;p.z=b+(z-b)*1.479/l;}
    }
}
