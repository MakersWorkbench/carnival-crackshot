import {Entity, Mesh, MeshInstance, VertexIterator, ShaderMaterial, BoundingBox, Vec3, CULLFACE_NONE,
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
    } else if(k==9.0){
        // Star flyer crown: climbs the mast, spins, comes back down every minute.
        float c=mod(t,60.);
        p.xz=spin(1.05*t)*p.xz;
        p.y+=22.*smoothstep(4.,16.,c)*(1.-smoothstep(42.,54.,c));
    } else if(k==10.0){
        // Drop tower carriage: slow haul up, a pause at the top, then the plunge.
        float c=mod(t,24.), h=34.*smoothstep(3.,15.,c);
        if(c>18.) h=34.*(1.-smoothstep(0.,1.,pow((c-18.)/1.4,2.)));
        p.xz=spin(.25*t)*p.xz;
        p.y+=h;
    } else if(k==11.0){
        // Lookout cabin turns slowly while it rises and settles.
        p.xz=spin(.22*t)*p.xz;
        p.y+=27.*(.5-.5*cos(t*.11));
    } else if(k==12.0 || k==13.0){
        // Pendulum: the seat ring spins on the arm while the swing builds and settles.
        float c=mod(t,48.), amp=1.35*smoothstep(2.,14.,c)*(1.-smoothstep(30.,42.,c));
        if(k==13.0) p.xz=spin(1.3*t)*p.xz;
        p.xy=spin(amp*sin(t*.8))*p.xy;
    } else if(k==14.0 || k==15.0){
        // Carousel: horses rise and fall on their poles as the platform turns.
        if(k==15.0) p.y+=.32*sin(2.2*t+a);
        p.xz=spin(.42*t)*p.xz;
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

// Horizontal ring of beams around the y axis.
function hoop(g,r,y,color,width,bulbs,n=32,phase=0){
    for(let i=0;i<n;i++){
        const a=TAU*i/n;
        g.beam(xz(r,a,y),xz(r,a+TAU/n,y),width,color);
        if(bulbs)g.lamp(xz(r,a,y+width*.5+.1),bulbs,phase+3*i/n,.15);
    }
}
// Square lattice mast from y0 to y1, w wide, with chase lamps up the corners.
function lattice(g,y0,y1,w,paint,bulbs){
    const c=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([x,z])=>[x*w/2,z*w/2]);
    for(const [x,z] of c){
        g.beam([x,y0,z],[x,y1,z],.32,paint);
        for(let y=y0+1;y<y1;y+=1.2)g.lamp([x*1.12,y,z*1.12],bulbs,(y-y0)/9,.13);
    }
    for(let y=y0,j=0;y<y1-.1;y+=3,j++){
        for(let i=0;i<4;i++){
            const [x,z]=c[i],[u,v]=c[(i+1)%4];
            g.beam([x,y,z],[u,y,v],.16,paint);
            g.beam([x,y,z],[u,Math.min(y+3,y1),v],.1,cream);
        }
    }
}
// Base deck: octagonal platform with a lit fence.
function deck(g,r,y,paint){
    for(let i=0;i<8;i++){
        const a=TAU*i/8,b=a+TAU/8;
        g.quad(xz(r,a,y+.42),xz(r,b,y+.42),[0,y+.42,0],[0,y+.42,0],paint);
        g.quad(xz(r,a,y),xz(r,b,y),xz(r,b,y+.42),xz(r,a,y+.42),dark);
    }
    hoop(g,r-.25,y+1.35,gold,.12,white,40);
    for(let i=0;i<16;i++)g.beam(xz(r-.25,TAU*i/16,y+.42),xz(r-.25,TAU*i/16,y+1.35),.09,cream);
}

