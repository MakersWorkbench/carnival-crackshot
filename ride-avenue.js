import {broadleaf} from "./park-trees.mjs";
import {BLEND_NONE,VertexBuffer,VertexFormat,BUFFER_DYNAMIC,Vec3,Asset,Entity,Mesh,MeshInstance,StandardMaterial,Texture,CULLFACE_NONE} from "playcanvas";
import {brass as gold} from "./ride-materials.js";
import {benches,benchRails,clearFront} from "./park-stops.mjs";
import {gates,paths,onTrail} from "./park-map.mjs";
import {batchStatic} from "./static-batch.js";
import tree from "./models/tree.glb?url";
import shrub from "./models/shrub.glb?url";
import bench from "./models/bench.glb?url";
import lamp from "./models/lamp.glb?url";

const boards=[...gates,
    {x:-46,z:10.75,name:"Coasters & Rides",heading:-90},
    {x:39,z:6,name:"Tiny Tank Rally",heading:90},
    {x:39,z:15.28,name:"Golden Gallop",heading:90},
    {x:-46,z:56.95,name:"Backwoods Bolt",heading:-90}];

function at(g,x,y,z=0){
    const a=g.heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    return [g.x+x*c-z*s,y,g.z+x*s+z*c];
}

// Porcelain lettering, gold leaf rules and chaser sockets. One atlas and
// one mesh for every entrance, with the supports batched into the ride steel.
function signs(device,parent){
    const sheet=document.createElement("canvas");sheet.width=3072;sheet.height=1280;
    const c=sheet.getContext("2d"),pos=[],uv=[],idx=[];
    const cream="#fff1bc",gold="#eab250";
    boards.forEach((g,i)=>{
        const col=i%4,row=Math.floor(i/4),paint=["#922129","#124451","#244136","#68233b"][i%4];
        c.save();c.translate(col*768,row*256);
        c.fillStyle="#3f171a";c.fillRect(0,0,768,256);
        const grad=c.createLinearGradient(0,0,0,256);
        for(const [k,v] of [[0,"#ca6e31"],[.11,paint],[.56,paint],[1,"#250f19"]])grad.addColorStop(k,v);
        c.fillStyle=grad;c.fillRect(7,7,754,242);
        c.lineWidth=5;c.strokeStyle=gold;c.strokeRect(16,16,736,224);
        c.lineWidth=2;c.strokeStyle=cream;c.strokeRect(24,24,720,208);
        c.textAlign="center";c.textBaseline="middle";
        c.fillStyle=gold;c.font="bold 24px Georgia";
        c.fillText(i>=gates.length?"★   THIS WAY   ★":g.duration?"★   MIDWAY   •   RIDES   ★":g.name==="Tiny Tank Rally"?"★   JUNIOR CIRCUIT   ★":"★   FRONT ROW   ★",384,57);
        c.font="900 82px Rockwell, Georgia, serif";
        const title=g.name.toUpperCase();
        c.lineWidth=7;c.strokeStyle="#381623";c.strokeText(title,384,138,662);
        c.fillStyle="#bf6e32";c.fillText(title,384,137,662);
        c.fillStyle=cream;c.fillText(title,384,132,662);
        c.font="bold 23px Georgia";c.fillStyle=gold;
        c.fillText(i>=gates.length?"✦    FOLLOW THE LIGHTS    ✦":"✦    STEP RIGHT UP    ✦",384,202);
        for(const d of [-1,1])for(let j=0;j<3;j++){
            c.fillStyle=cream;c.beginPath();c.arc(384+d*(212+j*34),201,5-j,0,Math.PI*2);c.fill();
        }
        c.restore();
        for(const face of [-1,1]){
            const n=pos.length/3;
            for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
                pos.push(...at(g,face*(u-.5)*4.32,4.14-v*1.44,face*.137));
                uv.push((col+u)/4,(row+v)/5);
            }
            idx.push(n,n+1,n+2,n,n+2,n+3);
        }
    });
    const map=new Texture(device,{name:"Ride marquees",srgb:true,mipmaps:true,anisotropy:8});map.setSource(sheet);
    const mat=new StandardMaterial();mat.diffuseMap=map;mat.emissiveMap=map;
    mat.emissive.set(.75,.64,.49);mat.cull=CULLFACE_NONE;mat.update();
    const mesh=new Mesh(device);mesh.setPositions(pos);mesh.setUvs(0,uv);mesh.setIndices(idx);
    mesh.setNormals(pos.map((_,i)=>i%3===2?1:0));mesh.update();
    const e=new Entity("Ride nameplates");
    e.addComponent("render",{meshInstances:[new MeshInstance(mesh,mat)],castShadows:false});
    parent.addChild(e);
    return ()=>{mat.destroy();map.destroy();};
}

