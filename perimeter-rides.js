import {chairRides,rideMotion,rideFrames,motionTypes,parkMotion,ease} from "./ride-motion.mjs";
import {buildTrack} from "./coaster-motion.mjs";
import {refreshments} from "./refreshments.js";
import {walkwayMesh} from "./walkway-mesh.mjs";
import {gardens,hedgeMap} from "./ride-gardens.js";
import {rideAudio} from "./ride-audio.js";
import {avenue,porticos} from "./ride-avenue.js";
import {paths, gates, stations} from "./park-map.mjs";
import {TANK,circuit,tank,point,newDriver,drive} from "./tank-rally.mjs";
import {rideSeats,attachSeats,boardingPath,riderView} from "./ride-camera.js";
import enamelUrl from "./textures/midway2/painted-slat_color.webp";
import {bakeBulbs,bindFinishes,rideFragment as fragmentGLSL,brass as gold,iron as steel, lacqueredWood as walnut} from "./ride-materials.js";
import {Texture, PIXELFORMAT_RGBA32F, Entity, Mesh, MeshInstance, VertexIterator, ShaderMaterial, BoundingBox, Vec3, CULLFACE_NONE,
    SEMANTIC_POSITION, SEMANTIC_COLOR, SEMANTIC_NORMAL, SEMANTIC_TEXCOORD0, SEMANTIC_TEXCOORD1, SEMANTIC_TEXCOORD2, SEMANTIC_TEXCOORD3} from "playcanvas";

