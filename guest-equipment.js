import {
    Entity, Mesh, MeshInstance, StandardMaterial, VertexFormat, VertexBuffer,
    Quat, Mat4, Vec3, BUFFER_DYNAMIC, CULLFACE_NONE, BLEND_NORMAL, ShaderMaterial,
    SEMANTIC_POSITION, SEMANTIC_TEXCOORD0, SEMANTIC_ATTR11, SEMANTIC_ATTR12
} from "playcanvas";

const ivory=[1,.939,.786],brass=[.986,.678,.147],steel=[.48,.57,.64],dark=[.088,.062,.047],
    red=[.925,.087,.048],navy=[.024,.185,.341],timber=[.588,.237,.081],cream=[1,.797,.464],
    sea=[.129,.771,.907],pink=[1,.073,.27];
const {sin,cos,PI}=Math,tau=PI*2;
const add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,n)=>a.map(x=>x*n);
const unit=a=>mul(a,1/Math.hypot(...a));
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];

// Small, real-size props which don't have separate geometry in the stall
// models. Build one indexed mesh per type, with smooth normals and trim.
function turnedProp(device,draw){
    const points=[],normals=[],tints=[],indices=[];
    function vertex(p,n,c){points.push(...p);normals.push(...n);tints.push(...c,1);}
    function face(p,q,r,s,c){
        const n=unit(cross(add(q,mul(p,-1)),add(r,mul(p,-1)))),i=points.length/3;
        for(const v of [p,q,r,s])vertex(v,n,c);
        indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function turn(center,axis,profile,c,n=16){
        const z=unit(axis),x=unit(cross(z,Math.abs(z[1])<.93?[0,1,0]:[1,0,0])),y=cross(z,x);
        const base=points.length/3;
        profile.forEach(([d,r],j)=>{
            const a=profile[Math.max(0,j-1)],b=profile[Math.min(j+1,profile.length-1)];
            for(let k=0;k<n;k++){
                const w=k*tau/n,radial=add(mul(x,cos(w)),mul(y,sin(w)));
                const p=add(center,add(mul(z,d),mul(radial,r)));
                vertex(p,unit(add(mul(radial,b[0]-a[0]),mul(z,a[1]-b[1]))),c);
                if(j){
                    const i=base+j*n+k,l=base+j*n+(k+1)%n;
                    indices.push(i-n,l-n,l,l,i,i-n);
                }
            }
        });
    }
    function bar(a,b,r,c,n=9){
        const axis=add(b,mul(a,-1)),h=Math.hypot(...axis);
        if(h<1e-6)return;
        turn(a,axis,[[0,0],[0,r],[h,r],[h,0]],c,n);
    }
    function sphere(center,r,c,n=13){
        turn(center,[0,1,0],Array.from({length:10},(_,i)=>[-r*cos(i*PI/9),r*sin(i*PI/9)]),c,n);
    }
    function ring(r,tube,y,c,n=30){
        for(let i=0;i<n;i++){
            const p=j=>[cos(j*tau/n)*r,y,sin(j*tau/n)*r];
            bar(p(i),p(i+1),tube,c,8);
        }
    }
    draw({face,turn,bar,sphere,ring});
    const mesh=new Mesh(device);
    mesh.setPositions(points);mesh.setNormals(normals);mesh.setColors(tints);mesh.setIndices(indices);mesh.update();
    return mesh;
}
const post=[0,1,0],forward=[0,0,1],origin=[0,0,0];
const custom={
    dart({turn,face}){
        turn(origin,forward,[[-.128,.004],[-.046,.004],[-.032,.008],[.033,.008],[.043,.005],[.096,0]],steel);
        turn(origin,forward,[[-.042,.006],[-.039,.009],[.034,.009],[.039,.005]],brass);
        for(let j=0;j<4;j++){
            const p=(r,d)=>[r*cos(j*PI/2),r*sin(j*PI/2),d];
            face(p(.003,-.132),p(.029,-.124),p(.028,-.096),p(.003,-.072),j%2?red:ivory);
        }
        for(const v of [-.025,0,.025])turn(origin,forward,[[v-.003,.0094],[v+.003,.0094]],dark);
    },
    hoop({ring}){ring(.089,.015,0,red,38);ring(.09,.005,.012,ivory,38);},
    ring({ring}){ring(.094,.014,0,red);ring(.095,.005,.011,cream);},
    pong({sphere}){sphere(origin,.03,ivory);},
    ball({sphere}){sphere(origin,.071,red);},
    cannonball({sphere}){sphere(origin,.096,[.05,.065,.09]);},
    bag({face,bar}){
        const p=(i,y)=>[Math.cos(PI/4+i*PI*.5)*.164,y,Math.sin(PI/4+i*PI*.5)*.164];
        for(let i=0;i<4;i++){
            face(p(i,-.033),p(i+1,-.033),p(i+1,.033),p(i,.033),[.47,.23,.093]);
            bar(p(i,0),p(i+1,0),.006,cream);
        }
        face(p(0,.033),p(1,.033),p(2,.033),p(3,.033),[.27,.33,.173]);
        face(p(0,-.033),p(1,-.033),p(2,-.033),p(3,-.033),[.27,.33,.173]);
        for(let j=0;j<5;j++){
            const a=j*tau/5;
            face([0,.034,0],[.027*cos(a-.46),.034,.027*sin(a-.46)],[.083*cos(a),.034,.083*sin(a)],[.027*cos(a+.46),.034,.027*sin(a+.46)],ivory);
        }
    },
    bow({bar,turn}){
        turn(origin,post,[[-.137,.017],[-.11,.025],[.106,.025],[.137,.017]],dark);
        for(const s of [-1,1]){
            const p=j=>[0,s*(.114+.622*j/15),.012-.226*(j/15)**2+.046*sin(j*.494)];
            for(let j=0;j<15;j++)bar(p(j),p(j+1),.024-.00083*j,j===0||j===2||j===14?brass:timber);
        }
    },
    arrow({turn,face}){
        turn(origin,forward,[[0,.005],[.748,.005]],cream);
        turn(origin,forward,[[.732,.004],[.753,.016],[.791,0]],steel);
        for(let j=0;j<3;j++){
            const p=(r,z)=>[cos(tau*j/3)*r,sin(tau*j/3)*r,z];
            face(p(.005,.028),p(.024,.018),p(.024,.121),p(.005,.149),j?red:ivory);
        }
    },
    grip({bar}){bar(origin,forward,.019,steel,9);},
    string({bar}){bar(origin,forward,.0026,ivory,5);},
    rod({turn}){
        turn(origin,forward,[[-.19,.017],[-.184,.028],[.13,.027],[.147,.018]],timber);
        turn(origin,forward,[[.122,.016],[1.84,.007]],navy);
        for(const z of [-.14,.11,.44,.85,1.31,1.78])turn(origin,forward,[[z,.022],[z+.027,.022]],brass);
        turn([0,-.067,.073],[1,0,0],[[-.031,0],[-.029,.056],[.029,.056],[.031,0]],steel);
    },
    hook({bar,sphere}){
        bar(origin,[0,-.117,0],.006,steel);
        bar([0,-.117,0],[.058,-.118,0],.006,steel);
        bar([.058,-.118,0],[.058,-.061,0],.006,steel);
        sphere(origin,.026,brass);
    },
    jet({bar}){bar(origin,forward,.018,sea,7);},
    coin({turn}){
        turn(origin,forward,[[-.003,0],[-.002,.021],[.002,.021],[.003,0]],brass,24);
        turn(origin,forward,[[.003,.015],[.0035,.013],[.0035,0]],cream);
    },
    ticket({face}){
        face([-.037,-.07,0],[.037,-.07,0],[.037,.07,0],[-.037,.07,0],cream);
        for(let j=0;j<5;j++){
            const y=-.046+j*.021;
            face([-.025,y,.001],[.025,y,.001],[.025,y+.011,.001],[-.025,y+.011,.001],j===2?navy:red);
        }
    },
    puck({turn}){turn(origin,forward,[[-.011,0],[-.01,.052],[.01,.052],[.011,0]],red,22);},
    glint({sphere}){sphere(origin,.022,[1,.87,.39],7);},
    mist({sphere}){sphere(origin,.015,[.34,.83,1],7);},
    fleck({face}){face([-.018,-.012,0],[.04,-.011,0],[.035,.028,0],[-.024,.023,0],pink);}
};

const matrix=new Mat4(),pos=new Vec3(),rot=new Quat(),size=new Vec3(),world=new Mat4();
export function equipment(app,park,parent){
    const device=app.graphicsDevice,sets=new Map(),owned=[];
    const capacity=96;
    function install(name,pieces){
        if(!pieces?.length)throw Error("No equipment for "+name);
        const e=new Entity("Visitors · "+name);parent.addChild(e);
        const meshes=pieces.map(({mesh,material,local})=>{
            const mi=new MeshInstance(mesh,material);
            const vb=new VertexBuffer(device,VertexFormat.getDefaultInstancingFormat(device),capacity,{usage:BUFFER_DYNAMIC});
            mi.setInstancing(vb);mi.cull=false;mi.visible=false;
            return {mi,vb,local,data:new Float32Array(16*capacity)};
        });
        e.addComponent("render",{meshInstances:meshes.map(s=>s.mi),castShadows:false});
        sets.set(name,{meshes,n:0});
    }
    function prepare(){
        if(sets.size)return;
        // Reuse the game's meshes and PBR maps. Only the visitor's new
        // instances move. Neither gameplay entities nor their materials change.
        function borrow(name,e,filter=()=>true){
            const pieces=[];
            if(!e)throw Error("Missing guest asset: "+name);
            const inverse=new Mat4().copy(e.getWorldTransform()).invert();
            for(const r of e.findComponents("render"))for(const mi of r.meshInstances){
                if(!filter(mi,r))continue;
                const local=new Mat4().mul2(inverse,mi.node.getWorldTransform());
                if(name==="mallet")local.mul2(new Mat4().setFromEulerAngles(0,180,0),local);
                pieces.push({mesh:mi.mesh,material:mi.material,local});
            }
            install(name,pieces);
        }
        borrow("rifle",park.findByName("Held prop surfaces"),mi=>!/glove|twill/i.test(mi.material.name));
        borrow("mallet",park.findByName("Beat-A-Beaver").findByName("Player mallet"));
        borrow("basketball",park.findByName("Basketball 1"));
        borrow("football",park.findByName("Spiral pass 1"));
        borrow("baseball",park.findByName("Dunk Unk").findByName("Ball"));
        borrow("axe",park.findByName("Camp axe").findByName("Camp axe model"));
        borrow("skee",park.findByName("Skee ball burl 1"));
        borrow("soccer",park.findByName("Soccer Punch").findByName("Match ball"));
        borrow("frog",park.findByName("Frog proto"));
        borrow("duck",park.findByName("Duck template"));
        const paint=new StandardMaterial();
        paint.name="Midway game pieces";paint.diffuseVertexColor=true;paint.cull=CULLFACE_NONE;
        paint.specular.set(.33,.31,.25);paint.gloss=.47;paint.update();owned.push(paint);
        const lit=paint.clone();lit.emissiveVertexColor=true;lit.emissive.set(1.34,1.29,1.12);lit.update();owned.push(lit);
        for(const [name,draw] of Object.entries(custom)){
            const material=["jet","mist","glint"].includes(name)?lit:paint;
            install(name,[{mesh:turnedProp(device,draw),material}]);
        }
    }
    const handle=app.on("crackshot:warmFur",on=>{if(on)prepare();});
    function begin(){for(const set of sets.values())set.n=0;}
    function show(kind,actor,p,angles=[0,0,0],dimensions=1){
        const set=sets.get(kind);
        if(!set||set.n>=capacity)return;
        if(kind==="baseball")dimensions*=.044;
        if(typeof dimensions==="number")size.set(dimensions,dimensions,dimensions);else size.set(...dimensions);
        rot.setFromEulerAngles(angles[0]||0,angles[1]||0,angles[2]||0);
        matrix.setTRS(pos.set(...p),rot,size);
        world.mul2(actor,matrix);
        for(const item of set.meshes){
            if(item.local)matrix.mul2(world,item.local);
            item.data.set(item.local?matrix.data:world.data,set.n*16);
        }
        set.n++;
    }
    function end(){
        for(const {n,meshes} of sets.values())for(const {mi,vb,data} of meshes){
            mi.visible=n>0;
            if(n){mi.instancingCount=n;vb.setData(data);}
        }
    }
    return {begin,show,end,sets,destroy(){
        handle.off();
        for(const set of sets.values())for(const item of set.meshes)item.vb.destroy();
        for(const mat of owned)mat.destroy();
    }};
}


// Instanced soft contacts, not sixty extra shadow casters. Lift the diffuse
// contact as the heel comes up, keeping the support foot visually grounded.
export function footShadows(app,parent){
    const device=app.graphicsDevice,mesh=new Mesh(device);
    mesh.setPositions([-1,0,-1,1,0,-1,1,0,1,-1,0,1]);mesh.setIndices([0,2,1,0,3,2]);mesh.update();
    const material=new ShaderMaterial({uniqueName:"GuestFootContact",attributes:{
        vertex_position:SEMANTIC_POSITION,centerAlpha:SEMANTIC_ATTR11,axes:SEMANTIC_ATTR12},
        vertexGLSL:`
            attribute vec3 vertex_position;
            attribute vec4 centerAlpha,axes;
            uniform mat4 matrix_viewProjection;
            varying vec3 vShadow;
            void main(){
                vShadow=vec3(vertex_position.xz,centerAlpha.w);
                vec2 d=vertex_position.xz*axes.xy;
                vec3 p=centerAlpha.xyz+vec3(dot(d,axes.zw),0.,dot(d,vec2(-axes.w,axes.z)));
                gl_Position=matrix_viewProjection*vec4(p,1.);
            }`,
        fragmentGLSL:`
            varying vec3 vShadow;
            void main(){
                float coverage=max(0.,1.-dot(vShadow.xy,vShadow.xy));
                gl_FragColor=vec4(.023,.011,.021,vShadow.z*coverage*coverage);
            }`});
    material.blendType=BLEND_NORMAL;material.depthWrite=false;
    const count=3*64,mi=new MeshInstance(mesh,material);
    const data=new Float32Array(count*16);
    // The preloader renders before the guest rigs finish loading. Don't let
    // that pass cache a vertex array with an unbound instance buffer.
    const vb=new VertexBuffer(device,VertexFormat.getDefaultInstancingFormat(device),count,{usage:BUFFER_DYNAMIC,data});
    mi.setInstancing(vb);mi.cull=false;mi.visible=false;
    const e=new Entity("Foot contacts");parent.addChild(e);
    e.addComponent("render",{meshInstances:[mi],castShadows:false,receiveShadows:false});
    let n=0;
    function spot(x,y,z,alpha,u,v,c,s){
        const i=n++*16;
        data[i]=x;data[i+1]=y;data[i+2]=z;data[i+3]=alpha;
        data[i+4]=u;data[i+5]=v;data[i+6]=c;data[i+7]=s;
    }
    function add(x,y,z,yaw,legs,size){
        const s=Math.sin(yaw),c=Math.cos(yaw);
        spot(x,y+.046,z,.29,.492,.574,c,s);
        for(const {foot:f} of legs){
            const u=f.x*size,v=(f.z+.055)*size;
            spot(x+c*u+s*v,y+.047,z-s*u+c*v,Math.max(0,.65-2.67*f.y),.148,.294,c,s);
        }
    }
    return {add,flush(){mi.visible=n>0;mi.instancingCount=n;if(n)vb.setData(data);n=0;},destroy(){vb.destroy();material.destroy();}};
}
