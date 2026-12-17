import {Mesh, MeshInstance, ShaderMaterial, BoundingBox, Vec3, CULLFACE_NONE,
    SEMANTIC_POSITION, SEMANTIC_COLOR, SEMANTIC_TEXCOORD0} from "playcanvas";

// Static steel, moving assemblies and lamps share a vertex buffer per ride.
// motion.x identifies the pivot, motion.y is a car offset. Color alpha encodes
// lamp phase (zero for paint). No updates to vertex buffers during play.
const vertexGLSL = `
attribute vec3 aPosition;
attribute vec4 aColor;
attribute vec2 aMotion;
uniform mat4 matrix_model;
uniform mat4 matrix_viewProjection;
uniform float rideTime;
uniform float chase;
varying vec3 vLight;
mat2 spin(float a) {
    float c=cos(a), s=sin(a);
    return mat2(c,s,-s,c);
}
void main(){
    float t=rideTime, k=aMotion.x, a=aMotion.y;
    vec3 p=aPosition;
    if(k==1.0 || k==2.0){
        // Cages circulate along two straight sections and two semicircles.
        if(k==2.0){
            float u=mod(a+t*3.1,44.56637);
            vec2 hub;
            if(u<16.0) hub=vec2(2.,u-8.);
            else if(u<22.283185) hub=vec2(0.,8.)+spin((u-16.)*.5)*vec2(2.,0.);
            else if(u<38.283185) hub=vec2(-2.,30.283185-u);
            else hub=vec2(0.,-8.)+spin((u-38.283185)*.5)*vec2(-2.,0.);
            p.yz=spin(.54*sin(t*2.1+a)+.26*sin(t*3.+a))*p.yz;
            p.xy+=hub;
        }
        p.xy=spin(-.36*t)*p.xy;
        p.z+=k==2.0?3.4:2.25;
    } else if(k==3.0 || k==4.0){
        if(k==4.0){
            p.yz=spin(.45*sin(t*1.1+a))*p.yz;
            p.xy+=spin(a+.18*t)*vec2(11.,0.);
        } else p.xy=spin(.18*t)*p.xy;
    } else if(k==5.0 || k==6.0){
        if(k==6.0){
            float arm=floor(a/4.)*1.5707963;
            float seat=mod(a,4.)*1.5707963;
            p.xz=spin(seat+t*1.7+sin(t*1.5+a))*p.xz;
            p.xz+=spin(seat-t*1.36)*vec2(2.35,0.)+spin(arm)*vec2(6.7,0.);
        }
        p.xz=spin(.48*t)*p.xz;
        p.xy=spin(.24)*p.xy;
    } else if(k==7.0){
        p.xz=spin(.76*t)*p.xz;
        p.xy=spin(.095*sin(.53*t))*p.xy;
    } else if(k==8.0){
        p.xy=spin(1.25*sin(.82*t))*p.xy;
        p.z+=2.45;
    }
    vLight=aColor.rgb;
    if(aColor.a>0.) {
        float wave=.5+.5*cos(6.28318*(aColor.a-chase));
        vLight*=.8+4.8*wave*wave;
    }
    gl_Position=matrix_viewProjection*matrix_model*vec4(p,1.);
}`;
const fragmentGLSL=`
varying vec3 vLight;
void main(){gl_FragColor=vec4(vLight,1.);}`;

