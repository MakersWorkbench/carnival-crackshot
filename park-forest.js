import {
    Entity, Mesh, MeshInstance, ShaderMaterial, Texture, VertexBuffer, VertexFormat, Vec3,
    BUFFER_DYNAMIC, BLEND_NORMAL, CULLFACE_NONE, SEMANTIC_POSITION, SEMANTIC_COLOR, SEMANTIC_TEXCOORD0,
    SEMANTIC_ATTR11, SEMANTIC_ATTR12
} from "playcanvas";
import {depthIncludes,depthOutput} from "./park-depth.js";
import {broadleaf,seedForest,spruceGrove} from "./park-trees.mjs";

const {PI,cos,sin}=Math,turn=PI*2;

// Three hand-shaped sprays of needles and a patch of fissured bark. The
// branch forks follow the length of the card. Paint once at startup.
function foliageAtlas(device){
    const c=document.createElement("canvas"),ctx=c.getContext("2d"),rng=seedForest(53);
    c.width=c.height=1024;
    function brush(x,y,u,v,width,color){
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
        ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
    }
    for(let i=0;i<3;i++){
        ctx.save();ctx.translate(512*(i%2),512*Math.floor(i/2));
        ctx.beginPath();ctx.rect(6,6,500,500);ctx.clip();
        brush(4,256,486,256,9,"#574337");
        for(let j=0;j<52;j++){
            const t=j/52,s=j%2?1:-1,x=7+450*t;
            const y=256+12*sin(10*t);
            const dx=(88+72*rng())*(1-t)**.52;
            const dy=s*(136+85*rng())*(1-t*t)**.86*(.77+.22*sin(t*PI));
            brush(x,y,x+dx,y+dy,4,"#3d4b37");
            for(let k=0;k<23;k++){
                const v=k/23,side=k%2?1:-1;
                const u=x+dx*v,w=y+dy*v;
                const endX=u+(dx*.25+side*dy*.24)*(1-v*.57);
                const endY=w+(dy*.27-side*dx*.24)*(1-v*.57);
                const h=123+i*13+rng()*21,lit=18+v*15+rng()*13;
                brush(u,w,endX,endY,5,"hsl("+h+" 36% "+(lit*.59)+"%)");
                for(let l=0;l<12;l++){
                    const q=l/12,dX=endX-u,dY=endY-w,sign=l%2?1:-1;
                    const m=u+q*dX,n=w+q*dY;
                    brush(m,n,m+dX*.28+dY*.22*sign,n+dY*.28-dX*.22*sign,
                        1.13+rng()*1.97,"hsl("+h+" 38% "+(lit*(.63+rng()*.52))+"%)");
                }
            }
        }
        ctx.restore();
    }
    ctx.save();ctx.translate(512,512);ctx.beginPath();ctx.rect(0,0,512,512);ctx.clip();
    ctx.fillStyle="#543a2d";ctx.fillRect(0,0,512,512);
    for(let i=0;i<5000;i++){
        const x=rng()*512,y=rng()*597-85,w=1+9*rng();
        brush(x,y,x+sin(i)*3,y+12+75*rng(),w,"hsl(22 29% "+(15+24*rng())+"%)");
        brush(x,y,x+sin(i)*3,y+32,1,"#251e1a");
    }
    ctx.restore();
    const tex=new Texture(device,{name:"Spruce boughs and bark",srgb:true,mipmaps:true,anisotropy:4});
    tex.setSource(c);
    return tex;
}

