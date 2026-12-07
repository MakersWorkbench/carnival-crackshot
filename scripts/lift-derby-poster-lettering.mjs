// Splash & Dash: the PAPER PUNCH playbill (upper right of the back wall) printed its title and
// tagline at the same depth as the cream mat strips that crop the sunburst, so the letters
// z-fought with the mat (2026-12-07). Bring that poster's lettering 1 cm forward in the shipped
// export; Assets/Booth/derby_details.py now builds the paper-kind lettering at z+.13 to match.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const path='models/lobster-derby.glb', doc=await io.read(path);
if(doc.getRoot().getExtras()?.posterLetteringLifted){console.log('already lifted');process.exit(0);}
const X=4.3, LIFT=.01;  // paper poster centre (booth-local x), lift toward the player (+z)
let moved=0;
for(const node of doc.getRoot().listNodes()){
    if(!/lettering$/.test(node.getName()))continue;
    const m=node.getWorldMatrix();
    for(const prim of node.getMesh()?.listPrimitives()??[]){
        const pos=prim.getAttribute('POSITION'),v=[];
        let copy=null;
        for(let i=0;i<pos.getCount();i++){
            pos.getElement(i,v);
            const w=k=>m[k]*v[0]+m[k+4]*v[1]+m[k+8]*v[2]+m[k+12];
            const x=w(0),y=w(1),z=w(2);
            if(Math.abs(x-X)<.62&&y>4.2&&y<5.85&&z>-3.93&&z<-3.88){
                if(!copy){copy=pos.clone();prim.setAttribute('POSITION',copy);}
                // Lettering nodes are stood up 90 degrees about x; rotations are orthonormal,
                // so the local offset is the transpose applied to the world +z lift.
                for(let k=0;k<3;k++)v[k]+=m[4*k+2]*LIFT;
                copy.setElement(i,v);moved++;
            }
        }
    }
}
doc.getRoot().setExtras({...(doc.getRoot().getExtras()||{}),posterLetteringLifted:true});
if(moved)await io.write(path,doc);
console.log({moved});
