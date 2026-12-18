// Sample the shipped characters' glTF keys offline. Blender writes incoming
// tangent, value, outgoing tangent for each CUBICSPLINE key, in seconds.
function sampler(channel){
    const src=channel.getSampler(),time=src.getInput().getArray(),out=src.getOutput();
    const cubic=src.getInterpolation()==="CUBICSPLINE",path=channel.getTargetPath();
    const target=channel.getTargetNode();
    const key=(i,k=0)=>out.getElement(cubic?3*i+1+k:i,[]);
    return t=>{
        let i=0;
        while(i+1<time.length&&time[i+1]<=t)i++;
        const v=key(i);
        if(t>time[i]&&i+1<time.length&&src.getInterpolation()!=="STEP"){
            const dt=time[i+1]-time[i],u=(t-time[i])/dt,b=key(i+1);
            if(cubic){
                const m=key(i,1),n=key(i+1,-1);
                for(let k=0;k<v.length;k++){
                    v[k]+=(b[k]-v[k])*u*u*(3-2*u)+dt*u*(1-u)*((1-u)*m[k]-u*n[k]);
                }
            }else{
                const sign=path==="rotation"&&v.reduce((sum,x,j)=>sum+x*b[j],0)<0?-1:1;
                for(let k=0;k<v.length;k++)v[k]+=(sign*b[k]-v[k])*u;
            }
        }
        if(path==="translation")target.setTranslation(v);
        if(path==="scale")target.setScale(v);
        if(path==="rotation"){
            const len=Math.hypot(...v);
            target.setRotation(v.map(c=>c/len));
        }
    };
}

export function clip(root,name){
    const anim=root.listAnimations().find(a=>a.getName()===name);
    if(!anim)throw Error("Missing guest motion "+name);
    const channels=anim.listChannels(),apply=channels.map(sampler);
    const duration=Math.max(...channels.map(c=>c.getSampler().getInput().getArray().at(-1)));
    return {duration,sample(t){for(const write of apply)write(t);}};
}
