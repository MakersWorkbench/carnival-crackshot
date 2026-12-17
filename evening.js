import {mountForest} from "./park-forest.js";
import {depthIncludes,depthOutput} from "./park-depth.js";
import {Entity,Mesh,MeshInstance,ShaderMaterial,SEMANTIC_POSITION,SEMANTIC_COLOR,CULLFACE_NONE} from "playcanvas";

const {PI,sin,cos,exp}=Math,turn=PI*2;
function randomSource(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));

// Paint once, not a raymarch per frame. Tile the cloud noise around the
// horizon and sample the star belt on a sphere so the zenith has no seam.
export function paintEvening(){
    const rng=randomSource(617),noise=new Float32Array(256*256);
    for(let i=0;i<noise.length;i++)noise[i]=rng();
    function value(x,y,period){
        const i=Math.floor(x),j=Math.floor(y);
        const a=i%period,b=(i+1)%period,u=(j&255)*256,v=((j+1)&255)*256;
        x-=i;y-=j;x*=x*(3-2*x);y*=y*(3-2*y);
        return mix(mix(noise[u+a],noise[u+b],x),mix(noise[v+a],noise[v+b],x),y);
    }
    function cloud(u,v){
        let sum=0;
        for(let p=8;p<=256;p*=2)sum+=value(u*p,v*p,p)*4/p;
        return sum;
    }
    const sky=document.createElement("canvas"),c=sky.getContext("2d");
    sky.width=4096;sky.height=2048;
    const g=c.createLinearGradient(0,0,0,1090);
    for(const [t,col] of [[0,"#101634"],[.37,"#1d295f"],[.63,"#454781"],[.78,"#91659a"],
        [.86,"#eb8882"],[.932,"#ffc58c"],[1,"#735477"]])g.addColorStop(t,col);
    c.fillStyle=g;c.fillRect(0,0,4096,2048);
    const field=document.createElement("canvas"),ctx=field.getContext("2d");
    field.width=2048;field.height=540;
    const pixels=ctx.createImageData(2048,540),p=pixels.data;
    const belt=(u,a)=>Math.abs(.28*cos(a)+.96*sin(a)*cos(turn*u+.43));
    for(let y=0;y<540;y++)for(let x=0;x<2048;x++){
        const u=x/2048,v=y/512,i=4*(2048*y+x),a=v*PI/2;
        const f=cloud(u,v*1.45),d=belt(u,a)+.13*(f-.5);
        const stars=exp(-d*d*30)*clamp((.88-v)*2.4)*clamp(2.4*f-.54);
        if(v<.52){
            p[i]=159;p[i+1]=176;p[i+2]=245;p[i+3]=stars*98;continue;
        }
        const w=cloud(u,v*2.7+.077*f+.015*sin(turn*u*4));
        const mass=w+.55*f-.78;
        const edge=clamp(1.7-15*mass)*clamp((v-.52)*3.1);
        const cover=clamp(mass*11)*clamp((v-.52)*6)*clamp((.98-v)*14);
        const nebula=stars*98*(1-cover),alpha=215*cover+nebula;
        const blend=nebula/Math.max(alpha,.001);
        p[i]=mix(mix(66,255,edge),159,blend);p[i+1]=mix(mix(54,158,edge),176,blend);
        p[i+2]=mix(mix(112,126,edge),245,blend);p[i+3]=alpha;
    }
    ctx.putImageData(pixels,0,0);c.drawImage(field,0,0,4096,1080);
    function glow(x,y,r,col){
        const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,"transparent");
        c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
    c.globalCompositeOperation="lighter";
    for(let i=0;i<22000;i++){
        const a=Math.acos(rng()),u=rng(),x=u*4096,y=a*2048/PI;
        if(y>820||rng()>.19+.79*exp(-55*belt(u,a)**2))continue;
        const r=.42+1.94*rng()**10;
        c.globalAlpha=clamp((820-y)/420)*(.3+rng()*.7);
        c.fillStyle=i%4?"#ffeac9":"#92eaff";
        const w=r/Math.max(.06,sin(a));c.fillRect(x-w/2,y-r/2,w,r);
        if(r>2.08){
            glow(x,y,10,"#86c4ffaf");
            c.fillStyle="#ffedca88";c.fillRect(x-.45,y-4,.9,8);c.fillRect(x-4,y-.45,8,.9);
        }
    }
    c.globalAlpha=1;
    const x=1710,y=688;
    glow(x,y,202,"#ffbe772e");glow(x,y,92,"#ffcc7c77");
    c.globalCompositeOperation="source-over";
    c.save();c.translate(x,y);c.scale(1.15,1);
    c.beginPath();c.arc(0,0,37,0,turn);c.clip();c.fillStyle="#fff6ca";c.fillRect(-40,-40,80,80);
    for(let i=0;i<73;i++){
        c.beginPath();c.arc(rng()*70-35,rng()*70-35,1+rng()**3*9,0,turn);c.fillStyle="#e08a5322";c.fill();
    }
    c.restore();
    return sky;
}

