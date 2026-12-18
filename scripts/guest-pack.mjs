// Keep all four skin influences in the neutral, clothed pose and atlas the costumes from the user's existing game assets.
// node scripts/guest-pack.mjs "path/to/Combat game/game/assets"
import {clip} from "./guest-motion.mjs";
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptDecoder,MeshoptSimplifier} from "meshoptimizer";
import {Mat4} from "playcanvas";
import sharp from "sharp";
import {writeFile} from "node:fs/promises";
import {join} from "node:path";
await Promise.all([MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder});
const layers=[],chunks=[],rigs=[];
const round=v=>Math.round(v*100000)/100000;
for(const [id,name] of ["sam","maya","jordan"].entries()){
    const root=(await io.read(join(process.argv[2],"evac-"+name+".glb"))).getRoot();
    const skin=root.listSkins()[0],joints=skin.listJoints();
    const rest=clip(root,"Idle_Standing"),walk=clip(root,"Walk_Brisk");
    rest.sample(0);
    const names=joints.map(j=>j.getName());
    const bind=joints.map(j=>j.getWorldTranslation().map(round));
    // The source walk clip contains two strides. Keep the hip, upper body
    // and wrist channels for one stride. Ground contact is solved at runtime.
    const markers=Array.from({length:32},(_,i)=>{
        walk.sample(walk.duration*i/64);
        const [hips,chest,l,r,head]=[5,8,12,32,51].map(k=>joints[k].getWorldTranslation());
        return [hips[0],chest[0]-hips[0],l[2]-r[2],head[0]-chest[0],head[2]-hips[2]].map(round);
    });
    rest.sample(0);
    rigs.push({name,names,bind,markers});
    const matrices=joints.map((j,i)=>new Mat4().mul2(new Mat4().set(j.getWorldMatrix()),new Mat4().set(skin.getInverseBindMatrices().getElement(i,[]))).data);
    const data=[],indices=[];
    for(const mesh of root.listMeshes())for(const p of mesh.listPrimitives()){
        const mat=p.getMaterial(),label=mat.getName(),tex=mat.getBaseColorTexture();
        const pos=p.getAttribute("POSITION"),norm=p.getAttribute("NORMAL"),uv=p.getAttribute("TEXCOORD_0");
        const joint=p.getAttribute("JOINTS_0"),weight=p.getAttribute("WEIGHTS_0");
        const base=data.length/18;
        const upper=/top|business/.test(label),lower=/bottom|trousers/.test(label);
        const kind=upper?1:lower?2:/body\.body/.test(label)?3:/hair|afro|ponytail|short01/i.test(label)?4:0;
        const tile=layers.length;
        if(tex){
            const size=512;
            const input=await sharp(tex.getImage()).resize(size,size,{fit:"fill"}).ensureAlpha().png().toBuffer();
            layers.push({input,top:Math.floor(tile/4)*size,left:(tile%4)*size});
        }

        for(let i=0;i<pos.getCount();i++){
            const [x,y,z]=pos.getElement(i,[]),[nx,ny,nz]=norm.getElement(i,[]);
            const js=joint.getElement(i,[]),ws=weight.getElement(i,[]),v=[0,0,0,0,0,0];
            for(let j=0;j<4;j++){
                if(!ws[j])continue;
                const m=matrices[js[j]];
                for(let k=0;k<3;k++){
                    v[k]+=ws[j]*(m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12]);
                    v[k+3]+=ws[j]*(m[k]*nx+m[k+4]*ny+m[k+8]*nz);
                }
            }
            const [s,t]=uv?.getElement(i,[])??[0,0];
            // Bell bottoms, with the shape following the calf and ankle.
            if(lower||upper&&id===2&&y<.93){
                const flare=Math.max(0,.39-y)*1.45;
                v[0]+=(v[0]-Math.sign(x)*[.20,.18,.21][id])*flare;
                v[2]+=(v[2]-.03)*flare;
            }
            const order=[0,1,2,3].sort((a,b)=>ws[b]-ws[a]);
            const sum=ws.reduce((a,b)=>a+b,0);
            data.push(...v,s,t,tex?tile:-1,kind,...order.map(j=>js[j]),...order.map(j=>ws[j]/sum));
        }
        for(const i of p.getIndices().getArray())indices.push(base+i);
    }
    // Accessories use the head joint. Extra material slots turn on per visitor.
    function turned(kind,cx,cy,cz,profile,n=20){
        let base=data.length/18;
        for(let i=0;i<profile.length;i++){
            const [y,rx,rz]=profile[i];
            for(let j=0;j<n;j++){
                const a=j*2*Math.PI/n,c=Math.cos(a),s=Math.sin(a);
                data.push(cx+rx*c,cy+y,cz+rz*s,c,.48,s,j/n,i/profile.length,-1,kind,51,0,0,0,1,0,0,0);
                const k=base+j,l=base+(j+1)%n;
                if(i)indices.push(k-n,l-n,l,l,k,k-n);
            }
            base+=n;
        }
    }
    const head=[1.65,1.54,1.70][id],z=[.151,.141,.161][id];
    turned(5,0,head,.049,[[.079,0,0],[.073,.164,.182],[.082,.164,.182],[.088,.115,.129],[.159,.088,.109],[.16,0,0]]);
    turned(6,0,head,.049,[[.089,.116,.13],[.114,.107,.125]]);
    for(const s of [-1,1]){
        turned(7,.034*s,head,z,[[.025,.002,.001],[.018,.024,.004],[0,.031,.007],[-.021,.024,.004],[-.025,.002,.001]]);
        turned(8,.067*s,head,.098,[[0,.003,.054],[.005,.003,.054]],8);
    }
    turned(8,0,head,z,[[.006,.014,.003],[.01,.014,.003]]);
    const bytes=arr=>Buffer.from(arr.buffer);
    const buf=new Float32Array(data),full=new Uint32Array(indices);
    const [far]=MeshoptSimplifier.simplify(full,buf,18,4800,.04,["Permissive"]);
    chunks.push(bytes(new Uint32Array([data.length/18,indices.length,far.length])),bytes(buf),bytes(full),bytes(far));
    console.log(name,indices.length/3,far.length/3);
}

await sharp({create:{width:2048,height:3072,channels:4,background:"#00000000"}}).composite(layers).webp({quality:91}).toFile("textures/guests.webp");
await writeFile("textures/guests.bin",Buffer.concat(chunks));
await writeFile("textures/guest-rigs.json",JSON.stringify(rigs)+"\n");