// Static steel, moving assemblies and lamps share a vertex buffer per ride.
// The pivot index reads the same rigid frame used by riders and camera.
const vertexGLSL = `
attribute vec3 aPosition,aNormal,aGlow;
attribute vec4 aEdge;
varying vec3 vNormal,vGlow;
varying vec4 vEdge;
attribute vec4 aColor;
attribute vec3 aMotion;
attribute vec2 aUV;
uniform mat4 matrix_model;
uniform mat4 matrix_viewProjection;
uniform highp sampler2D rideFrames;
uniform float chase;
varying vec3 vLight,vWorld,vObject;
varying float lamp,surface;
varying vec2 vUV;
void main(){
    vec3 n=aNormal,p=aPosition;
    int slot=int(aMotion.x+.5);
    if(slot>0){
        mat4 pose=mat4(texelFetch(rideFrames,ivec2(0,slot),0),
                       texelFetch(rideFrames,ivec2(1,slot),0),
                       texelFetch(rideFrames,ivec2(2,slot),0),
                       texelFetch(rideFrames,ivec2(3,slot),0));
        p=(pose*vec4(p,1.)).xyz;
        n=mat3(pose)*n;
    }
    vNormal=mat3(matrix_model)*n;
    vGlow=aGlow;vEdge=aEdge;
    vLight=aColor.rgb;
    if(aColor.a>0.) {
        float wave=.5+.5*cos(6.28318*(aColor.a-chase));
        vLight*=.92+2.42*wave*wave;
    }
    lamp=aColor.a;surface=aMotion.z;vUV=aUV;
    vWorld=(matrix_model*vec4(p,1.)).xyz;
    vObject=aPosition;
    gl_Position=matrix_viewProjection*vec4(vWorld,1.);
}`;
const TAU=Math.PI*2, cos=Math.cos, sin=Math.sin;
const red=[.63,.045,.024], cream=[.91,.72,.42],
    white=[1,.78,.4], cyan=[.06,.84,1], pink=[1,.07,.35], blue=[.012,.18,.32], dark=[.036,.023,.042];
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const mul=(a,n)=>a.map(v=>v*n);
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const unit=a=>mul(a,1/Math.hypot(...a));
const xy=(r,a,z=0)=>[r*cos(a),r*sin(a),z];
const xz=(r,a,y=0)=>[r*cos(a),y,r*sin(a)];
function geometry(frames){
    const positions=[],colors=[],motion=[],uv=[],indices=[],normals=[],edges=[],lamps=[];
    // Finish number is independent of the beam's baked shading.
    const finish=c=>c===timber||c===timberDark?1:c===steel?2:c===gold?3:c===walnut?4:0;
    let mode=0,offset=0;
    function vertex(p,c,phase=0,kind=0,u=0,v=0,normal=null,s=0,t=0,w=0,h=0){
        if(normal)normals.push(...normal);else normals.push(0,0,0);
        edges.push(s,t,w,h);
        positions.push(...p);colors.push(...c,phase);motion.push(mode,offset,kind);uv.push(u,v);
    }
    function quad(a,b,c,d,color,kind=finish(color)){
        const n=positions.length/3;
        const length=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
        const width=Math.hypot(a[0]-d[0],a[1]-d[1],a[2]-d[2]);
        const shift=((n*13)%79)/79,scale=kind===4?.32:kind===1?.4:.56;
        vertex(a,color,0,kind,0,shift,null,0,0,length,width);
        vertex(b,color,0,kind,length*scale,shift,null,length,0,length,width);
        vertex(c,color,0,kind,length*scale,shift+width*.88,null,length,width,length,width);
        vertex(d,color,0,kind,0,shift+width*.88,null,0,width,length,width);
        indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    function beam(a,b,w,color,depth=w){
        const axis=unit(add(b,mul(a,-1)));
        const u=unit(cross(axis,Math.abs(axis[2])>.95?[1,0,0]:[0,0,1])),v=cross(axis,u);
        const corners=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(p,add(mul(u,i*w*.5),mul(v,j*depth*.5))));
        const l=corners(a),r=corners(b);
        for(let i=0;i<4;i++){
            const j=(i+1)%4;
            quad(l[i],r[i],r[j],l[j],mul(color,[.76,.94,.87,1][i]),finish(color));
        }
        quad(...l,color);quad(...r,color);
    }
    function box([x,y,z],w,h,d,c){beam([x-w/2,y,z],[x+w/2,y,z],h,c,d);}
    function lamp([x,y,z],c,phase,r=.115){
        lamps.push([x,y,z,c,r,mode]);
        const lit=.01+.98*(phase-Math.floor(phase));
        lathe((h,u,v)=>[x+u,y+h,z+v],[[-r,0],[-r*.49,r*.87],[r*.49,r*.87],[r,0]],c,r>.12?9:6,lit);
    }
    function ring(radius,z,color,width,bulbs,n=48){
        for(let i=0;i<n;i++){
            const a=TAU*i/n;
            beam(xy(radius,a,z),xy(radius,a+TAU/n,z),width,color);
            if(bulbs)lamp(xy(radius,a,z+.1),bulbs,6*i/n,.17);
        }
    }
    // Turn variable-radius sections around an arbitrary axis, for painted
    // horses, wheel hubs, brass tubing and other rounded trim.
    function lathe(at,sections,paint,n=10,emission=0){
        let first=-1;
        const rings=sections.map(([x,r,d=r,h=0])=>{
            const center=at(x,h,0),point=(c,s)=>at(x,r*c+h,d*s);
            return {point,center,r};
        });
        for(let j=0;j<rings.length;j++){
            const [x]=sections[j],{point,center,r}=rings[j];
            const before=rings[Math.max(0,j-1)],after=rings[Math.min(j+1,rings.length-1)];
            const base=positions.length/3;
            for(let i=0;i<n;i++){
                const a=TAU*i/n,c=cos(a),s=sin(a),p=point(c,s);
                let normal;
                if(r<.00001){
                    normal=unit(add(center,mul((j?before:after).center,-1)));
                }else{
                    const axis=add(after.point(c,s),mul(before.point(c,s),-1));
                    const radial=add(p,mul(center,-1));
                    const tangent=add(point(-s,c),mul(center,-1));
                    normal=unit(cross(tangent,axis));
                    if(normal[0]*radial[0]+normal[1]*radial[1]+normal[2]*radial[2]<0)normal=mul(normal,-1);
                }
                if(!Number.isFinite(normal[0]))normal=null;
                vertex(p,paint,emission,finish(paint),x,i/n,normal);
                if(first>=0){
                    const j=(i+1)%n;
                    indices.push(first+i,base+i,base+j,base+j,first+j,first+i);
                }
            }
            first=base;
        }
    }
    function ball([x,y,z],w,h,d,color,n=10){
        lathe((v,a,b)=>[x+a,y+v,z+b],[-1,-.8,-.4,0,.4,.8,1].map(t=>[t*h,Math.sqrt(1-t*t)*w,Math.sqrt(1-t*t)*d]),color,n);
    }
    return {beam,box,lamp,ring,quad,lathe,ball,pivot(k,a=0){mode=frames.slot(k,a);offset=k;},
        mesh(device){
            const m=new Mesh(device);
            m.setNormals(normals);m.setUvs(2,edges,4);m.setUvs(3,bakeBulbs(positions,lamps,motion),3);
            m.setPositions(positions);m.setColors(colors);m.setUvs(0,motion,3);m.setUvs(1,uv);m.setIndices(indices);m.update();
            return m;
        }};
}
function trestle(g,height,paint,planes=[-1.7,1.7]){
    for(const z of planes){
        for(const s of [-1,1]){
            g.beam([s*6,-height,z],[0,0,z],.55,paint);
            g.beam([s*4,-height,z],[0,0,z],.23,cream);
            for(let i=1;i<22;i++)g.lamp([s*6*i/22,-height*i/22,z+.29],white,i/7,.14);
        }
        g.beam([-3,-height/2,z],[3,-height/2,z],.3,paint);
    }
    g.beam([0,0,planes[0]-.3],[0,0,Math.max(0,planes[1])+.3],.75,gold);
}
// Rounded flanged panels, pressed ribs and enamel over a riveted underframe.
// The yoke hangs off the carrier. None of the cabin inherits its inversion.
function gondola(g,c,glass,fire){
    const sill=[.77,.613,.372],trim=[.062,.083,.109];
    function shell(y0,y1,w0,d0,w1,d1,paint,closed=false){
        const point=(k,w,d,h)=>{
            const a=k*TAU/32,edge=n=>Math.sign(n)*Math.abs(n)**.46;
            return [w*edge(cos(a)),h,d*edge(sin(a))];
        };
        for(let i=0;i<32;i++){
            const l=point(i,w0,d0,y0),r=point(i+1,w0,d0,y0),p=point(i,w1,d1,y1),q=point(i+1,w1,d1,y1);
            g.quad(l,r,q,p,paint);
            if(closed){
                g.quad(l,r,[0,y0,0],[0,y0,0],trim);
                g.quad(p,q,[0,y1,0],[0,y1,0],paint);
            }
        }
    }
    shell(-.723,-.657,.615,.505,.72,.602,steel,true);
    shell(-.657,-.562,.72,.602,.781,.663,c);
    shell(-.563,-.063,.781,.663,.862,.734,c);
    shell(-.086,-.043,.862,.735,.875,.748,gold);
    shell(-.041,.037,.875,.748,.879,.748,sill);
    shell(.038,.076,.879,.748,.866,.739,steel);
    shell(.934,1.016,.944,.805,.944,.805,steel,true);
    shell(1.015,1.071,.945,.806,.932,.795,gold);
    shell(1.07,1.194,.932,.796,.761,.59,c);
    shell(1.194,1.267,.761,.59,.25,.19,c,true);
    g.box([0,-.321,-.254],1.29,.165,.49,[.056,.023,.03]);
    g.box([0,-.007,-.514],1.33,.68,.149,[.041,.076,.116]);
    for(const side of [-1,1]){
        // Running irons stay visible when the car passes overhead.
        g.beam([side*.428,-.774,-.458],[side*.428,-.774,.458],.092,steel);
        for(const z of [-.358,.358]){
            g.beam([-.56,-.793,z],[.56,-.793,z],.081,trim);
            g.ball([side*.428,-.841,z],.044,.026,.044,gold,6);
        }
        for(const end of [-1,1]){
            const x=side*.694,z=end*.576;
            g.lathe((h,u,v)=>[x+u,h,z+v],[[.02,.06],[.16,.061],[.188,.042],[.83,.042],[.869,.068],[.95,.069]],steel,10);
            for(const h of [.172,.85])g.lathe((v,u,w)=>[x+u,v,z+w],[[h-.018,.065],[h+.018,.065]],gold);
        }
        g.beam([side*.806,-.507,-.446],[side*.806,-.507,.446],.048,gold);
        g.beam([side*.72,.354,-.57],[side*.72,.354,.57],.041,gold);
        for(const x of [-.47,0,.47]){
            g.lathe((d,u,h)=>[x+u,h-.284,side*d],[[.61,.12],[.721,.133],[.762,.105],[.77,.07]],steel,12);
            g.lamp([x,-.285,side*.769],glass,x+.5,.081);
        }
        for(const x of [-.59,-.3,0,.3,.59]){
            g.ball([x,-.475,side*.687],.021,.021,.022,gold,6);
            g.ball([x,.988,side*.809],.019,.02,.018,gold,6);
        }
        g.beam([-.596,-.54,side*.68],[.596,-.54,side*.68],.031,sill);
        g.beam([-.65,.909,side*.621],[.65,.909,side*.621],.047,c);
    }
    if(fire){
        g.lathe((d,x,y)=>[x,y,d],[[-1.53,.1],[-.87,.102],[-.81,.184],[-.655,.194]],steel,12);
        g.beam([0,.045,-.82],[0,1.17,-.82],.1,steel);
        g.beam([0,1.173,-.82],[0,1.262,0],.103,gold);
    }
}
function firecracker(g){
    trestle(g,11.35,red);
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
        g.pivot(2,i);
        gondola(g,i%2?[.567,.021,.014]:[.792,.304,.015],white,true);
    }
}
function moon(g){
    // Cantilever the cars from the rear wheel. With a wheel on each side,
    // the front spokes swept through the view and the entrance at the bottom.
    trestle(g,12.36,blue,[-2.8,-1.98]);
    g.pivot(3);
    const z=-1.24;
    g.ring(11,z,blue,.232,cyan,80);
    g.ring(9.8,z,cream,.125,null,64);
    for(let j=0;j<16;j++){
        // The spokes straddle the cabin centre. A short journal projects
        // through the rear wall, under the window, on the line of each seat.
        const axle=TAU*j/16,a=axle+TAU/32;
        g.beam([0,0,z],xy(11,a,z),.145,blue);
        g.beam(xy(3.5,a,z),xy(9.8,a+.3927,z),.08,steel);
        g.beam(xy(11,axle,z),xy(11,axle,-.42),.173,gold);
        for(let k=2;k<17;k++)g.lamp(xy(k*.58,a,z+.09),j%2?white:cyan,j/8-k/18,.135);
    }
    g.ring(2.1,z+.15,gold,.3,white,24);
    for(let i=0;i<16;i++){
        g.pivot(4,i);gondola(g,i%2?blue:red,cyan,false);
    }
}
function sidewinder(g){
    // Telescoping hydraulic column under the rising turntable.
    g.pivot(17);
    g.box([0,5,0],2.96,10,2.96,steel);
    for(let i=0;i<12;i++){
        const a=i*TAU/12;
        g.beam(xz(4.5,a,.03),xz(1.55,a,9.3),.25,i%2?blue:red);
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
        g.box([0,.324,0],1.87,.43,1.5,i%2?pink:blue);
        g.box([0,.57,0],1.76,.115,1.41,dark);
        g.box([0,.893,-.53],1.85,.68,.35,gold);
        g.box([0,.921,-.35],1.73,.54,.11,dark);
        for(const s of [-1,1])g.beam([s*.82,.51,.6],[s*.82,.97,.48],.062,steel);
        g.beam([-.85,.97,.48],[.85,.97,.48],.076,cream);
        g.box([0,.232,.755],1.78,.09,.04,gold);
        for(let j=-1;j<=1;j++)g.lamp([j*.58,.369,.79],white,j/4,.15);
    }
}
function flyingChair(g,ride,i,paint){
    const L=ride.length;
    // A real forked suspension, all in the swivelling hanger's local frame.
    // The clevis pin is the origin; both chains finish inside the chair lugs.
    const p=(x,y,z=0)=>[x,y-L,z];
    g.ball([0,0,0],.115,.137,.115,steel);
    for(const s of [-1,1]){
        const hinge=[s*.053,-.036,0],lug=p(s*.468,.718);
        g.beam(hinge,lug,.041,steel);
        // Keep a highlight along each cable that connects at long range too.
        g.beam(add(hinge,[.012,0,.014]),add(lug,[.012,0,.014]),.019,cream);
        g.ball(lug,.071,.074,.071,gold,9);
        g.beam(lug,p(.452*s,.1,-.28),.046,steel);
        g.beam(lug,p(.452*s,.1,.245),.046,steel);
        g.beam(p(.445*s,.09,.221),p(.445*s,.558,.453),.05,gold);
        g.box(p(.458*s,.104),.082,.175,.734,paint);
        g.ball(p(.463*s,.575,.44),.057,.059,.059,gold,8);
    }
    g.box(p(0,.026),.98,.183,.788,paint);
    g.box(p(0,.157,.021),.87,.113,.673,dark);
    g.box(p(0,.529,-.32),.925,.701,.157,blue);
    g.box(p(0,.56,-.224),.78,.59,.071,dark);
    g.box(p(0,.865,-.32),.97,.071,.185,gold);
    g.beam(p(-.46,.56,.451),p(.46,.56,.451),.051,cream);
    for(let i=0;i<4;i++)g.lamp(p(-.32+i*.217,.59,-.426),white,i/4,.049);
    for(const x of [-.31,.31])g.beam(p(x,-.108,-.33),p(x,-.108,.33),.062,steel);
}