// Real radial branches read from the side AND from above on the coaster.
// Each bough has a raised central stem, drooping sides and an upturned tip.
function spruceMesh(device){
    const rng=seedForest(340),pos=[],color=[],uv=[],idx=[];
    function vertex(x,y,z,tile,u,v,light){
        pos.push(x,y,z);uv.push((tile%2+.012+.976*u)*.5,(Math.floor(tile/2)+.012+.976*v)*.5);
        color.push(light,tile===3?1:0,u,1);
    }
    for(let i=0;i<10;i++){
        const a=i/10*turn,b=(i+1)/10*turn,n=pos.length/3;
        for(const [h,r] of [[-.04,.042],[.054,.024],[.43,.017],[.992,.003]]){
            vertex(r*cos(a),h,r*sin(a),3,i/10,h,.68+.23*cos(a));
            vertex(r*cos(b),h,r*sin(b),3,(i+1)/10,h,.68+.23*cos(b));
        }
        for(let j=n;j<n+6;j+=2)idx.push(j,j+1,j+2,j+1,j+2,j+3);
    }
    for(let level=0;level<13;level++){
        const t=level/13,n=level<8?7:5,angle=level*2.39;
        for(let i=0;i<n;i++){
            const a=angle+(i+.39*rng())*turn/n,base=pos.length/3;
            const height=.241+t*.754+.043*rng(),l=(.17+rng()*.094)*(1-t)**.69;
            const roll=(rng()-.5)*.51,tile=Math.floor(rng()*3);
            const light=(.69+.38*rng())*(.73+.34*t);
            for(const u of [0,.59,1]){
                const r=u*l,drop=(.29+(.47-t)*.65)*l*u+.015*sin(PI*u);
                for(const v of [-1,0,1]){
                    const side=l*.51*v;
                    const y=height-drop-Math.abs(side)*(.33+.09*u)+roll*side+u*u*(.036+.022*t);
                    vertex(cos(a)*r-sin(a)*side,y,sin(a)*r+cos(a)*side,tile,u,(v+1)*.5,
                        light*(.47+.53*u)*(!v?1:.75));
                }
            }
            for(const k of [0,1,3,4]){
                const j=base+k;
                idx.push(j,j+1,j+3,j+1,j+3,j+4);
            }
        }
    }
    const mesh=new Mesh(device);
    mesh.setPositions(pos);mesh.setColors(color);mesh.setUvs(0,uv);mesh.setIndices(idx);mesh.update();
    return mesh;
}

const vertexGLSL=`
attribute vec3 aPosition;
attribute vec4 aColor,placement,variation;
attribute vec2 aUV;
uniform mat4 matrix_viewProjection;
uniform vec3 view_position;
varying vec2 uv;
varying vec3 tint;
varying float haze;
void main(){
    float c=variation.x,s=variation.y,h=placement.w;
    vec2 radial=mat2(c,s,-s,c)*aPosition.xz;
    float needle=1.-aColor.y;
    float irregular=sin(dot(radial,vec2(13.4,6.6))+variation.w*4.);
    radial*=1.+needle*.065*irregular;
    vec3 p=placement.xyz+vec3(radial.x*variation.z,aPosition.y,radial.y*variation.z)*h;
    p.y+=.19*needle*h*length(radial)*irregular;
    vec2 normal=radial*inversesqrt(max(.0000001,dot(radial,radial)));
    float rim=max(0.,dot(normal,vec2(-.86,.51)));
    float bulbs=max(0.,dot(normal,normalize(vec2(0.,26.)-placement.xz)));
    float foot=smoothstep(-.02,.37,aPosition.y);
    float base=1.-smoothstep(.2,.82,aPosition.y);
    haze=smoothstep(42.,212.,distance(p,view_position));
    vec3 sky=vec3(.39,.66,.97)+vec3(.96,.69,.49)*rim;
    vec3 warm=vec3(2.6,.89,.23)*bulbs*base*variation.w;
    tint=aColor.x*(sky+warm)*(.43+.57*foot);
    if(aColor.y>.5)tint*=1.24;
    uv=aUV;
    gl_Position=matrix_viewProjection*vec4(p,1.);
}`;
const fragmentGLSL=`
${depthIncludes}
uniform sampler2D boughs;
varying vec2 uv;
varying vec3 tint;
varying float haze;
void main(){
    vec4 leaf=texture2D(boughs,uv);
    if(leaf.a<.32-.09*haze)discard;
    ${depthOutput}
    vec3 rgb=leaf.rgb*tint+vec3(.007,.009,.017);
    gl_FragColor=vec4(mix(rgb,vec3(.138,.072,.149),haze*.68),1.);
}`;