const TAU=Math.PI*2, cos=Math.cos, sin=Math.sin;
const steel=[.13,.18,.22], red=[.63,.045,.024], gold=[.96,.41,.055], cream=[.91,.72,.42],
    white=[1,.78,.4], cyan=[.06,.84,1], pink=[1,.07,.35], blue=[.012,.18,.32], dark=[.036,.023,.042];
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const mul=(a,n)=>a.map(v=>v*n);
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const unit=a=>mul(a,1/Math.hypot(...a));
const xy=(r,a,z=0)=>[r*cos(a),r*sin(a),z];
const xz=(r,a,y=0)=>[r*cos(a),y,r*sin(a)];
function geometry(){
    const positions=[],colors=[],motion=[],indices=[];
    let mode=0,offset=0;
    function vertex(p,c,phase=0){
        positions.push(...p);colors.push(...c,phase);motion.push(mode,offset);
    }
    function quad(a,b,c,d,color){
        const n=positions.length/3;
        for(const p of [a,b,c,d])vertex(p,color);
        indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    function beam(a,b,w,color,depth=w){
        const axis=unit(add(b,mul(a,-1)));
        const u=unit(cross(axis,Math.abs(axis[2])>.95?[1,0,0]:[0,0,1])),v=cross(axis,u);
        const corners=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(p,add(mul(u,i*w*.5),mul(v,j*depth*.5))));
        const l=corners(a),r=corners(b);
        for(let i=0;i<4;i++){
            const j=(i+1)%4;
            quad(l[i],l[j],r[j],r[i],mul(color,[.52,.85,.7,1][i]));
        }
        quad(...l,color);quad(...r,color);
    }
    function box([x,y,z],w,h,d,c){beam([x-w/2,y,z],[x+w/2,y,z],h,c,d);}
    function lamp([x,y,z],c,phase,r=.115){
        const n=positions.length/3;
        for(const p of [[x+r,y,z],[x,y+r,z],[x-r,y,z],[x,y-r,z],[x,y,z+r],[x,y,z-r]])vertex(p,c,.01+.98*(phase-Math.floor(phase)));
        for(let i=0;i<4;i++)indices.push(n+i,n+(i+1)%4,n+4,n+i,n+(i+1)%4,n+5);
    }
    function ring(radius,z,color,width,bulbs,n=48){
        for(let i=0;i<n;i++){
            const a=TAU*i/n;
            beam(xy(radius,a,z),xy(radius,a+TAU/n,z),width,color);
            if(bulbs)lamp(xy(radius,a,z+.1),bulbs,6*i/n,.17);
        }
    }
    return {beam,box,lamp,ring,quad,pivot(k,a=0){mode=k;offset=a;},
        mesh(device){
            const m=new Mesh(device);
            m.setPositions(positions);m.setColors(colors);m.setUvs(0,motion);m.setIndices(indices);m.update();
            return m;
        }};
}
function trestle(g,height,paint){
    for(const z of [-1.7,1.7]){
        for(const s of [-1,1]){
            g.beam([s*6,-height,z],[0,0,z],.55,paint);
            g.beam([s*4,-height,z],[0,0,z],.23,cream);
            for(let i=1;i<22;i++)g.lamp([s*6*i/22,-height*i/22,z+.29],white,i/7,.14);
        }
        g.beam([-3,-height/2,z],[3,-height/2,z],.3,paint);
    }
    g.beam([0,0,-2],[0,0,2],.75,gold);
}
function gondola(g,c,glass){
    g.box([0,-.32,0],1.64,.78,1.43,c);
    g.box([0,.05,0],1.71,.12,1.48,cream);
    g.box([0,.83,0],1.78,.18,1.57,c);
    for(const x of [-.72,.72])for(const z of [-.63,.63])g.box([x,.44,z],.095,.8,.095,cream);
    for(const z of [-.75,.75])for(const x of [-.52,0,.52])g.lamp([x,-.3,z],glass,x,.13);
}
function firecracker(g){
    trestle(g,13,red);
    g.pivot(1);
    for(const s of [-1,1]){
        g.beam([s*2,-8,0],[s*2,8,0],.3,red);
        for(let i=0;i<16;i++){
            const a=i*Math.PI/16;
            g.beam(xyShift(a,s),xyShift(a+Math.PI/16,s),.32,gold);
            g.lamp(xyShift(a,s),white,i/8,.25);
            g.beam([s*2,i-8,0],[0,i-7,0],.12,cream);
            for(let j=0;j<2;j++)g.lamp([s*2,i-8+j*.5,.22],white,s*(i+j*.5)/4,.16);
        }
    }
    function xyShift(a,s){return [2*cos(a),s*(8+2*sin(a)),0];}
    g.box([0,0,0],.48,19,.48,red);
    for(let i=0;i<12;i++){
        g.pivot(2,i*44.56637/12);
        gondola(g,i%2?red:gold,white);
    }
}
function moon(g){
    trestle(g,14,blue);
    g.pivot(3);
    for(const z of [-.92,.92]){
        g.ring(11,z,blue,.22,cyan,80);g.ring(9.8,z,cream,.12,null,64);
        for(let j=0;j<16;j++){
            const a=TAU*j/16;
            g.beam([0,0,z],xy(11,a,z),.145,blue);
            g.beam(xy(3.5,a,z),xy(9.8,a+.3927,z),.08,steel);
            if(z>0)for(let k=2;k<17;k++)g.lamp(xy(k*.58,a,z+.09),j%2?white:cyan,j/8-k/18,.135);
        }
    }
    g.ring(2.1,1.2,gold,.3,white,24);
    for(let i=0;i<16;i++){
        g.pivot(4,TAU*i/16);gondola(g,i%2?blue:red,cyan);
    }
}
function sidewinder(g){
    g.box([0,-5,0],3,10,3,steel);
    for(let i=0;i<24;i++){
        const a=TAU*i/24,b=a+TAU/24;
        g.beam(xz(10,a,-3),xz(10,b,-3),.68,i%2?pink:blue);
        g.beam(xz(10,a,-10),xz(10,a,-3),.25,steel);
        g.beam(xz(10,a,-10),xz(10,b,-3),.16,blue);
        g.quad(xz(10,a,-3),xz(10,b,-3),xz(10,b,-5),xz(10,a,-5),i%2?red:blue);
        for(let j=0;j<4;j++)g.lamp(xz(10.18,a+j*TAU/96,-3.32),white,i/6,.16);
    }
    g.pivot(5);
    for(let i=0;i<48;i++){
        const a=TAU*i/48,b=a+TAU/48;
        g.beam(xz(10,a),xz(10,b),.38,blue);
        g.quad(xz(10,a),xz(10,b),xz(1,b),xz(1,a),i%2?blue:dark);
        g.beam(xz(10,a),[0,0,0],.17,i%2?red:blue);
        g.quad(xz(10,a),xz(10,b),xz(10,b,-.55),xz(10,a,-.55),i%2?gold:red);
        for(let j=0;j<3;j++)g.lamp(xz(10,a+j*TAU/144,.19),i%2?cyan:pink,i/6,.19);
    }
    g.box([0,2,0],.65,4,.65,gold);
    for(let i=0;i<8;i++)g.beam([0,4,0],xz(2.35,i*TAU/8,1),.22,i%2?pink:cyan);
    for(let i=0;i<16;i++){
        g.pivot(6,i);
        g.box([0,.65,0],1.9,1.05,1.5,i%2?pink:blue);
        g.box([0,1.38,-.53],1.85,.64,.35,gold);
        for(let j=-1;j<=1;j++)g.lamp([j*.58,.76,.79],white,j/4,.15);
    }
}
// A scalloped canvas crown with paired chains and outward-flung chairs.
function swings(g){
    g.box([0,-7.5,0],1.4,15,1.4,blue);
    for(let j=0;j<8;j++){
        const a=j*TAU/8;
        g.beam(xz(3,a,-15),[0,-5,0],.32,gold);
        for(let k=0;k<15;k++)g.lamp(xz(1,a,-k*.79),white,k/5,.16);
    }
    g.pivot(7);
    for(let j=0;j<32;j++){
        const a=j*TAU/32,b=(j+1)*TAU/32;
        const edge=t=>xz(6.7,t,.45);
        g.quad(edge(a),edge(b),xz(.4,b,3.45),xz(.4,a,3.45),j%2?cream:red);
        g.quad(edge(a),edge(b),xz(6.7,b,-.68),xz(6.7,a,-.68),j%2?blue:red);
        g.beam(edge(a),xz(.4,a,3.45),.13,gold);
        g.beam([0,0,0],edge(a),.16,blue);
        for(let k=0;k<3;k++){
            const t=a+(b-a)*k/3;
            g.lamp(xz(6.8,t,-.38+.19*cos(32*t)),white,j/8,.16);
        }
        if(j%2)continue;
        const seat=xz(9.8,a,-5.55);
        for(const d of [-.38,.38]){
            const side=xz(d,a+Math.PI/2);
            g.beam(add(edge(a),side),add(seat,side),.075,cream);
        }
        g.box(seat,1,.42,1,j%4?gold:red);
        g.box(add(seat,xz(.35,a,.45)),.72,.8,.72,blue);
        g.lamp(add(seat,[0,-.23,0]),j%4?pink:cyan,j/8,.21);
    }
    g.box([0,4.1,0],.2,2.1,.2,cream);
    g.quad([0,5,0],[2.6,4.6,0],[1.3,4.35,0],[0,4,0],red);
}