// Rings of distant hills and a lit valley town share
// one unlit vertex-colour draw. Skyline geometry gives parallax from the lifts.
export function landscape(app,world){
    const positions=[],colors=[],indices=[],rand=randomSource(79);
    const pt=(a,r,y)=>[cos(a)*r,y,26+sin(a)*r];
    function quad(a,b,c,d,paint,top=paint){
        const i=positions.length/3;
        positions.push(...a,...b,...c,...d);colors.push(...paint,1,...paint,1,...top,1,...top,1);
        indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function ring(r,base,amp,lo,hi){
        const edge=[];
        for(let i=0;i<320;i++){
            const a=i/320*turn;
            edge.push(pt(a,r,base+amp*(.3*sin(7*a+r)+.18*cos(22*a)+.11*sin(a*37+r)+.16*rand())));
        }
        edge.forEach((v,i)=>{const a=turn*i/320,b=turn*(i+1)/320;
            quad(pt(a,r-48,-2),pt(b,r-48,-2),edge[(i+1)%320],v,lo,hi);});
    }
    const dusk=[.033,.035,.075];
    ring(294,32,31,[.18,.088,.178],[.34,.163,.246]);
    ring(248,19,17,[.102,.058,.116],[.19,.098,.19]);
    ring(202,11,10,dusk,[.11,.064,.125]);
    // Roofs, glowing windows, backlit steeples and a winding road.
    for(let i=0;i<270;i++){
        const a=i/270*turn,r=144+rand()*33,h=3+rand()**3*16,w=.009+rand()*.019;
        const wall=rand()<.42?[.059,.045,.086]:dusk;
        const p=(u,v,d=0)=>pt(a+u*w,r+d,v);
        quad(p(-1,-1),p(1,-1),p(1,h),p(-1,h),wall);
        for(const s of [-1,1])quad(p(s,-1),p(s,-1,6),p(s,h,6),p(s,h),wall);
        quad(p(-1,h),p(1,h),p(1,h,6),p(-1,h,6),[.105,.068,.091]);
        if(i%13===0)quad(p(-1,h),p(1,h),p(0,h+6),p(0,h+6),wall);
        for(let y=1;y<h-.9;y+=2)for(let u=-.74;u<=.75;u+=.47){
            if(rand()>.42)continue;
            quad(p(u,y,-.1),p(u+.19,y,-.1),p(u+.19,y+.8,-.1),p(u,y+.8,-.1),
                rand()<.8?[1.24,.51,.168]:[.21,.48,.77]);
        }
    }
    for(let i=0;i<240;i++){
        const a=i/240*turn,b=(i+1)/240*turn;
        const road=(a,d,y)=>pt(a,128+sin(7*a)*5+d,y);
        quad(road(a,0,0),road(b,0,0),road(b,6,0),road(a,6,0),dusk);
        quad(road(a,2.9,.05),road(a+.009,2.9,.05),road(a+.009,3.1,.05),road(a,3.1,.05),[.5,.32,.11]);
        if(i%3)continue;
        quad(road(a,0,0),road(a+.0014,0,0),road(a+.0014,0,5),road(a,0,5),dusk);
        quad(road(a,0,5),road(a+.006,0,5),road(a+.006,0,5.48),road(a,0,5.48),[3,1.3,.46]);
    }
    const clearForest=mountForest(app,world);
    const mesh=new Mesh(app.graphicsDevice);
    mesh.setPositions(positions);mesh.setColors(colors);mesh.setIndices(indices);mesh.update();
    const mat=new ShaderMaterial({uniqueName:"EveningValley",
        vertexGLSL:`attribute vec3 aPosition;attribute vec4 aColor;uniform mat4 matrix_viewProjection;varying vec3 shade;
        void main(){shade=aColor.rgb;gl_Position=matrix_viewProjection*vec4(aPosition,1.);}`,
        fragmentGLSL:`
${depthIncludes}
varying vec3 shade;void main(){
${depthOutput}
gl_FragColor=vec4(shade,1.);}`,
        attributes:{aPosition:SEMANTIC_POSITION,aColor:SEMANTIC_COLOR}});
    mat.sceneTexturesWrite=true;
    mat.cull=CULLFACE_NONE;
    const root=new Entity("Valley lights");
    root.addComponent("render",{meshInstances:[new MeshInstance(mesh,mat)],castShadows:false});
    world.addChild(root);
    return ()=>{clearForest();root.destroy();mat.destroy();};
}