export function porticos(g){
    const red=[.57,.026,.015],cream=[1,.77,.39],blue=[.016,.134,.199];
    boards.forEach((b,i)=>{
        const paint=i%2?blue:red;
        const p=(x,y,z)=>at(b,x,y,z);
        g.beam(p(-2.24,3.43),p(2.24,3.43),1.57,paint,.24);
        for(const s of [-1,1]){
            const x=s*1.76;
            g.beam(p(x,-.1),p(x,3.32),.157,paint);
            g.beam(p(x,0),p(x,.51),.32,blue);
            g.beam(p(x,1.9),p(x-s*.69,2.7),.095,gold);
            for(const h of [.08,.47,.59,1.87,2.58])g.beam(p(x,h),p(x,h+.061),.234,gold);
            for(let k=0;k<8;k++)g.lamp(p(x,.8+k*.22,.111),cream,k/7,.055);
            for(let k=0;k<=20;k++)g.lamp(p(-2.12+k*.212,3.42+s*.806,.15),cream,k/8,.075);
            g.beam(p(-2.23,3.42+s*.77,.1),p(2.23,3.42+s*.77,.1),.072,gold);
            g.lamp(p(s*2.21,3.42,.16),cream,.2,.125);
        }
    });
    // Festoon ropes along the ride avenues. Both edges give a clear sense
    // of direction even when a path turns out of sight behind a stall.
    for(const bench of benches){
        const points=benchRails(bench);
        for(let i=0;i<points.length;i++){
            const [x,,z]=points[i];
            g.beam([x,-.095,z],[x,.84,z],.086,red);
            g.beam([x,.72,z],[x,.81,z],.117,gold);
            g.lamp([x,.88,z],cream,i/6,.081);
            if(!i)continue;
            const [u,,v]=points[i-1];
            const rope=t=>[u+(x-u)*t,.704-.124*Math.sin(t*Math.PI),v+(z-v)*t];
            for(let k=0;k<6;k++)g.beam(rope(k/6),rope((k+1)/6),.033,gold);
        }
    }
    for(const line of paths.slice(0,3)){
        for(let i=1;i<line.length;i++){
            const [x,z]=line[i-1],[u,v]=line[i],dx=u-x,dz=v-z,l=Math.hypot(dx,dz);
            for(const side of [-1,1]){
                const f=(t,h)=>[x+t*dx-side*dz/l*1.82,h,z+t*dz+side*dx/l*1.82];
                const n=Math.ceil(l/3.5);
                for(let j=0;j<n;j++){
                    const a=j/n,b=(j+1)/n;
                    const [mx,,mz]=f((a+b)/2,0);
                    if(onTrail(mx,mz,1.55)||onTrail(f(a,0)[0],f(a,0)[2],1.53)||onTrail(f(b,0)[0],f(b,0)[2],1.53))continue;
                    if([0,.2,.4,.6,.8,1].some(t=>{
                        const [u,,v]=f(a+(b-a)*t,0);
                        return !clearFront(u,v,.18);
                    }))continue;
                    const point=f(a,0);
                    if(boards.some(g=>Math.hypot(g.x-point[0],g.z-point[2])<3.65))continue;
                    g.beam(f(a,-.08),f(a,.88),.104,red);
                    g.lamp(f(a,.89),cream,j/5,.092);
                    for(let k=0;k<4;k++){
                        const rope=h=>f((j+h/4)/n,.74-.19*Math.sin(Math.PI*h/4));
                        g.beam(rope(k),rope(k+1),.033,gold);
                    }
                    g.beam(f(b,-.08),f(b,.78),.083,blue);
                }
            }
        }
    }
}