// Lit swinging ship behind the Hall of Fame. The hull and hangers swing
// about the axle while the illuminated star and A-frame stay fixed.
function clipper(g){
    trestle(g,18,blue);
    for(let j=0;j<12;j++){
        const a=j*TAU/12;
        g.beam([0,0,3],xy(j%2?1.35:2.1,a,3),.26,red);
        g.lamp(xy(j%2?1.35:2.1,a,3.2),white,j/6,.28);
    }
    g.lamp([0,0,3.4],gold,0,.68);
    g.pivot(8);
    for(const s of [-1,1]){
        g.beam([0,0,s*.95],[6,-12,s*.95],.29,gold);
        g.beam([0,0,s*.95],[-6,-12,s*.95],.29,gold);
        for(let k=1;k<=17;k++)g.lamp([s*k/3,-k*2/3,1.13],white,k/8,.15);
    }
    for(let j=-9;j<9;j++){
        const y=-13.6+.04*j*j, next=-13.6+.04*(j+1)**2;
        g.beam([j,y,0],[j+1,next,0],1.85,red,2.85);
        g.beam([j,y+1,0],[j+1,next+1,0],.27,cream,3);
        g.box([j,y+1.45,0],.25,1.05,2.5,blue);
        for(const k of [0,.5])g.lamp([j+k,y+.04*k*(2*j+1),1.48],white,j/6,.24);
    }
    for(const s of [-1,1]){
        g.beam([s*8,-10.6,0],[s*9,-7.4,0],.42,gold);
        g.lamp([s*9,-7.4,0],pink,0,.48);
    }
}