function hangers(g,name){
    const ride=chairRides[name];
    for(let j=0;j<ride.n;j++){
        const a=ride.phase+TAU*j/ride.n;
        // The stationary half of each swivel is welded into the perimeter ring.
        g.pivot(ride.crown);
        g.beam(xz(ride.r,a),xz(ride.r,a,.6),.102,gold);
        g.beam(xz(ride.r-.35,a,.58),xz(ride.r,a,.058),.072,steel);
        g.ball(xz(ride.r,a,.105),.14,.11,.14,gold);
        g.pivot(ride.chair,j);
        flyingChair(g,ride,j,j%2?red:[.92,.351,.019]);
    }
}
// A scalloped canvas crown with paired chains and outward-flung chairs.
function swings(g){
    g.box([0,-7.5,0],1.4,15,1.4,blue);
    for(let j=0;j<8;j++){
        const a=j*TAU/8;
        g.beam(xz(3,a,-15),[0,-10,0],.32,gold);
        for(let k=0;k<15;k++)g.lamp(xz(1,a,-k*.79),white,k/5,.16);
    }
    g.pivot(7);
    for(let j=0;j<32;j++){
        const a=j*TAU/32,b=(j+1)*TAU/32;
        const edge=t=>xz(6.7,t,1.31);
        g.quad(edge(a),edge(b),xz(.4,b,3.45),xz(.4,a,3.45),j%2?cream:red);
        g.quad(edge(a),edge(b),xz(6.7,b,.37),xz(6.7,a,.37),j%2?blue:red);
        g.beam(edge(a),xz(.4,a,3.45),.13,gold);
        g.beam([0,.69,0],xz(6.7,a,.69),.147,blue);
        for(let k=0;k<3;k++){
            const t=a+(b-a)*k/3;
            g.lamp(xz(6.8,t,.737+.19*cos(32*t)),white,j/8,.16);
        }
    }
    hoop(g,6.16,.59,red,.135,null,32);
    g.box([0,4.1,0],.2,2.1,.2,cream);
    g.quad([0,5,0],[2.6,4.6,0],[1.3,4.35,0],[0,4,0],red);
    hangers(g,"Star Swings");
}