// Sky Plunge: 42 m drop tower. Seats ring the lattice and plunge as one.
function dropTower(g){
    const b=-21;
    deck(g,6,b,blue);
    lattice(g,b,b+40,2.6,red,white);
    for(let i=0;i<4;i++){
        const a=TAU*i/4+Math.PI/4;
        g.beam(xz(5.2,a,b+.42),xz(1.84,a,b+7),.3,steel);
    }
    g.box([0,b+40.6,0],3.6,1.2,3.6,gold);
    for(let i=0;i<4;i++){
        const a=TAU*i/4;
        g.quad(xz(1.8,a,b+41.2),xz(1.8,a+TAU/4,b+41.2),[0,b+44,0],[0,b+44,0],i%2?red:cream);
    }
    hoop(g,2.75,b+40.6,red,.18,pink,24);
    g.lamp([0,b+44.3,0],pink,0,.5);
    g.pivot(10);
    hoop(g,2.15,b+1.2,gold,.42,null,24);
    hoop(g,2.15,b+2.6,gold,.24,cyan,24,.5);
    for(let i=0;i<12;i++){
        const a=TAU*i/12,o=xz(2.95,a,b+1.4),side=xz(.36,a+Math.PI/2);
        g.box(o,.75,.5,.75,i%2?red:blue);
        g.beam(add(o,[0,.25,0]),add(xz(2.4,a,b+2.55),[0,0,0]),.62,i%2?red:blue,.65);
        for(const s of [-1,1])g.beam(add(add(o,mul(side,s)),[0,.9,0]),add(xz(3.4,a,b+.95),mul(side,s)),.08,cream);
        g.lamp(add(o,[0,-.35,0]),white,i/6,.15);
    }
}

// Comet Flyer: 36 m swing tower. The crown climbs the mast with chairs flung out.
function starFlyer(g){
    const b=-18;
    deck(g,5,b,red);
    for(let i=0;i<8;i++){
        const a=TAU*i/8;
        g.beam(xz(4.4,a,b+.42),[0,b+11,0],.3,gold);
    }
    for(let y=b;y<b+34;y+=2){
        g.box([0,y+1,0],1.5,2,1.5,(y-b)%4?cream:blue);
        for(let i=0;i<4;i++)g.lamp(xz(.86,TAU*i/4+y*.4,y+1),white,(y-b)/10+i/4,.13);
    }
    g.box([0,b+35,0],2.2,2,2.2,red);
    for(let i=0;i<8;i++)g.beam([0,b+36,0],xz(2.4,TAU*i/8,b+35),.18,gold);
    g.box([0,b+37.6,0],.22,3.2,.22,cream);
    g.lamp([0,b+39.4,0],gold,0,.55);
    g.pivot(9);
    const top=b+9;
    for(let j=0;j<24;j++){
        const a=j*TAU/24,c=(j+1)*TAU/24;
        g.quad(xz(5.6,a,top),xz(5.6,c,top),xz(.9,c,top+2.2),xz(.9,a,top+2.2),j%2?cream:blue);
        g.quad(xz(5.6,a,top),xz(5.6,c,top),xz(5.6,c,top-.7),xz(5.6,a,top-.7),j%2?red:gold);
        g.beam(xz(.9,a,top-.2),xz(5.6,a,top-.2),.14,steel);
        for(let k=0;k<2;k++)g.lamp(xz(5.72,a+k*TAU/48,top-.35),j%2?pink:white,j/6,.16);
        if(j%2)continue;
        const seat=xz(8.9,a,top-5.4);
        for(const d of [-.34,.34]){
            const side=xz(d,a+Math.PI/2);
            g.beam(add(xz(5.5,a,top-.6),side),add(seat,add(side,[0,.3,0])),.07,cream);
        }
        g.box(seat,.9,.36,.9,j%4?gold:red);
        g.box(add(seat,xz(.32,a,.42)),.66,.76,.66,blue);
        g.lamp(add(seat,[0,-.22,0]),j%4?cyan:pink,j/8,.19);
    }
}