// Closed steel oval. The first crest is on the near rail facing Midway 1.
function track(a){
    const hill=(x,w)=>Math.exp((cos(a-x)-1)*w);
    return [26*cos(a),3+21*hill(1.87,3.6)+13*hill(.24,6)+10*hill(3.32,7)+3*hill(5,8),8*sin(a)];
}
function rails(g){
    const n=160;
    for(let i=0;i<n;i++){
        const a=i*TAU/n,b=(i+1)*TAU/n;
        const p=track(a),q=track(b);
        const side=t=>unit([8*cos(t),0,26*sin(t)]);
        for(const s of [-1,1]){
            const u=add(p,mul(side(a),s*.65)),v=add(q,mul(side(b),s*.65));
            g.beam(u,v,.16,red);
            if(s>0)g.lamp(add(u,[0,.1,0]),white,i/12,.145);
        }
        g.beam(add(p,mul(side(a),-.85)),add(p,mul(side(a),.85)),.13,cream);
        if(i%4===0){
            const next=track(a+TAU*4/n);
            const foot=[p[0],0,p[2]];
            g.beam(foot,p,.24,blue);
            g.beam(foot,next,.14,steel);
            if(p[1]>6){
                const wide=add(foot,mul(side(a),2.3));
                g.beam(wide,p,.24,blue);
                g.beam(wide,next,.12,cream);
                g.beam(mulY(p,.56),mulY(next,.56),.15,blue);
                g.beam(mulY(p,.56),next,.12,cream);
            }
        }
    }
    function mulY([x,y,z],s){return [x,y*s,z];}
}
function trainCar(g){
    g.box([0,.5,0],1.74,.71,1.53,red);
    g.box([0,.8,0],1.78,.16,1.59,gold);
    g.box([-.6,1.05,0],.35,.55,1.35,dark);
    for(const z of [-.37,.37]){
        g.box([-.44,1.18,z],.32,.56,.52,blue);
        g.box([-.42,1.47,z],.34,.27,.46,gold);
        g.lamp([.88,.48,z],white,z,.145);
    }
    for(const z of [-.79,.79]){
        for(const x of [-.57,0,.57])g.lamp([x,.5,z],white,x,.115);
        for(const x of [-.55,.55])g.box([x,.14,z],.26,.23,.15,steel);
    }
}
// Tabulate arc length and traversal time once. Following cars use distance
// behind the lead coupler, even when the front has already started dropping.
function trainPath(){
    const samples=[{p:track(0),d:0,t:0}];
    for(let i=1;i<=640;i++){
        const p=track(TAU*i/640),prev=samples[i-1];
        const ds=Math.hypot(...add(p,mul(prev.p,-1)));
        const speed=i<190?3.45:Math.sqrt(12+17*Math.max(0,24-p[1]));
        samples.push({p,d:prev.d+ds,t:prev.t+ds/speed});
    }
    function locate(key,value){
        let lo=0,hi=samples.length-1;
        while(hi-lo>1){
            const mid=(lo+hi)>>1;
            if(samples[mid][key]<=value)lo=mid;else hi=mid;
        }
        const a=samples[lo],b=samples[hi];
        return lo+(value-a[key])/(b[key]-a[key]);
    }
    const last=samples.at(-1);
    return (cars,time)=>{
        const f=locate("t",time%last.t),i=Math.floor(f);
        const lead=samples[i].d+(samples[i+1].d-samples[i].d)*(f-i);
        for(let j=0;j<cars.length;j++){
            const distance=(lead-j*1.94+last.d)%last.d;
            const k=locate("d",distance),idx=Math.floor(k);
            const [x,y,z]=samples[idx].p,[u,v,w]=samples[idx+1].p;
            cars[j].setLocalPosition(x+(u-x)*(k-idx),y+(v-y)*(k-idx),z+(w-z)*(k-idx));
            cars[j].setLocalEulerAngles(0,Math.atan2(z-w,u-x)*180/Math.PI,
                Math.atan2(v-y,Math.hypot(u-x,w-z))*180/Math.PI);
        }
    };
}

