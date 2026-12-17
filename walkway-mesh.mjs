// Subtract every earlier footprint before adding a new piece of straw.
// Adjacent paths therefore share edges, not faces, even at acute forks.
const cross=([x,z],[u,v],[p,q])=>(u-x)*(q-z)-(v-z)*(p-x);
const bounds=p=>[Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),
    Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[1]))];
const overlaps=(a,b)=>a[0]<b[1]&&a[1]>b[0]&&a[2]<b[3]&&a[3]>b[2];

function subtract(subject,mask){
    const outside=[];
    let inside=subject;
    for(let i=0;i<mask.length&&inside.length>2;i++){
        const a=mask[i],b=mask[(i+1)%mask.length],keep=[],cut=[];
        let p=inside.at(-1),d=cross(a,b,p);
        for(const q of inside){
            const e=cross(a,b,q);
            if((d<0)!==(e<0)){
                const u=d/(d-e);
                const hit=[p[0]+u*(q[0]-p[0]),p[1]+u*(q[1]-p[1])];
                cut.push(hit);keep.push(hit);
            }
            (e<0?cut:keep).push(q);
            p=q;d=e;
        }
        if(cut.length>=3)outside.push(cut);
        inside=keep;
    }
    return outside;
}

export function walkwayMesh(paths){
    const pos=[],nor=[],uv=[],idx=[],covered=[],vertices=new Map();
    function index([x,z]){
        const key=Math.round(x*1e5)+","+Math.round(z*1e5);
        if(!vertices.has(key)){
            vertices.set(key,pos.length/3);
            pos.push(x,.019,z);nor.push(0,1,0);uv.push(x*.417,z*.417);
        }
        return vertices.get(key);
    }
    function pave(poly){
        const box=bounds(poly);
        let pieces=[poly];
        for(const item of covered){
            if(overlaps(box,item.box))pieces=pieces.flatMap(p=>subtract(p,item.poly));
        }
        covered.push({poly,box});
        for(const p of pieces)for(let i=2;i<p.length;i++){
            if(cross(p[0],p[i-1],p[i])<1e-6)continue;
            const a=index(p[0]),b=index(p[i]),c=index(p[i-1]);
            if(a!==b&&b!==c&&c!==a)idx.push(a,b,c);
        }
    }
    const ends=new Map();
    for(const line of paths)for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[u,v]=line[i],width=1.5,l=Math.hypot(u-x,v-z);
        const dx=(v-z)/l*width,dz=(x-u)/l*width;
        pave([[x+dx,z+dz],[u+dx,v+dz],[u-dx,v-dz],[x-dx,z-dz]]);
        ends.set(x+","+z,[x,z]);ends.set(u+","+v,[u,v]);
    }
    for(const [x,z] of ends.values())pave(Array.from({length:16},(_,i)=>{
        const a=Math.PI*i/8;
        return [x+1.5*Math.cos(a),z+1.5*Math.sin(a)];
    }));
    return {pos,nor,uv,idx};
}