export function avenue(app,parent,fetchModel){
    const cleanup=signs(app.graphicsDevice,parent);
    const assets=[],handles=[];
    const trees=broadleaf;
    const shrubs=trees.flatMap(([x,z])=>[[x,z,32],[x+1,z-.55,164],[x-.58,z+.79,215]]);
    for(const [x,z,r] of [[69,-12,6.6],[-63,23,3.8],[-69,49,14.2],[60,31,9.3],[14,100,6.6]]){
        for(let i=0;i<24;i++){
            const a=i*Math.PI/12,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r;
            if(!onTrail(u,v,3))shrubs.push([u,v,180*i/12]);
        }
    }
    function grove(asset,file,locations){
        const e=asset.resource.instantiateRenderEntity();
        parent.addChild(e);
        const camera=parent.findByName("Player camera");
        const trees=file==="tree",radius=trees?7.2:3.72;
        const placements=locations.map(([x,z,yaw],i)=>{
            const scale=trees?1.23+(i*19%9)*.082:1.22;
            e.setLocalPosition(x,-.1,z);e.setLocalEulerAngles(0,yaw??i*137,0);e.setLocalScale(scale,scale,scale);
            return {center:new Vec3(x,trees?4.1:.28,z),radius,matrix:e.getWorldTransform().clone().data};
        });
        e.setLocalPosition(0,0,0);e.setLocalEulerAngles(0,0,0);e.setLocalScale(1,1,1);
        const vb=new VertexBuffer(app.graphicsDevice,VertexFormat.getDefaultInstancingFormat(app.graphicsDevice),locations.length,{usage:BUFFER_DYNAMIC});
        const data=new Float32Array(locations.length*16),instances=[];
        for(const r of e.findComponents("render")){
            r.castShadows=false;
            for(const mi of r.meshInstances){
                const m=mi.material;
                // Draw leaf cut-outs in the opaque pass. Blending a forest as
                // one object made the trees look bare at grazing angles.
                const foliage=!trees||/leaves/i.test(m.name);
                if(foliage){
                    m.blendType=BLEND_NONE;m.depthWrite=true;
                    // The WebP branch atlas is RGB: gaps between the actual
                    // leaves are black, not a fourth channel. Test the green
                    // coverage to avoid opaque rectangles around the leaves.
                    if(trees){m.alphaTest=.037;m.opacityMap=m.diffuseMap;m.opacityMapChannel="g";}
                }
                m.emissiveMap=m.diffuseMap;
                if(foliage)m.emissive.set(.26,.32,.27);
                else m.emissive.set(.15,.102,.069);
                m.update();
                mi.setInstancing(vb);mi.cull=false;instances.push(mi);
            }
        }
        const handle=app.on("prerender",()=>{
            let count=0;
            // Keep silhouettes at every distance, even at the crest of a lift.
            for(const p of placements)if(camera.camera.frustum.containsSphere(p))data.set(p.matrix,16*count++);
            for(const mi of instances){mi.visible=count>0;mi.instancingCount=count;}
            if(count)vb.setData(data);
        });
        handles.push(()=>{handle.off();vb.destroy();});
    }
    const lamps=[[-48.35,7],[-47.7,19],[-48.25,28.7],[-49,36],[-54,46],[-47.56,60.21],[-46.6,65],[-60,70],[-69.5,68.3],[-38.89,72.73],[-25.95,75.51],[-15.92,77.7],[-6.56,86.12],[8,86],[23,88],[34,89],
        [-48,-7],[-47,-15],[-42,-22],[-31,-24],[-20,-26],[-8,-24],[2.94,-24.94],[12.64,-18.68],[28,-23.28],[37.33,-15.51],[42,-6],[49,3],[45,13],[45,22],[44.83,30.5]];
    async function furniture(url,file,locations){
        const src=await fetchModel(url);
        const asset=new Asset(file,"container",{url:src,filename:file+".glb"});
        assets.push(asset);
        await new Promise((ok,fail)=>{asset.once("load",ok);asset.once("error",fail);app.assets.add(asset);app.assets.load(asset);});
        if(file==="tree"||file==="shrub")return grove(asset,file,locations);
        const nodes=locations.map(([x,z,yaw=0])=>{
            const e=asset.resource.instantiateRenderEntity();parent.addChild(e);
            e.setLocalPosition(x,-.063,z);e.setLocalEulerAngles(0,yaw,0);
            if(file==="bench")e.setLocalScale(1.42,1.1,1.2);
            for(const r of e.findComponents("render")){
                r.castShadows=false;
                for(const {material:m} of r.meshInstances)if(/glass|bulb/.test(m.name)){
                    m.emissive.set(3.9,1.95,.68);m.emissiveMap=null;m.update();
                }
            }
            return e;
        });
        batchStatic(app,"Ride path "+file,nodes);
    }
    const loaded=Promise.all([furniture(bench,"bench",benches.map(({x,z,heading})=>[x,z,heading])),furniture(lamp,"lamp",lamps),furniture(tree,"tree",trees),furniture(shrub,"shrub",shrubs)]);
    return {loaded,destroy(){cleanup();for(const f of handles)f();for(const a of assets){app.assets.remove(a);a.unload();}}};
}