// Lit swinging ship behind the Hall of Fame. The hull and hangers swing
// about the axle while the illuminated star and A-frame stay fixed.
function clipper(g){
    trestle(g,14.65,blue);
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
        g.box([j,y+1.291,0],.224,.746,2.5,blue);
        g.box([j,y+1.665,0],.249,.063,2.56,gold);
        g.box([j+.35,y+1.22,0],.49,.195,2.42,dark);
        for(const s of [-1,1]){
            g.beam([j,y+1.08,s*1.35],[j,y+1.97,s*1.35],.059,gold);
            if(j!==0||s<0)g.beam([j,y+1.97,s*1.35],[j+1,next+1.97,s*1.35],.067,cream);
            g.ball([j,y+2,s*1.35],.081,.084,.081,gold,7);
            g.lamp([j-.125,y+1.54,s*1.11],white,j/7,.052);
        }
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
function deck(g,r,y,paint,entrance=-Math.PI/2){
    for(let i=0;i<8;i++){
        const a=TAU*i/8,b=a+TAU/8;
        g.quad(xz(r,a,y+.42),xz(r,b,y+.42),[0,y+.42,0],[0,y+.42,0],paint);
        g.quad(xz(r,a,y),xz(r,b,y),xz(r,b,y+.42),xz(r,a,y+.42),dark);
    }
    if(entrance===null)return;
    for(let i=0;i<40;i++){
        const a=i*TAU/40;
        if(cos(a+TAU/80-entrance)>.954)continue;
        g.beam(xz(r-.25,a,y+1.33),xz(r-.25,a+TAU/40,y+1.33),.09,gold);
        g.lamp(xz(r-.25,a,y+1.46),white,i/9,.092);
        if(i%2===0)g.beam(xz(r-.25,a,y+.42),xz(r-.25,a,y+1.35),.09,cream);
    }

}

// Sky Plunge: 42 m drop tower. Seats ring the lattice and plunge as one.
function dropTower(g){
    const b=-21;
    deck(g,6,b,blue);
    lattice(g,b,b+40,2.6,red,white);
    for(let i=0;i<4;i++){
        const a=TAU*i/4+Math.PI/4;
        g.beam(xz(1.94,a,b+.42),xz(1.84,a,b+7),.209,steel);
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
    deck(g,4.14,b,red);
    for(let i=0;i<8;i++){
        const a=TAU*i/8;
        g.beam(xz(3.55,a,b+.42),[0,b+5,0],.266,gold);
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
    const top=1.198;
    for(let j=0;j<24;j++){
        const a=j*TAU/24,c=(j+1)*TAU/24;
        g.quad(xz(5.6,a,top),xz(5.6,c,top),xz(.9,c,top+2.2),xz(.9,a,top+2.2),j%2?cream:blue);
        g.quad(xz(5.6,a,top),xz(5.6,c,top),xz(5.6,c,top-.7),xz(5.6,a,top-.7),j%2?red:gold);
        g.beam(xz(.9,a,top-.2),xz(5.6,a,top-.2),.14,steel);
        for(let k=0;k<2;k++)g.lamp(xz(5.72,a+k*TAU/48,top-.35),j%2?pink:white,j/6,.16);
    }
    hoop(g,5.14,.59,red,.135,null,24);
    hangers(g,"Comet Flyer");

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
        if(i!==21)g.quad(xz(4.3,a,y0),xz(4.3,c,y0),xz(4.3,c,y0+.7),xz(4.3,a,y0+.7),i%2?red:gold);
        if(i%2===1){
            g.beam(xz(3.28,a,y0+.47),xz(3.28,c,y0+.47),.15,red,.586);
            g.beam(xz(3.02,a,y0+.756),xz(3.02,c,y0+.756),.61,blue,.133);
        }
        g.quad(xz(4.3,a,y0+2.2),xz(4.3,c,y0+2.2),xz(1.7,c,y0+3),xz(1.7,a,y0+3),i%2?cream:blue);
        g.beam(xz(4.3,a,y0+.7),xz(4.3,a,y0+2.2),.1,gold);
        if(i!==21)g.lamp(xz(4.36,a+TAU/2/n,y0+.48),cyan,i/7,.10);
        g.lamp(xz(4.4,a,y0+2.25),white,i/9,.14);
    }
}

// Thunder Pendulum: an A-frame swings a long arm whose ring of outward seats spins.
// The axle is the origin; the swing runs along local x, the legs splay along z.
function pendulum(g){
    // At the bottom of the swing a trailing seat is lower than a stationary
    // one. Leave clearance for shoes over the whole sweep, not just at rest.
    const H=19.65,foot=[2.6,-H,10];
    deck(g,6,-H,red,null);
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
        for(const s of [-1,1]){
            const off=xz(s*.36,a+Math.PI/2);
            g.beam(add(add(seat,[0,.55,0]),off),add(xz(4.75,a,r+1.6),off),.048,cream);
        }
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
            const a=TAU*i/count,f=xz(1,a+Math.PI/2),s=xz(1,a);
            g.pivot(14);
            g.beam(add(xz(r,a,b+.6),mul(f,.315)),add(xz(r,a,b+5.5),mul(f,.315)),.07,gold);
            g.pivot(15,h);
            const c=add(xz(r,a),[0,b+2.1,0]),at=(df,dy,ds=0)=>add(c,add(add(mul(f,df),[0,dy,0]),mul(s,ds)));
            const coat=coats[h%coats.length];
            const mane=[dark,[.21,.062,.015],gold][h%3],blanket=h%2?red:blue;
            // Carved haunch, barrel, breast and arched neck in the horse's own frame.
            g.lathe(at,[[-.66,0],[-.59,.18,.134],[-.46,.242,.197,.012],[-.23,.205,.168],
                [.03,.212,.176,-.018],[.29,.237,.189],[.46,.23,.166,.032],[.565,.14,.102,.056],[.59,0]],coat,12);
            g.lathe((v,x,z)=>at(x,v,z),[[.026,.19,.15,.37],[.26,.158,.146,.435],
                [.49,.135,.108,.518],[.67,.122,.089,.656],[.73,0,.0,.68]],coat);
            g.lathe(at,[[.54,0,0,.675],[.62,.137,.112,.668],[.713,.145,.114,.664],
                [.83,.104,.09,.59],[.966,.091,.087,.527],[1.013,.071,.077,.508],[1.04,0,0,.51]],coat);
            // Scalloped mane, gilded headstall, muzzle band and plaited tail.
            for(let j=0;j<7;j++){
                const v=j/6;
                g.ball(at(.21+.352*v*v,.281+.44*v),.072,.09,.107,mane,7);
            }
            g.lathe(at,[[.873,.105,.094,.564],[.91,.101,.092,.546]],blanket);
            g.lathe(at,[[-.53,.042,.034,.14],[-.692,.084,.064,.125],[-.81,.071,.064,-.096],
                [-.91,.041,.046,-.233],[-1.02,0,0,-.21]],mane,8);
            g.lathe(at,[[-.283,.021,.205,.171],[-.231,.123,.23,.177],[.152,.121,.22,.172],[.223,.047,.21,.168]],blanket);
            g.lathe(at,[[-.229,.115,.209,.234],[-.11,.073,.198,.223],[.11,.061,.186,.23],[.19,.137,.18,.245]],dark);
            for(const sign of [-1,1]){
                const side=sign*.113;
                g.lathe((v,x,z)=>at(.622+x,v,z+side*.56),[[.72,.045,.032],[.818,.036,.023],[.926,0,0,-.026]],coat,7);
                g.ball(at(.722,.698,side),.027,.023,.013,dark,7);
                g.ball(at(.739,.706,side*1.08),.009,.008,.005,white,6);
                g.ball(at(.98,.538,side*.73),.019,.011,.007,dark,6);
                g.beam(at(.65,.766,side),at(.877,.496,side*.91),.018,gold);
                g.beam(at(.877,.496,side*.91),at(.22,.37,side*1.66),.018,dark);
                g.beam(at(-.05,.247,side*2),at(-.048,-.109,side*2.15),.026,gold);
                g.ball(at(.39,.061,side*1.56),.088,.09,.036,gold,8);
                g.ball(at(.39,.061,side*1.81),.054,.058,.021,blanket,8);
                // Bent forelegs and hind legs with painted socks and hooves.
                for(const dir of [-1,1]){
                    const t=dir*sign;
                    const knee=at(dir*(t>0?.66:.51),t>0?-.21:-.31,side);
                    const ankle=at(dir*(t>0?.59:.77),t>0?-.445:-.52,side);
                    g.beam(at(dir*.395,-.075,side),knee,.103,coat);
                    g.ball(knee,.067,.067,.06,coat,6);
                    g.beam(knee,ankle,.075,coat);
                    g.ball(ankle,.069,.061,.057,dark,7);
                }
            }
            g.lamp(at(.55,.2,.17),h%2?cyan:pink,h/9,.08);
            g.lamp(at(.55,.2,-.17),h%2?cyan:pink,h/9,.08);
        }
    }
}