// Lookout: 40 m observation tower with a ring cabin that rides the column.
function lookout(g){
    const b=-20;
    deck(g,6.5,b,blue);
    for(let i=0;i<10;i++){
        const a=TAU*i/10;
        g.beam(xz(1.05,a,b),xz(1.05,a,b+38),.62,i%2?cream:steel);
    }
    for(let y=b+3;y<b+38;y+=3)hoop(g,1.25,y,gold,.12,white,12,(y-b)/12);
    g.box([0,b+38.6,0],4,1.2,4,red);
    hoop(g,3.0,b+38.6,gold,.2,pink,28);
    g.beam([0,b+39.2,0],[0,b+43,0],.18,cream);
    g.lamp([0,b+43.2,0],pink,.5,.45);
    g.pivot(11);
    const y0=b+1.1,n=28;
    for(let i=0;i<n;i++){
        const a=TAU*i/n,c=a+TAU/n;
        g.quad(xz(1.7,a,y0),xz(1.7,c,y0),xz(4.3,c,y0),xz(4.3,a,y0),dark);
        g.quad(xz(4.3,a,y0),xz(4.3,c,y0),xz(4.3,c,y0+.7),xz(4.3,a,y0+.7),i%2?red:gold);
        g.quad(xz(4.3,a,y0+2.2),xz(4.3,c,y0+2.2),xz(1.7,c,y0+3),xz(1.7,a,y0+3),i%2?cream:blue);
        g.beam(xz(4.3,a,y0+.7),xz(4.3,a,y0+2.2),.1,gold);
        g.lamp(xz(4.36,a+TAU/2/n,y0+1.45),cyan,i/7,.2);
        g.lamp(xz(4.4,a,y0+2.25),white,i/9,.14);
    }
}

// Thunder Pendulum: an A-frame swings a long arm whose ring of outward seats spins.
// The axle is the origin; the swing runs along local x, the legs splay along z.
function pendulum(g){
    const H=22,foot=[2.6,-H,10];
    deck(g,6,-H,red);
    for(const z of [-1,1]){
        for(const x of [-1,1]){
            const top=[0,0,z*1.4],bottom=[x*foot[0],foot[1],z*foot[2]];
            g.beam(top,bottom,.6,blue);
            for(let i=2;i<20;i++){
                const p=add(top,mul(add(bottom,mul(top,-1)),i/20));
                g.lamp(add(p,[0,0,z*.36]),white,i/6,.14);
            }
        }
        const y=-H*.55,zz=z*(1.4+8.6*.55);
        g.beam([-2.6*.55,y,zz],[2.6*.55,y,zz],.35,blue);
        g.box([0,0,z*1.4],1.5,1.5,.7,gold);
    }
    g.beam([0,0,-2.1],[0,0,2.1],.75,gold);
    g.pivot(12);
    for(const s of [-1,1])g.beam([s*.55,6,0],[s*.55,-15.6,0],.42,red,.9);
    for(let y=-14.6,j=0;y<4.5;y+=1.6,j++){
        g.beam([-.55,y,0],[.55,y+1.6,0],.12,cream,.7);
        for(const z of [-.5,.5])g.lamp([0,y+.8,z],white,j/6,.15);
    }
    g.box([0,6.6,0],2.8,2.2,2.8,gold);
    for(let i=0;i<8;i++)g.lamp(xz(1.55,TAU*i/8+.39,6.6),pink,i/8,.2);
    g.pivot(13);
    const r=-17,n=24;
    g.box([0,r+.95,0],1.8,1.8,1.8,red);
    for(let i=0;i<n;i++){
        const a=TAU*i/n,c=a+TAU/n;
        g.quad(xz(1.1,a,r),xz(1.1,c,r),xz(4.6,c,r),xz(4.6,a,r),dark);
        g.quad(xz(4.6,a,r),xz(4.6,c,r),xz(4.6,c,r-.6),xz(4.6,a,r-.6),i%2?gold:red);
        g.quad(xz(4.8,a,r+1.7),xz(4.8,c,r+1.7),[0,r+3.3,0],[0,r+3.3,0],i%2?cream:blue);
        g.beam(xz(4.5,a,r),xz(4.7,a,r+1.7),.1,gold);
        g.lamp(xz(4.68,a+TAU/2/n,r-.3),i%2?cyan:white,i/6,.17);
        g.lamp(xz(4.9,a,r+1.72),white,i/8,.13);
        if(i%2)continue;
        const seat=xz(5.25,a,r-.25),out=xz(1,a);
        g.beam(add(seat,mul(out,-.42)),add(seat,mul(out,.42)),.4,i%4?blue:pink,.85);
        g.beam(add(seat,xz(-.72,a,.5)),add(seat,xz(-.1,a,.5)),.75,i%4?blue:pink,.7);
        g.beam(add(seat,[0,.55,0]),xz(4.75,a,r+1.6),.08,cream);
    }
}

