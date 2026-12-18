import {Mesh,Texture} from "playcanvas";
import meshUrl from "./textures/guests.bin?url";
import clothUrl from "./textures/guests.webp";

// Interleave the atlas coordinates and pivot weights once at load. Near and
// distant versions share materials and poses, differing only in triangle count.
export async function loadGuests(device){
    const sheet=new Image();sheet.src=clothUrl;
    const [bytes]=await Promise.all([fetch(meshUrl).then(r=>r.arrayBuffer()),sheet.decode()]);
    const atlas=new Texture(device,{name:"Costume atlas",mipmaps:true,anisotropy:4});
    atlas.setSource(sheet);
    const meshes=[];
    let offset=0;
    for(let i=0;i<3;i++){
        const [n,near,far]=new Uint32Array(bytes,offset,3);offset+=12;
        const buffer=new Float32Array(bytes,offset,n*18);offset+=buffer.byteLength;
        function read(start,num){
            const result=new Float32Array(n*num);
            for(let k=0;k<n;k++)for(let j=0;j<num;j++)result[k*num+j]=buffer[k*18+start+j];
            return result;
        }
        const positions=read(0,3),normals=read(3,3),atlas=read(6,4),joints=read(10,4),weights=read(14,4);
        for(const count of [near,far]){
            const mesh=new Mesh(device);
            mesh.setPositions(positions);mesh.setNormals(normals);mesh.setColors(atlas);
            mesh.setUvs(0,joints,4);mesh.setUvs(1,weights,4);
            mesh.setIndices(new Uint32Array(bytes,offset,count));offset+=count*4;
            mesh.update();meshes.push(mesh);
        }
    }
    return {meshes,atlas};
}