const timber=[.64,.52,.45],timberDark=[.32,.24,.21];
// Both cars and track hardware use the same distance samples and banked
// cross-sections. All support tops terminate below the cross ties.
function rails(g,track,wood){
    const count=Math.ceil(track.length/.54),step=track.length/count;
    for(let i=0;i<count;i++){
        const a=track.frame(i*step),b=track.frame((i+1)*step);
        g.beam(a.offset(-1.04,-.16),a.offset(1.04,-.16),.14,wood?timberDark:timber,.18);
        for(const s of [-1,1]){
            const d=s*.65;
            g.beam(a.offset(d),b.offset(d),.16,wood?steel:red);
            g.beam(a.offset(d,.084),b.offset(d,.084),.051,steel,.131);
            if(wood)g.beam(a.offset(d,-.35),b.offset(d,-.35),.215,timber,.243);
            g.beam(a.offset(d-.195,-.083),a.offset(d+.195,-.083),.046,steel,.186);
            for(const offset of [-.141,.141])g.ball(a.offset(d+offset,-.046),.022,.023,.022,gold,6);
        }
        // Chase lighting runs on an outrigger clear of the wheel flanges.
        if(i*step>2&&i*step<track.length-10){
            g.beam(a.offset(-1.06,-.12),b.offset(-1.06,-.12),.075,wood?steel:blue);
            if(i%2===0)g.lamp(a.offset(-1.06,.014),white,i/31,.108);
        }
        if(i%5)continue;
        const next=track.frame((i+5)*step);
        if(wood){
            const posts=[];
            for(const s of [-1,1]){
                const head=a.offset(.84*s,-.33),foot=a.offset(1.38*s);foot[1]=-.11;
                g.beam(foot,head,.229,timber);
                g.box([foot[0],.13,foot[2]],.366,.48,.366,steel);
                posts.push(y=>add(foot,mul(add(head,mul(foot,-1)),(y+.11)/(head[1]+.11))));
            }
            const top=a.p[1]-1;
            for(let y=.32;y<top;y+=2.6){
                const h=Math.min(y+2.6,top);
                g.beam(posts[0](y),posts[1](y),.115,timberDark);
                if(h-y>.65){
                    g.beam(posts[0](y+.06),posts[1](h),.094,timber);
                    g.beam(posts[1](y+.06),posts[0](h),.094,timber);
                }
            }
        }else{
            const [x,y,z]=a.p,foot=[x,-.12,z],cap=a.offset(0,-.353);
            g.beam(a.offset(-.89,-.29),a.offset(.89,-.29),.14,blue);
            g.beam(foot,cap,.246,blue);
            g.box([x,.117,z],.421,.465,.421,steel);
            const mid=[x,y*.51,z],far=[next.p[0],next.p[1]*.51,next.p[2]];
            g.beam(foot,far,.126,steel);
            if(y>6){
                g.beam(mid,far,.136,blue);
                g.beam(mid,next.offset(0,-.44),.136,steel);
                const wide=a.offset(-2.54);wide[1]=-.11;
                g.beam(wide,cap,.213,blue);
                g.beam(wide,far,.105,cream);
            }
        }
    }
}

// Access steps terminate outside the swept radius of the chair, boat or
// turntable. Each flight follows the same centre as the boarding camera.
function boardingSteps(g){
    function flight(x,z,dx,dz,height,width=1.77){
        const len=Math.hypot(dx,dz),steps=Math.ceil(height/.192);
        const point=(u,h,side)=>[x+dx*u+dz*side/len,h,z+dz*u-dx*side/len];
        for(let i=0;i<steps;i++){
            const l=i/steps,r=(i+1)/steps,y=height*r,w=width/2;
            g.quad(point(l,y,-w),point(l,y,w),point(r,y,w),point(r,y,-w),walnut);
            g.quad(point(l,height*l,-w),point(l,height*l,w),point(l,y,w),point(l,y,-w),timberDark);
            for(const s of [-w,w])g.quad(point(l,-.12,s),point(r,-.12,s),point(r,y,s),point(l,y,s),blue);
            g.beam(point(l,y+.01,-w),point(l,y+.01,w),.036,gold);
        }
        for(const s of [-width*.5,width*.5]){
            g.beam(point(0,.82,s),point(1,height+.82,s),.063,gold);
            for(const u of [0,.5,1])g.beam(point(u,height*u-.075,s),point(u,height*u+.82,s),.071,blue);
            g.lamp(point(0,.91,s),white,s,.08);
        }
    }
    flight(-55.04,-2.4,-1.05,0,.84);
    flight(39,80.58,0,-2.75,.72);
    flight(-54.25,51,-1.56,0,1.08);
    flight(-54.29,23,-2.09,0,.378);
    flight(-12,85.04,0,1.345,.398);
    flight(50.4,11.13,2.51,0,2.166,1.57);
    flight(-32,80.16,0,3.38,1.077);
    flight(14,92.59,0,3.37,1.043);
    flight(-31,-30.58,0,-3.18,1.94);
}