// Golden Gallop: a two-storey-roofed carousel, well over twice the size of the
// little one that once stood by Bingo. Three rows of horses rise and fall.
function carousel(g){
    const b=-5,R=8.2;
    for(let i=0;i<40;i++){
        const a=TAU*i/40,c=a+TAU/40;
        g.quad(xz(R+.45,a,b),xz(R+.45,c,b),xz(R+.45,c,b+.55),xz(R+.45,a,b+.55),i%2?red:gold);
        g.quad(xz(R+.05,a,b+.55),xz(R+.05,c,b+.55),xz(R+.45,c,b+.55),xz(R+.45,a,b+.55),dark);
        g.lamp(xz(R+.5,a,b+.3),white,i/10,.13);
    }
    for(const a of [0,Math.PI]){
        // Loading steps on two sides.
        g.box(xz(R+1.15,a,b+.16),1.2,.28,2.2,cream);
    }
    g.pivot(14);
    for(let i=0;i<32;i++){
        const a=TAU*i/32,c=a+TAU/32;
        g.quad([0,b+.6,0],xz(R,a,b+.6),xz(R,c,b+.6),[0,b+.6,0],i%2?cream:[.42,.24,.12]);
        // Canopy, crown and scalloped valance.
        g.quad(xz(R+.35,a,b+5.6),xz(R+.35,c,b+5.6),xz(2.2,c,b+8.2),xz(2.2,a,b+8.2),i%2?red:cream);
        g.quad(xz(2.2,a,b+8.2),xz(2.2,c,b+8.2),[0,b+9.1,0],[0,b+9.1,0],i%2?gold:red);
        g.quad(xz(R+.35,a,b+5.6),xz(R+.35,c,b+5.6),xz(R+.35,c,b+4.85),xz(R+.35,a,b+4.85),i%2?blue:gold);
        g.quad(xz(R+.35,a,b+4.85),xz(R+.35,c,b+4.85),xz(R+.35,(a+c)/2,b+4.45),xz(R+.35,(a+c)/2,b+4.45),i%2?gold:blue);
        g.lamp(xz(R+.45,a,b+5.6),white,i/8,.17);
        g.lamp(xz(R+.45,a+TAU/64,b+5.2),i%2?pink:cyan,i/8+.5,.15);
        g.lamp(xz(5.4,a,b+6.85),white,i/10,.13);
        // Mirrored centre drum.
        if(i%2===0){
            const d=TAU/16;
            g.quad(xz(1.7,a,b+.6),xz(1.7,a+d,b+.6),xz(1.7,a+d,b+5.2),xz(1.7,a,b+5.2),i%4?gold:[.55,.62,.7]);
            for(let y=1.2;y<5;y+=1.2)g.lamp(xz(1.78,a+d/2,b+y),white,y/5+i/16,.14);
        }
        if(i%2)g.beam([0,b+5.5,0],xz(R+.2,a,b+5.5),.14,gold);
    }
    g.box([0,b+9.6,0],.6,1,.6,gold);
    g.lamp([0,b+10.3,0],gold,0,.4);
    g.quad([0,b+10.4,0],[1.3,b+10.1,0],[.65,b+9.85,0],[0,b+9.7,0],red);
    const coats=[cream,white,blue,pink,gold,[.3,.18,.1]];
    let h=0;
    for(const [r,count] of [[3.2,10],[5.1,14],[7,18]]){
        for(let i=0;i<count;i++,h++){
            const a=TAU*(i+.5*(r>5))/count,f=xz(1,a+Math.PI/2),s=xz(1,a);
            g.pivot(14);
            g.beam(xz(r,a,b+.6),xz(r,a,b+5.5),.07,gold);
            g.pivot(15,h*1.7);
            const c=add(xz(r,a),[0,b+2.1,0]),at=(df,dy,ds=0)=>add(c,add(add(mul(f,df),[0,dy,0]),mul(s,ds)));
            const coat=coats[h%coats.length];
            g.beam(at(-.55,0),at(.55,0),.44,coat,.32);
            g.beam(at(.45,.15),at(.75,.65),.22,coat,.2);
            g.beam(at(.66,.72),at(1.02,.55),.2,coat,.18);
            g.beam(at(-.55,.1),at(-.82,-.35),.1,cream,.12);
            g.beam(at(-.15,.3),at(.15,.3),.14,h%2?red:blue,.36);
            for(const ds of [-.1,.1]){
                g.beam(at(.38,-.1,ds),at(.78,-.55,ds),.08,coat);
                g.beam(at(-.4,-.1,ds),at(-.7,-.65,ds),.08,coat);
            }
            g.lamp(at(.55,.2,.17),h%2?cyan:pink,h/9,.08);
            g.lamp(at(.55,.2,-.17),h%2?cyan:pink,h/9,.08);
        }
    }
}