export function mountForest(app,world){
    const device=app.graphicsDevice,atlas=foliageAtlas(device);
    const mat=new ShaderMaterial({uniqueName:"EveningSpruce",vertexGLSL,fragmentGLSL,
        attributes:{aPosition:SEMANTIC_POSITION,aColor:SEMANTIC_COLOR,aUV:SEMANTIC_TEXCOORD0,
            placement:SEMANTIC_ATTR11,variation:SEMANTIC_ATTR12}});
    mat.sceneTexturesWrite=true;mat.cull=CULLFACE_NONE;mat.setParameter("boughs",atlas);
    const trees=spruceGrove(),clearGround=groundShade(device,world,trees);
    const list=trees.map(({x,z,h,width,angle,hue})=>({
        center:new Vec3(x,h*.5,z),radius:h*.66,
        data:[x,-.12,z,h,cos(angle),sin(angle),width,(.47+hue*.78)*Math.min(1,Math.max(.15,(126-Math.hypot(x,z-26))/37))]
    }));
    const e=new Entity("Spruce wood"),mi=new MeshInstance(spruceMesh(device),mat);
    const vb=new VertexBuffer(device,VertexFormat.getDefaultInstancingFormat(device),list.length,{usage:BUFFER_DYNAMIC});
    const buffer=new Float32Array(list.length*16);
    mi.setInstancing(vb);mi.cull=false;
    e.addComponent("render",{meshInstances:[mi],castShadows:false,receiveShadows:false});world.addChild(e);
    const camera=world.findByName("Player camera");
    const handle=app.on("prerender",()=>{
        let count=0;
        for(const t of list)if(camera.camera.frustum.containsSphere(t))buffer.set(t.data,count++*16);
        mi.visible=count>0;mi.instancingCount=count;
        if(count)vb.setData(buffer);
    });
    return ()=>{handle.off();clearGround();e.destroy();vb.destroy();mat.destroy();atlas.destroy();};
}

// The sun shadow pass only covers the first 32 metres. Soft permanent
// contact shadows keep the trunks grounded all the way to the skyline.
function groundShade(device,parent,trees){
    const pos=[],uv=[],idx=[];
    const quad=(x,z,r)=>{
        const k=pos.length/3;
        for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
            pos.push(x+a*r,-.057,z+b*r);uv.push(a,b);
        }
        idx.push(k,k+1,k+2,k,k+2,k+3);
    };
    for(const t of trees)quad(t.x,t.z,t.radius*1.25);
    for(const [x,z] of broadleaf)quad(x,z,2.38);
    const mesh=new Mesh(device);mesh.setPositions(pos);mesh.setUvs(0,uv);mesh.setIndices(idx);mesh.update();
    const mat=new ShaderMaterial({uniqueName:"GroveShade",attributes:{aPosition:SEMANTIC_POSITION,aUV:SEMANTIC_TEXCOORD0},
        vertexGLSL:`attribute vec3 aPosition;attribute vec2 aUV;uniform mat4 matrix_viewProjection;varying vec2 vUV;
        void main(){vUV=aUV;gl_Position=matrix_viewProjection*vec4(aPosition,1.);}`,
        fragmentGLSL:`varying vec2 vUV;void main(){
            float d=dot(vUV,vUV);
            gl_FragColor=vec4(.014,.011,.029,.42*(1.-smoothstep(0.,1.,d))+.31*(1.-smoothstep(0.,.042,d)));
        }`});
    mat.cull=CULLFACE_NONE;mat.blendType=BLEND_NORMAL;mat.depthWrite=false;
    const e=new Entity("Grove contact shadows");
    e.addComponent("render",{meshInstances:[new MeshInstance(mesh,mat)],castShadows:false,receiveShadows:false});
    parent.addChild(e);
    return ()=>{e.destroy();mat.destroy();};
}