// The stairs and queue are on the approach side. Both trains leave along +X.
function station(g,{x,z,side},paint){
    const at=(u,h,v)=>[x+u,h,z+side*v];
    g.box(at(-4,1.35,2.38),11,2.7,2.7,paint);
    for(let i=0;i<10;i++){
        const v=1.12+i*.28;
        g.box(at(-4,2.72,v),11.1,.12,.275,walnut);
        for(const x of [-9,-6,-2,1])g.box(at(x,2.782,v),.036,.01,.036,steel);
    }
    for(let j=0;j<20;j++){
        const u=-9.2+j*.552;
        g.box(at(u,1.36,3.8),.049,2.7,.066,timber);
        if(j%2===0)g.lamp(at(u,2.49,3.84),gold,j/6,.081);
    }
    for(const v of [.17,.31,2.32,2.67])g.box(at(-4,v,3.84),11,.087,.07,cream);
    for(let i=0;i<16;i++){
        const h=(16-i)*2.78/16;
        g.box(at(-4,h/2,3.98+i*.36),2.5,h,.36,i%2?timber:timberDark);
        for(const s of [-1,1])if(i%3===0)g.box(at(-4+s*1.25,h+.46,3.98+i*.36),.09,1,.09,cream);
    }
    for(const s of [-1,1]){
        g.beam(at(-4+s*1.25,3.8,3.8),at(-4+s*1.25,1,9.7),.12,gold);
        for(const u of [-9,1]){
            g.box(at(u,3,s*2.7),.18,6,.18,cream);
            g.beam(at(u,4.7,s*2.7),at(u,6,s*1.5),.16,paint);
        }
        g.beam(at(-9.8,6,s*3.8),at(1.8,6,s*3.8),.2,paint);
        for(let i=0;i<24;i++){
            const u=-10+i*.5;
            g.quad(at(u,6,s*3.8),at(u+.5,6,s*3.8),at(u+.5,7,0),at(u,7,0),i%2?paint:cream);
            g.lamp(at(u,5.86,s*3.8),white,i/8,.115);
        }
    }
}
function trainCar(g,body=red,trim=gold){
    g.box([0,.5,0],1.74,.71,1.53,body);
    g.box([0,.8,0],1.78,.16,1.59,trim);
    for(const z of [-.69,-.47,-.25,0,.25,.47,.69]){
        g.ball([.814,.888,z],.029,.017,.029,steel,8);
        g.box([.814,.905,z],.034,.003,.006,dark);
    }
    g.box([-.6,1.05,0],.35,.55,1.35,dark);
    // Upholstered seats, a chrome lap bar and headlamps.
    for(const z of [-.67,.67])g.beam([.62,.82,z],[.62,1.25,z],.05,steel);
    g.lathe((u,x,y)=>[.62+x,1.25+y,u],[[-.68,.036],[.68,.036]],gold,12);
    for(const z of [-.51,-.22,.22,.51]){
        g.lathe((u,x,y)=>[.62+x,1.25+y,u],[[z-.09,.038],[z-.082,.047],[z+.082,.047],[z+.09,.038]],dark,12);
        for(let i=-2;i<=2;i++)g.lathe((u,x,y)=>[.62+x,1.25+y,u],[[z+i*.03,.049],[z+i*.03+.005,.049]],steel,10);
    }
    for(const z of [-.37,.37]){
        g.ball([-.44,1.18,z],.18,.34,.31,blue);
        g.box([.02,.92,z],.63,.13,.61,blue);
        g.ball([-.42,1.47,z],.16,.135,.257,body);
        g.lamp([.88,.48,z],white,z,.145);
    }
    for(const z of [-.79,.79]){
        for(const x of [-.57,0,.57])g.lamp([x,.5,z],white,x,.115);
        for(const x of [-.52,.52]){
            const s=Math.sign(z);
            g.lathe((r,u,v)=>[x+u,.107+v,s*r],[[.55,0],[.55,.146],[.731,.146],[.751,.135],[.755,0]],steel,12);
            g.ball([x,.107,.752*s],.064,.064,.035,gold,8);
        }
    }
}
// Raised straw on the same centre lines that navigation uses.
export function strawWalkways(app,parent,material){
    const {pos,nor,uv,idx}=walkwayMesh(paths);
    const mesh=new Mesh(app.graphicsDevice);
    mesh.setPositions(pos);mesh.setNormals(nor);mesh.setUvs(0,uv);mesh.setIndices(idx);mesh.update();
    const e=new Entity("Straw ride walkways");
    e.addComponent("render",{meshInstances:[new MeshInstance(mesh,material)],castShadows:false});
    parent.addChild(e);
    return e;
}

// The original compressed tree mesh spans multiple rides. Retire that layer as
// a unit (splitting individual triangles stretched branches across the tracks).
// The new grove in evening.js follows the expanded footprint.
export function openGround(midway){
    for(const r of midway.findByName("Fairground perimeter surfaces").findComponents("render"))r.enabled=false;
    const gallery=midway.findByName("Gallery and boardwalk surfaces");
    const app=gallery.findComponent("render").system.app;
    const surfaces=gallery.findComponents("render").flatMap(r=>r.meshInstances);
    const grass=surfaces.find(m=>m.material.name==="Trampled fairground grass");
    const straw=surfaces.find(m=>m.material.name==="Straw-strewn walk");
    strawWalkways(app,midway.parent,straw.material);
    const field=new Mesh(app.graphicsDevice);
    field.setPositions([-198,-.124,-174,198,-.124,-174,198,-.124,226,-198,-.124,226]);
    field.setNormals([0,1,0,0,1,0,0,1,0,0,1,0]);
    field.setUvs(0,[0,0,100,0,100,100,0,100]);
    field.setIndices([0,2,1,0,3,2]);field.update();
    const ground=new Entity("Fairground meadow");
    ground.addComponent("render",{meshInstances:[new MeshInstance(field,grass.material)],castShadows:false});
    midway.parent.addChild(ground);
    // Move the decorative tents back beyond the new station runs. Gallery
    // positions use Blender axes, the skyline is already in world space.
    const seen=new Set();
    for(const node of [gallery,midway.findByName("Midway skyline surfaces")]){
        for(const r of node.findComponents("render"))for(const {mesh,material} of r.meshInstances){
            if(!/Aged ivory canvas|Oxide red enamel|Tarnished brass/.test(material.name))continue;
            const vb=mesh.vertexBuffer;if(seen.has(vb))continue;
            seen.add(vb);
            const it=new VertexIterator(vb),p=[];it.readData("POSITION",p);
            for(let i=0;i<p.length;i+=3){
                const x=p[i]-(node===gallery?3.71:0),j=i+(node===gallery?1:2),z=p[j]-(node===gallery?2.05:0);
                if(z< -10&&(x>5||x< -19.8||z< -18.5))p[j]-=44;
                if(z>72)p[j]+=34;
                if(node===gallery&&z>3&&z<18.4&&(Math.abs(x+47.71)<.055||Math.abs(x-40.71)<.055))p[i+2]+=3;
            }
            it.writeData("POSITION",p,vb.numVertices);it.end();
        }
    }
}

