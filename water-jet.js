import { Mesh, MeshInstance } from "playcanvas";

// Rings follow a continuous shallow arc; the impact and scoring share its endpoint.
export function waterJet(device,entity,material) {
    const segments=12,sides=8,positions=new Float32Array((segments+1)*sides*3);
    const normals=new Float32Array(positions.length),indices=[];
    for(let row=0;row<segments;row++) for(let col=0;col<sides;col++) {
        const a=row*sides+col,b=row*sides+(col+1)%sides;
        indices.push(a,a+sides,b,b,a+sides,b+sides);
    }
    const mesh=new Mesh(device);
    mesh.clear(true,false);mesh.setPositions(positions);mesh.setNormals(normals);
    mesh.setIndices(indices);mesh.update();
    entity.addComponent("render",{meshInstances:[new MeshInstance(mesh,material)],castShadows:false,receiveShadows:false});
    entity.enabled=false;
    return (start,end,time)=>{
        const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z;
        const length=Math.hypot(dx,dz);
        const sideX=-dz/length,sideZ=dx/length;
        for(let row=0;row<=segments;row++) {
            const u=row/segments, rise=.075*4*u*(1-u);
            const slope=dy+.30*(1-2*u), norm=Math.hypot(length,slope);
            const upX=-slope*dx/(norm*length),upY=length/norm,upZ=-slope*dz/(norm*length);
            const radius=.0105*(1-.21*u)*(1+.045*Math.sin(15*u-10*time));
            for(let col=0;col<sides;col++){
                const theta=2*Math.PI*col/sides,c=Math.cos(theta),s=Math.sin(theta);
                const nx=sideX*c+upX*s,ny=upY*s,nz=sideZ*c+upZ*s;
                const i=(row*sides+col)*3;
                normals[i]=nx;normals[i+1]=ny;normals[i+2]=nz;
                positions[i]=start.x+dx*u+nx*radius;
                positions[i+1]=start.y+dy*u+rise+ny*radius;
                positions[i+2]=start.z+dz*u+nz*radius;
            }
        }
        mesh.setPositions(positions);mesh.setNormals(normals);mesh.update();
    };
}
