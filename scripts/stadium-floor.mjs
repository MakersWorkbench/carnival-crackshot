// Reuse the shipped avenue's exact turf, two boardwalks, kerbs, UVs and baked wear.
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptEncoder,MeshoptDecoder} from "meshoptimizer";
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const path="models/midway.glb",doc=await io.read(path),root=doc.getRoot();
if(root.getExtras().stadiumFloor)process.exit(0);
const source=root.listNodes().find(n=>n.getName()==="Gallery and boardwalk surfaces");
const floor=doc.createMesh("Stadium Walk • original avenue floor");
const matrix=source.getWorldMatrix();
const scene=root.listScenes()[0];
let turf, planks=0;
for(const prim of source.getMesh().listPrimitives()){
    const name=prim.getMaterial()?.getName();
    if(name==="Straw-strewn walk"){turf=prim;floor.addPrimitive(prim.clone());continue;}
    if(!/^Walnut board \d|^Oiled walnut/.test(name))continue;
    const pos=prim.getAttribute("POSITION"),indices=prim.getIndices().getArray(), keep=[];
    const eligible=new Map();
    function onDeck(i){
        if(!eligible.has(i)){
            const v=pos.getElement(i,[]), world=k=>matrix[k]*v[0]+matrix[k+4]*v[1]+matrix[k+8]*v[2]+matrix[k+12];
            const y=world(1),z=world(2);
            eligible.set(i,y>=-.15 && y<=.051 && ((z>=2.99&&z<=6.27)||(z>=14.74&&z<=18.38)));
        }
        return eligible.get(i);
    }
    for(let i=0;i<indices.length;i+=3)if(onDeck(indices[i])&&onDeck(indices[i+1])&&onDeck(indices[i+2]))keep.push(indices[i],indices[i+1],indices[i+2]);
    if(keep.length){planks+=keep.length/3;floor.addPrimitive(prim.clone().setIndices(prim.getIndices().clone().setArray(new indices.constructor(keep))));}
}
if(!turf||planks<100)throw new Error("Original avenue floor not found");
const n=doc.createNode("Stadium Walk").setMesh(floor).setMatrix(source.getWorldMatrix());
const translation=n.getTranslation();n.setTranslation([translation[0],translation[1],translation[2]+36]);scene.addChild(n);
// A narrow strip of the same grass covers the connecting passage. Retain the source UV density.
const p=turf.getAttribute("POSITION"),uv=turf.getAttribute("TEXCOORD_0"),arr=turf.getIndices().getArray();
const v=i=>{const a=p.getElement(i,[]);return [0,2].map(k=>matrix[k]*a[0]+matrix[k+4]*a[1]+matrix[k+8]*a[2]+matrix[k+12]);};
const [a,b,c]=[arr[0],arr[1],arr[2]], [A,B,C]=[a,b,c].map(v), [ua,ub,uc]=[a,b,c].map(i=>uv.getElement(i,[]));
const det=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);
const vertices=[[-1.88,18.3],[-1.88,39.06],[1.28,39.06],[1.28,18.3]];
const uvs=vertices.flatMap(([x,z])=>{
    const s=((x-A[0])*(C[1]-A[1])-(z-A[1])*(C[0]-A[0]))/det;
    const t=((B[0]-A[0])*(z-A[1])-(B[1]-A[1])*(x-A[0]))/det;
    return ua.map((value,i)=>value+s*(ub[i]-value)+t*(uc[i]-value));
});
const attr=(type,values)=>doc.createAccessor().setType(type).setArray(values).setBuffer(root.listBuffers()[0]);
const strip=doc.createPrimitive().setMaterial(turf.getMaterial())
    .setAttribute("POSITION",attr("VEC3",new Float32Array(vertices.flatMap(([x,z])=>[x,-.058,z]))))
    .setAttribute("NORMAL",attr("VEC3",new Float32Array(vertices.flatMap(()=>[0,1,0]))))
    .setAttribute("TEXCOORD_0",attr("VEC2",new Float32Array(uvs)))
    .setIndices(attr("SCALAR",new Uint16Array([0,1,2,0,2,3])));
scene.addChild(doc.createNode("Stadium passage turf").setMesh(doc.createMesh().addPrimitive(strip)));
root.setExtras({...root.getExtras(),stadiumFloor:true});await io.write(path,doc);
console.log("Copied both decks and kerbs:",planks,"triangles, plus the full straw walk.");