export function mountRides(app,world,group,camera,fetchModel,audio){
    const root=group(world,"Perimeter rides"),cars=[];
    const paint=new ShaderMaterial({uniqueName:"CarnivalRideSteel",vertexGLSL,fragmentGLSL,
        attributes:{aPosition:SEMANTIC_POSITION,aColor:SEMANTIC_COLOR,aMotion:SEMANTIC_TEXCOORD0,aUV:SEMANTIC_TEXCOORD1,
            aNormal:SEMANTIC_NORMAL,aEdge:SEMANTIC_TEXCOORD2,aGlow:SEMANTIC_TEXCOORD3}});
    const frames=rideFrames(),states=[];
    const frameTexture=Texture.createDataTexture2D(app.graphicsDevice,"Ride frames",4,256,PIXELFORMAT_RGBA32F);
    paint.setParameter("rideFrames",frameTexture);
    paint.sceneTexturesWrite=true;
    paint.cull=CULLFACE_NONE;
    const leaves=hedgeMap(app.graphicsDevice);
    paint.setParameter("leaves",leaves);
    const decor=avenue(app,world,fetchModel);
    const image=new Image();image.src=enamelUrl;
    const enamel=new Texture(app.graphicsDevice,{mipmaps:true,anisotropy:4});
    root.enabled=false;
    const loaded=Promise.all([decor.loaded,image.decode()]).then(()=>{
        enamel.setSource(image);paint.setParameter("enamel",enamel);
    });
    const lowMotion=matchMedia("(prefers-reduced-motion: reduce)");
    function build(draw){
        const g=geometry(frames);draw(g);return g.mesh(app.graphicsDevice);
    }
    function place(parent,name,mesh,x,y,z,yaw,bounds){
        const e=group(parent,name);
        e.setLocalPosition(x,y,z);e.setLocalEulerAngles(0,yaw,0);
        const mi=new MeshInstance(mesh,paint);
        e.addComponent("render",{meshInstances:[mi],castShadows:false,receiveShadows:false});
        // PlayCanvas resets per-mesh bounds when attaching a render component.
        // Set them on the component afterwards to include the full swept ride.
        if(bounds)e.render.customAabb=new BoundingBox(new Vec3(),new Vec3(...bounds));
        return e;
    }
    for(let i=0;i<5;i++)place(root,"Fairground garden "+i,build(g=>gardens(g,i)),0,0,0,0);
    place(root,"Midway gates",build(porticos),0,0,0,0);
    // The animation bounds include the moving cars and the top of every swing.
    place(root,"Firecracker",build(firecracker),-62,14.75,-2.4,90,[12,15,5.5]).setLocalScale(1.3,1.3,1.3);
    place(root,"Moon Diver",build(moon),39,15.45,76.6,180,[13,15,3.8]).setLocalScale(1.25,1.25,1.25);
    place(root,"Sidewinder",build(sidewinder),-69,13,51,0,[12,12,12]).setLocalScale(1.3,1.3,1.3);
    place(root,"Star Swings",build(swings),-63,15,23,0,[12,16,12]);
    place(root,"Sky Clipper",build(clipper),57,14.65,10.75,-90,[18,18,5]);
    // Tall rides in a row in the open ground behind Midway 2 (its booths end at z 73, On Point at 85).
    place(root,"Lookout",build(lookout),-32,20,88,0,[7,24,7]);
    place(root,"Comet Flyer",build(starFlyer),-12,18,92,0,[10.5,22,10.5]);
    place(root,"Sky Plunge",build(dropTower),14,21,100,0,[6.5,24,6.5]);
    const rattler=buildTrack(false),bolt=buildTrack(true);
    const coaster=place(root,"Rattler",build(g=>rails(g,rattler,false)),0,0,0,0);
    const car=build(trainCar),move=rattler.move;
    for(let i=0;i<5;i++)cars.push(place(coaster,"Rattler car",car,0,0,0,0));
    // Swings along x over the open ground behind Sky Pop and Critter Crack Shot.
    place(root,"Thunder Pendulum",build(pendulum),-31,19.65,-40,0,[22.5,23,10.5]);
    // Between the Ticket Arcade and the Sky Clipper; radius 8.6 against the old 3.55.
    place(root,"Golden Gallop",build(carousel),60,5,31,0,[9.5,5.9,9.5]);
    const bolter=place(root,"Backwoods Bolt",build(g=>rails(g,bolt,true)),0,0,0,0);
    const boltCar=build(g=>trainCar(g,blue,cream)),boltMove=bolt.move,boltCars=[];
    for(let i=0;i<5;i++)boltCars.push(place(bolter,"Backwoods Bolt car",boltCar,0,0,0,0));
    place(root,"Ride access steps",build(boardingSteps),0,0,0,0);
    place(root,"Boarding platforms",build(g=>stations.forEach((s,i)=>station(g,s,i?blue:red))),0,0,0,0);
    const trains=stations.map((s,i)=>({...s,cars:i?boltCars:cars,move:i?boltMove:move,time:i?14:7,turn:0}));
    const load=4.8;
    for(const train of trains)train.load=load;
    const trainDwell=4.5;
    function runTrain(train,dt,ride,docked){
        const lap=train.move.seconds;
        if(ride===active){
            // During the walk an approaching train must finish its run before
            // the player reaches the top landing. Never move a boarded train
            // until the seat and the passenger loading sequence are complete.
            if(stage==="walking"&&train.time>load&&train.time<load+lap){
                train.time+=dt*Math.max(1,(load+lap-train.time)/Math.max(.05,path.travel*.64-boardingTime));
                if(train.time>=load+lap)train.time=0;
            }else if(stage==="running")train.time=Math.min(load+lap,elapsed);
            else if(stage==="leaving")train.time=Math.min(load+lap+trainDwell,load+lap+path.duration-boardingTime);
            else train.time=0;
        }else if(docked){
            if(train.time>load&&train.time<load+lap)train.time+=dt*1.86;
            else train.time=0;
        }else{
            train.time+=dt;
            if(train.time>load+lap+trainDwell){train.time=0;train.turn++;}
        }
        train.move(train.cars,Math.max(0,Math.min(lap,train.time-load)));
    }
    const trackRoot=place(root,TANK,build(circuit),0,0,0,0);
    const tanks=[0,1,2].map(i=>place(trackRoot,"Bumper tank",build(g=>tank(g,i)),0,0,0,0));
    let time=7,active=null,driver=newDriver(),elapsed=0;
    const sound=rideAudio(audio);
    const snacks=refreshments(app,root,camera,place,build,sound);
    const previousSeat=new Vec3();
    const rides=gates.map((g,i)=>({...g,node:root.findByName(g.name),train:trains.find(s=>s.name===g.name),
        seats:rideSeats(g.name),clock:(7+i*2.35)%(g.duration||1),docking:null,parked:false}));
    let stage="outside",path=null,boardingTime=0;
    function board(gate){
        if(active)return;
        active=rides.find(r=>r.name===gate.name);
        path=boardingPath(camera,active);
        boardingTime=0;elapsed=0;stage="walking";
        if(active.name===TANK){driver=newDriver();active.driver=driver;}
        sound.unlock();
    }
    function motionStep(r,dt,near){
        if(r.train)return runTrain(r.train,dt,r,near);
        if(r.name===TANK)return;
        if(r===active&&stage==="running"){
            r.clock=Math.min(elapsed,r.duration);
            r.docking=null;r.parked=false;
        }else if(near||r===active){
            if(!r.parked&&!r.docking){
                const source=rideMotion(r.name,r.clock,r.duration);
                r.docking={source,left:1,seconds:Math.max(2.4,source.lift/5.5)};
            }
            if(r.docking){
                const dock=r.docking;
                const rate=r===active?Math.max(1/dock.seconds,dock.left/Math.max(.05,path.travel*.79-boardingTime)):1/dock.seconds;
                dock.left=Math.max(0,dock.left-rate*dt);
                if(!dock.left){r.docking=null;r.parked=true;r.clock=0;}
            }
        }else{
            if(r.docking){r.docking.left+=dt/r.docking.seconds;if(r.docking.left>=1)r.docking=null;}
            else{r.parked=false;r.clock=(r.clock+dt)%r.duration;}
        }
        const state=r.docking?parkMotion(r.docking.source,1-r.docking.left):rideMotion(r.name,r.clock,r.duration);
        for(const mode of motionTypes[r.name])states[mode]=state;
    }
    function tick(dt,throttle,steer,walker){
        if(!root.enabled)return;
        const ambient=dt*(lowMotion.matches?.25:1);
        time+=ambient;
        paint.setParameter("chase",lowMotion.matches?0:(time*.85)%1);
        let ended=false;
        if(active){
            if(stage==="walking"){
                boardingTime=Math.min(path.duration,boardingTime+dt);
                if(boardingTime>=path.duration){
                    stage="running";elapsed=0;
                    sound.begin(active.name);
                }
            }else if(stage==="running"){
                elapsed+=dt;
                const end=active.train?load+active.train.move.seconds+.65:active.duration;
                if(end>0&&elapsed>=end){
                    sound.end();stage="leaving";
                    active.parked=true;active.clock=0;
                    if(active.train)active.train.time=load+active.train.move.seconds;
                }
            }else if(stage==="leaving"){
                boardingTime=Math.max(0,boardingTime-dt);
                ended=boardingTime<=0;
            }
        }
        for(const r of rides){
            const near=walker&&Math.hypot(walker.x-r.x,walker.z-r.z)<(r.train?19:12);
            motionStep(r,r===active?dt:ambient,near);
        }
        frames.update(states);
        frameTexture.lock().set(frames.data);frameTexture.unlock();
        for(const r of rides)attachSeats(r,frames);
        if(active?.name===TANK&&stage==="running"){
            drive(driver,dt,throttle,steer);
            sound.tick(dt,elapsed,driver.speed,driver.finished);
        }else if(active?.train){
            const seat=active.train.cars[0].getPosition();
            const speed=elapsed>load?previousSeat.distance(seat)/Math.max(.001,dt):0;
            sound.tick(dt,elapsed,speed);
            previousSeat.copy(seat);
        }else if(active)sound.tick(dt,active.clock,0);
        tanks[0].setPosition(driver.x,0,driver.z);
        tanks[0].setEulerAngles(0,-driver.yaw*180/Math.PI,0);
        for(let i=1;i<3;i++){
            const a=active?.name===TANK?Math.PI+driver.progress+i*.77:time*.31+i*Math.PI;
            tanks[i].setPosition(...point(a,i===1?.904:1.096));
            tanks[i].setEulerAngles(0,Math.atan2(14*sin(a),-10*cos(a))*180/Math.PI,0);
        }
        return ended;
    }
    function view(yaw,pitch){
        if(!active)return;
        if(stage==="walking"||stage==="leaving")path.draw(boardingTime,yaw,pitch,stage==="leaving");
        else riderView(camera,active,yaw,pitch);
    }
    tick(0,0,0);
    let materials;
    function openPaths(){
        materials=bindFinishes(world,paint);
        root.enabled=true;tick(0,0,0);
        // Open only the west pedestrian exits beside the prize stand, before
        // the static park decorations are merged into their draw batches.
        const fence=world.findByName("Stadium Walk end fences");
        for(const post of fence?.children??[])if(post.getPosition().x<0)post.enabled=false;
    }
    return {root,loaded,trains,rides,tick,board,view,openPaths,get stage(){return stage;},get materials(){return materials;},get active(){return active;},get driver(){return driver;},
        get boarding(){return stage==="walking"||active?.train&&stage==="running"&&elapsed<load;},
        get boardingText(){return stage==="leaving"?"Returning to the midway":stage==="walking"?(boardingTime>=path.travel?"Taking your seat":"Walking to the ride"):"Front seat   ·   Passengers boarding";},
        snacks,horn:sound.horn,
        leave(){sound.end();active=null;driver=newDriver();path=null;stage="outside";},
        destroy(){snacks.destroy();sound.destroy();root.destroy();decor.destroy();paint.destroy();frameTexture.destroy();enamel.destroy();leaves.destroy();}};

}