export function mountRides(app,world,group,camera){
    const root=group(world,"Perimeter rides"),cars=[];
    const paint=new ShaderMaterial({uniqueName:"CarnivalRideSteel",vertexGLSL,fragmentGLSL,
        attributes:{aPosition:SEMANTIC_POSITION,aColor:SEMANTIC_COLOR,aMotion:SEMANTIC_TEXCOORD0}});
    paint.cull=CULLFACE_NONE;
    const lowMotion=matchMedia("(prefers-reduced-motion: reduce)");
    function build(draw){
        const g=geometry();draw(g);return g.mesh(app.graphicsDevice);
    }
    function place(parent,name,mesh,x,y,z,yaw,bounds){
        const e=group(parent,name);
        e.setLocalPosition(x,y,z);e.setLocalEulerAngles(0,yaw,0);
        const mi=new MeshInstance(mesh,paint);
        if(bounds)mi.setCustomAabb(new BoundingBox(new Vec3(),new Vec3(...bounds)));
        e.addComponent("render",{meshInstances:[mi],castShadows:false,receiveShadows:false});
        return e;
    }
    place(root,"Firecracker",build(firecracker),-61,16.9,2,73,[12,14,5]).setLocalScale(1.3,1.3,1.3);
    place(root,"Moon Diver",build(moon),21,17.5,79,159,[13,15,3]).setLocalScale(1.25,1.25,1.25);
    place(root,"Sidewinder",build(sidewinder),-60,13,55,76,[11,11,11]).setLocalScale(1.3,1.3,1.3);
    place(root,"Star Swings",build(swings),-59,15,23,0,[11,16,11]);
    place(root,"Sky Clipper",build(clipper),57,18,10.75,-90,[17,18,5]);
    const coaster=place(root,"Rattler",build(rails),20,0,-18,0);
    const car=build(trainCar),move=trainPath();
    for(let i=0;i<5;i++)cars.push(place(coaster,"Rattler car",car,0,0,0,0));
    let time=7;
    move(cars,time);
    function tick(dt){
        if(!root.enabled)return;
        time+=dt*(lowMotion.matches ? .25 : 1);
        paint.setParameter("rideTime",time);
        paint.setParameter("chase",lowMotion.matches?0:(time*.85)%1);
        if(camera.camera.frustum.containsAabb(coaster.render.meshInstances[0].aabb))move(cars,time);
    }
    tick(0);
    return {root,tick,destroy(){root.destroy();paint.destroy();}};
}