// Closed steel oval. The first crest is on the near rail facing Midway 1.
function track(a){
    const hill=(x,w)=>Math.exp((cos(a-x)-1)*w);
    return [26*cos(a),3+21*hill(1.87,3.6)+13*hill(.24,6)+10*hill(3.32,7)+3*hill(5,8),8*sin(a)];
}
// Outrigger legs that would stand in Dunk Unk and the Udder Field ballpark.
const boothSideLegs=new Set([24,28,32,36,40,44]);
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
                if(!boothSideLegs.has(i)){
                    const wide=add(foot,mul(side(a),2.3));
                    g.beam(wide,p,.24,blue);
                    g.beam(wide,next,.12,cream);
                }
                g.beam(mulY(p,.56),mulY(next,.56),.15,blue);
                g.beam(mulY(p,.56),next,.12,cream);
            }
        }
    }
    function mulY([x,y,z],s){return [x,y*s,z];}
}
// Backwoods Bolt: a timber-framed out-and-back wrapped around the corner behind
// Axe Marks the Spot. World coordinates; a closed Catmull-Rom loop through the knots.
const boltKnots=[[-76,3,77],[-68,8,77],[-60,15,77],[-53,21,77],[-48,24.5,78],[-45,18,82],[-44,5,89],
    [-44,3,96],[-45,13,102],[-49,16,105],[-55,8,102],[-61,4,98],[-66,13,95],[-72,6,90],
    [-78,9,85],[-82,5,80],[-80,3,77]];
function bolt(a){
    const n=boltKnots.length,u=((a/TAU)%1+1)%1*n,i=Math.floor(u),t=u-i;
    const P=k=>boltKnots[((k%n)+n)%n],p0=P(i-1),p1=P(i),p2=P(i+1),p3=P(i+2);
    const p=[0,1,2].map(c=>.5*(2*p1[c]+(p2[c]-p0[c])*t+(2*p0[c]-5*p1[c]+4*p2[c]-p3[c])*t*t
        +(3*p1[c]-p0[c]-3*p2[c]+p3[c])*t*t*t));
    p[1]=Math.max(2.2,p[1]);
    return p;
}
const timber=[.52,.36,.22],timberDark=[.34,.22,.13];
function woodRails(g,path=bolt,n=200){
    const side=a=>{const p=path(a-.002),q=path(a+.002);return unit([p[2]-q[2],0,q[0]-p[0]]);};
    for(let i=0;i<n;i++){
        const a=i*TAU/n,b=(i+1)*TAU/n,p=path(a),q=path(b),sa=side(a),sb=side(b);
        for(const s of [-1,1]){
            const u=add(p,mul(sa,s*.65)),v=add(q,mul(sb,s*.65));
            g.beam(u,v,.16,steel);
            g.beam(add(u,[0,-.2,0]),add(v,[0,-.2,0]),.24,timber,.3);
            if(s>0)g.lamp(add(u,[0,.12,0]),i%2?gold:white,i/10,.14);
        }
        g.beam(add(add(p,mul(sa,-.95)),[0,-.4,0]),add(add(p,mul(sa,.95)),[0,-.4,0]),.16,timberDark,.22);
        if(i%3)continue;
        // Timber bent: two splayed posts from the ground, ledgers and an X brace.
        const top=add(p,[0,-.5,0]),h=top[1];
        const post=s=>[add([p[0],0,p[2]],mul(sa,s*1.4)),add(top,mul(sa,s*.85))];
        for(const s of [-1,1]){const [f,t]=post(s);g.beam(f,t,.22,cream);}
        const at=(s,y)=>{const [f,t]=post(s),k=y/h;return add(f,mul(add(t,mul(f,-1)),k));};
        for(let y=2.5;y<h-.4;y+=2.5)g.beam(at(-1,y),at(1,y),.12,timber);
        if(h>3){g.beam(at(-1,.3),at(1,h*.5),.09,timberDark);g.beam(at(1,h*.5),at(-1,h-.3),.09,timberDark);}
    }
    // Station shed on the flat run before the lift.
    const st=bolt(TAU*.985),s=side(TAU*.985);
    for(const d of [-1,1])for(const f of [-3,3]){
        g.beam(add([st[0]+f,0,st[2]],mul(s,d*2.6)),add([st[0]+f,st[1]+2.6,st[2]],mul(s,d*2.6)),.2,cream);
    }
    g.box([st[0],st[1]+2.75,st[2]],7.4,.25,6,red);
    for(let x=-3.5;x<=3.5;x+=.7)for(const z of [-2.9,2.9])g.lamp([st[0]+x,st[1]+2.55,st[2]+z],white,x/3,.14);
}
function trainCar(g,body=red,trim=gold){
    g.box([0,.5,0],1.74,.71,1.53,body);
    g.box([0,.8,0],1.78,.16,1.59,trim);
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
function trainPath(path=track,liftEnd=190,peak=24){
    const samples=[{p:path(0),d:0,t:0}];
    for(let i=1;i<=640;i++){
        const p=path(TAU*i/640),prev=samples[i-1];
        const ds=Math.hypot(...add(p,mul(prev.p,-1)));
        const speed=i<liftEnd?3.45:Math.sqrt(12+17*Math.max(0,peak-p[1]));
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

// Plain straw paths from the midway's edges out to the ride entrances, in
// world x,z, using the midway's own "Straw-strewn walk" material. The first
// lines are trunks with a slight crown (edges 6 cm, centre 10 cm above the
// trampled grass); spurs start at a trunk's edge and lie flat 3 cm under it,
// so no two surfaces share a height where they overlap.
const walkLines=[
    [[-14,-14],[-25,-21.5],[-36,-21.9],[-47,-21.5],[-48,-12],[-52,-3],[-51,10],[-52,23],[-50,36]],
    [[-49.5,62],[-49,70],[-42,76],[-32,79],[-22,80],[-12,84],[0,87],[10,91],[14,93.2]],
    [[40.5,21.5],[44,25],[49.2,31]],[[39,-6],[44,-2],[49,4],[51.5,10.75]],
    // Spurs, each starting on a trunk.
    [[-52,-3],[-55.5,-3.5]],[[-52,23],[-55.4,23]],[[-32,79],[-32,80.8]],[[-12,84],[-12,86.4]],
    [[-49,70],[-58,73],[-68,73.2],[-77,73.4]],[[-31,-21.7],[-31,-31.4]]];
const TRUNKS=4,HALF=.8;
export function strawWalkways(app,parent,material){
    let seed=11;const rnd=()=>((seed=seed*16807%2147483647)/2147483647-.5);
    const pos=[],nor=[],uv=[],idx=[];
    walkLines.forEach((source,n)=>{
        const spur=n>=TRUNKS,line=source.map(p=>p.slice());
        if(spur){const [x0,z0]=line[0],[x1,z1]=line[1],l=Math.hypot(x1-x0,z1-z0);line[0]=[x0+(x1-x0)/l*HALF,z0+(z1-z0)/l*HALF];}
        const base=pos.length/3;
        line.forEach(([x,z],i)=>{
            // Mitred side vector: average of the neighbouring segment normals.
            const [px,pz]=line[Math.max(0,i-1)],[nx,nz]=line[Math.min(line.length-1,i+1)];
            let dx=nx-px,dz=nz-pz;const l=Math.hypot(dx,dz);dx/=l;dz/=l;
            const sx=-dz,sz=dx;
            for(const side of [-1,0,1]){
                // Ragged edges; ends taper so the straw thins out at the rides.
                const end=(i===0&&!spur)||i===line.length-1?.75:1;
                const w=side?side*(HALF+rnd()*.14)*end:0;
                const X=x+sx*w,Z=z+sz*w,Y=spur?-.05:side?-.02:.02;
                pos.push(X,Y,Z);nor.push(0,1,0);uv.push(X*.417,Z*.417);
            }
            if(i){const a=base+(i-1)*3,b=base+i*3;
                idx.push(a,a+1,b, a+1,b+1,b, a+1,a+2,b+1, a+2,b+2,b+1);}
        });
    });
    const mesh=new Mesh(app.graphicsDevice);
    mesh.setPositions(pos);mesh.setNormals(nor);mesh.setUvs(0,uv);mesh.setIndices(idx);mesh.update();
    const e=new Entity("Straw ride walkways");
    e.addComponent("render",{meshInstances:[new MeshInstance(mesh,material)],castShadows:false});
    parent.addChild(e);
    return e;
}

// Trees standing in the rides' legs, track and swing paths. Each vertex goes
// to its nearest trunk, so whole trees collapse and neighbours stay intact.
const coasterTrees=[
    [28.68,-31.3],[46.57,-36.03],[31.15,-44.77],[-4.42,-38.04],[-.78,-45.83],
    [24.65,-24.4],[17.19,-30.97],[40.64,-36.88],  // Rattler
    [34.86,70.96],[-67.05,71.55],                 // Moon Diver, Sidewinder
    [52.93,3.03],[58.47,17.89],[48.81,10.32],     // Sky Clipper
    [-29.5,82.5],[-31.5,82.5],[-40.5,91.5],       // Lookout
    [-14.5,92.5],[-4.5,102.5],                    // Comet Flyer
    [12.5,94.5],[7.5,93.5]];                      // Sky Plunge
// Whole circles cleared around each ride's base and swing path, [x,z,radius].
const rideClearings=[
    [-59,23,14],[-64,55,15],[-61,-2.4,9],[37.8,76.6,6],[57,10.75,8],
    [-32,88,7.5],[-12,92,11],[14,100,7],[60,31,10],
    [-31,-38,8],[-43,-38,7],[-19,-38,7],[-50,-38,5],[-12,-38,5]];
for(let i=0;i<120;i++){const [x,,z]=bolt(TAU*i/120);rideClearings.push([x,z,4.5]);}
export function clearCoasterTrees(midway){
    for(const r of midway.findComponents("render")){
        const mi=r.meshInstances.find(m=>m.material.name==="Straw-strewn walk");
        if(mi){strawWalkways(r.system.app,midway.parent,mi.material);break;}
    }
    const parts=[],seen=new Set(),trunks=[];
    for(const r of midway.findByName("Fairground perimeter surfaces")?.findComponents("render")??[]){
        for(const {mesh,material} of r.meshInstances){
            const vb=mesh.vertexBuffer;
            if(seen.has(vb))continue;
            seen.add(vb);
            const it=new VertexIterator(vb),p=[];it.readData("POSITION",p);
            parts.push({it,p,vb});
            if(!/bark/i.test(material.name))continue;
            for(let i=0;i<p.length;i+=3){
                if(p[i+1]>.6)continue;
                const t=trunks.find(t=>Math.hypot(t.x-p[i],t.z-p[i+2])<1.2);
                if(t){t.n++;t.x+=(p[i]-t.x)/t.n;t.z+=(p[i+2]-t.z)/t.n;}
                else trunks.push({x:p[i],z:p[i+2],n:1});
            }
        }
    }
    const gone=trunks.filter(t=>coasterTrees.some(([x,z])=>Math.hypot(t.x-x,t.z-z)<1.5)
        ||rideClearings.some(([x,z,r])=>Math.hypot(t.x-x,t.z-z)<r)
        ||walkLines.some(line=>line.some(([x,z])=>Math.hypot(t.x-x,t.z-z)<1.8)));
    for(const {it,p,vb} of parts){
        for(let i=0;i<p.length;i+=3){
            if(!gone.some(t=>Math.hypot(t.x-p[i],t.z-p[i+2])<8))continue;
            let best=null,d=1e9;
            for(const t of trunks){const e=Math.hypot(t.x-p[i],t.z-p[i+2]);if(e<d){d=e;best=t}}
            if(gone.includes(best)){p[i]=best.x;p[i+1]=-5;p[i+2]=best.z;}
        }
        it.writeData("POSITION",p,vb.numVertices);it.end();
    }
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
    // Codex's spots, each pushed back just far enough that legs and swept
    // moving parts clear the booths and each other (12/17).
    place(root,"Firecracker",build(firecracker),-61,16.9,-2.4,73,[12,14,5]).setLocalScale(1.3,1.3,1.3);
    place(root,"Moon Diver",build(moon),37.8,17.5,76.6,159,[13,15,3]).setLocalScale(1.25,1.25,1.25);
    place(root,"Sidewinder",build(sidewinder),-64,13,55,76,[11,11,11]).setLocalScale(1.3,1.3,1.3);
    place(root,"Star Swings",build(swings),-59,15,23,0,[11,16,11]);
    place(root,"Sky Clipper",build(clipper),57,18,10.75,-90,[17,18,5]);
    // Tall rides in a row in the open ground behind Midway 2 (its booths end at z 73, On Point at 85).
    place(root,"Lookout",build(lookout),-32,20,88,0,[7,24,7]);
    place(root,"Comet Flyer",build(starFlyer),-12,18,92,0,[10.5,22,10.5]);
    place(root,"Sky Plunge",build(dropTower),14,21,100,0,[6.5,24,6.5]);
    // Back at its original spot behind the midway; boothSideLegs drops the legs that hit booths.
    const coaster=place(root,"Rattler",build(rails),20,0,-18,0);
    const car=build(trainCar),move=trainPath();
    for(let i=0;i<5;i++)cars.push(place(coaster,"Rattler car",car,0,0,0,0));
    // Swings along x over the open ground behind Sky Pop and Critter Crack Shot.
    place(root,"Thunder Pendulum",build(pendulum),-31,22,-38,0,[22.5,23,10.5]);
    // Between the Ticket Arcade and the Sky Clipper; radius 8.6 against the old 3.55.
    place(root,"Golden Gallop",build(carousel),60,5,31,0,[9.5,5.9,9.5]);
    const bolter=place(root,"Backwoods Bolt",build(woodRails),0,0,0,0);
    const boltCar=build(g=>trainCar(g,blue,cream)),boltMove=trainPath(bolt,150,24.5),boltCars=[];
    for(let i=0;i<5;i++)boltCars.push(place(bolter,"Backwoods Bolt car",boltCar,0,0,0,0));
    let time=7;
    move(cars,time);boltMove(boltCars,time+20);
    function tick(dt){
        if(!root.enabled)return;
        time+=dt*(lowMotion.matches ? .25 : 1);
        paint.setParameter("rideTime",time);
        paint.setParameter("chase",lowMotion.matches?0:(time*.85)%1);
        const frustum=camera.camera.frustum;
        if(frustum.containsAabb(coaster.render.meshInstances[0].aabb))move(cars,time);
        if(frustum.containsAabb(bolter.render.meshInstances[0].aabb))boltMove(boltCars,time+20);
    }
    tick(0);
    return {root,tick,destroy(){root.destroy();paint.destroy();}};
}
