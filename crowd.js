import {Entity,Quat,Mat4,Texture,PIXELFORMAT_RGBA32F,MeshInstance,ShaderMaterial,VertexBuffer,VertexFormat,BUFFER_DYNAMIC,CULLFACE_NONE,
    SEMANTIC_POSITION,SEMANTIC_NORMAL,SEMANTIC_COLOR,SEMANTIC_TEXCOORD0,SEMANTIC_TEXCOORD1,SEMANTIC_ATTR11,SEMANTIC_ATTR12,SEMANTIC_ATTR14,SEMANTIC_ATTR15,Vec3} from "playcanvas";
import {equipment,footShadows} from "./guest-equipment.js";
import {playGame} from "./guest-games.mjs";
import {playArcadePose} from "./guest-arcade.mjs";
import {carSpacing} from "./coaster-motion.mjs";
import {footpaths,destinations,makeVisitors,nextQueueSlot,advanceLine} from "./visitors.mjs";
import {concessions} from "./park-stops.mjs";
import {guestRig,poseStride,strideLength,modelScale} from "./guest-pose.mjs";
import {depthIncludes,depthOutput} from "./park-depth.js";
import {loadGuests} from "./guest-model.js";

// A row of the shared float texture holds all 3x4 joint transforms of one
// visible actor. No per-bone entities or per-character draw calls.
const vertexGLSL=`
attribute vec3 aPosition,aNormal;
attribute vec4 aColor,aJoints,aWeights,locationYaw,orientation,fabric,complexion;
uniform mat4 matrix_viewProjection;
uniform highp sampler2D skinPalette;
varying vec4 mapping,swatch;
varying vec3 localPos,n,tone;
void joint(inout mat3x4 m,float index,float w){
    int i=3*int(index+.5),row=int(locationYaw.w);
    m[0]+=w*texelFetch(skinPalette,ivec2(i,row),0);
    m[1]+=w*texelFetch(skinPalette,ivec2(i+1,row),0);
    m[2]+=w*texelFetch(skinPalette,ivec2(i+2,row),0);
}
vec3 world(vec3 v){return v+2.*cross(orientation.xyz,cross(orientation.xyz,v)+orientation.w*v);}
void main(){
    mat3x4 m=mat3x4(0.);
    joint(m,aJoints.x,aWeights.x);
    if(aWeights.y>.00001)joint(m,aJoints.y,aWeights.y);
    if(aWeights.z>.00001)joint(m,aJoints.z,aWeights.z);
    if(aWeights.w>.00001)joint(m,aJoints.w,aWeights.w);
    vec3 p=vec4(aPosition,1.)*m;
    float kind=aColor.w,id=complexion.z;
    if((kind==5.||kind==6.)&&mod(id,4.)!=1.||kind>=7.&&(mod(id,5.)>=2.||id>=60.))p=vec3(0.);
    p.x*=complexion.w;
    p=world(p*fabric.w);
    n=world(vec4(aNormal,0.)*m);
    mapping=aColor;localPos=aPosition;swatch=vec4(fabric.rgb,id);tone=complexion.xyz;
    gl_Position=matrix_viewProjection*vec4(locationYaw.xyz+p,1.);
}`;
const fragmentGLSL=`
${depthIncludes}

varying vec4 mapping,swatch;
varying vec3 localPos,n,tone;
uniform sampler2D clothes;
void main(){
    float tile=floor(mapping.z+.5),kind=floor(mapping.w+.5),id=floor(swatch.w+.5);
    vec2 uv=(vec2(mod(tile,4.),floor(tile/4.))+clamp(mapping.xy,.002,.998))/vec2(4.,6.);
    vec4 tex=texture2D(clothes,uv);
    if((kind==4.||kind==0.)&&tile>=0.&&tex.a<.26)discard;
    ${depthOutput}

    vec3 base=tile<0.?vec3(.06,.027,.02):tex.rgb*tex.rgb;
    vec3 normal=normalize(n),cream=vec3(.96,.75,.47);
    float style=mod(floor(id/3.)+mod(id,3.),5.);
    if(kind==1.||kind==2.){
        vec2 st=localPos.xy;
        float v=st.y;
        bool pants=kind==2.||v<.925;
        float weave=.957+.038*sin(st.x*240.)*sin(st.y*192.);
        if(pants)base=mix(vec3(.022,.069,.154),vec3(.34,.137,.04),step(.55,swatch.g));
        else{
            base=swatch.rgb;
            if(style==0.)base=mix(base,cream,smoothstep(.73,.79,sin(v*88.)));
            if(style==1.){
                vec2 q=fract(st*12.)-.5;
                float r=length(q),a=atan(q.y,q.x);
                if(r<.26+.09*cos(a*5.))base=r<.104?vec3(.96,.35,.035):cream;
            }
            if(style==2.)base*=.63+.23*step(.4,sin(v*93.))+.23*step(.3,sin(st.x*97.));
            if(style==3.)base=mix(cream,base,smoothstep(.025,.069,abs(st.x)));
            if(v<1.005)base=abs(st.x)<.044&&localPos.z>.05?vec3(.85,.45,.086):vec3(.06,.021,.01);
        }
        if(id>=60.){
            // Candy-striped uniform, cream apron and brass badge.
            base=mix(swatch.rgb,cream,step(0.,cos(st.x*134.)));
            if(pants)base=vec3(.035,.062,.105);
            if(abs(st.x)<.114&&v>.855&&v<1.322&&localPos.z>.045)base=cream;
            if(length(st-vec2(.073,1.235))<.021)base=vec3(.95,.43,.01);
        }
        base*=weave;
        if(mod(id,3.)==2.)base*=.55+tex.r;
    }
    if(kind==3.)base*=tone.x*vec3(1.,.94,.91);
    if(kind==4.)base*=tone.y;
    if(kind==5.)base=cream;
    if(kind==6.)base=swatch.rgb;
    if(kind==7.)base=vec3(.022,.034,.06)+max(0.,normal.y)*.14;
    if(kind==8.)base=vec3(1.,.49,.045);

    vec3 light=vec3(.51,.46,.54)+vec3(1.,.79,.55)*max(0.,dot(normal,vec3(-.48,.76,.44)))+
        vec3(.34,.36,.53)*max(0.,dot(normal,vec3(.76,.38,-.52)));
    gl_FragColor=vec4(light*base,1.);
}`;
const prints=[[.92,.109,.04],[.053,.56,.47],[1,.49,.038],[.08,.32,.94],[.85,.128,.28],
    [.38,.16,.58],[.45,.64,.078],[.018,.31,.38],[.96,.68,.39],[.49,.051,.114],[.14,.54,.88]];
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
const seat=new Vec3(),rightTurn=new Quat().setFromEulerAngles(0,90,0),carRot=new Quat(),q=new Quat();
const lerp=(a,b,t)=>a+(b-a)*t;
const order=[1,4,2,3];
const stepHeight=d=>2.78*Math.min(1,Math.max(0,(9.77-d)/5.96))+.025;

// Advance from actual tread centres into the rear cars. Each passenger
// walks the landing in their own direction, then turns and sits. The
// right-hand side of the stairs stays clear for the player's walk-up.
function passengers(train,queue,emit){
    const t=train.time,side=train.side;
    advanceLine(queue,train.turn);
    const unload=ease((t-train.load-train.move.seconds-.5)/3.76);
    for(let i=0;i<8;i++){
        const guest=queue[i],stair=2.58+i*.965,walkYaw=side>0?Math.PI:0;
        let x=train.x-4.52,z=train.z+side*stair,y=stepHeight(stair),angle=walkYaw;
        let walk=0,sit=0,steps=0,rotation=null;
        if(i<4){
            const car=train.cars[order[i]];
            car.getWorldTransform().transformPoint(seat.set(.017,.996,side*.319),seat);
            carRot.mul2(car.getRotation(),rightTurn);
            const delay=i*.356,travel=Math.max(0,t-delay),targetX=train.x-order[i]*carSpacing;
            const walkUp=Math.max(.15,(stair-2.27)/2.4);
            const cross=Math.abs(targetX-x)/2.44;
            const duration=walkUp+cross+.98;
            if(travel>=duration&&!unload){
                emit(guest,seat.x,seat.y,seat.z,0,0,0,1,"train",carRot);
                continue;
            }
            const f=ease(travel/walkUp),u=ease((travel-walkUp)/cross),v=ease((travel-walkUp-cross)/.74);
            const dist=lerp(stair,2.27,f);
            steps=(stair-dist)+Math.abs(targetX-x)*u+v*1.94;
            z=train.z+side*dist;
            x=lerp(x,targetX,u);
            y=stepHeight(dist);
            const targetYaw=targetX>train.x-4.52?Math.PI/2:-Math.PI/2;
            const turn=lerp(walkYaw,side>0&&targetYaw<0?targetYaw+Math.PI*2:targetYaw,ease((travel-walkUp+.18)/.36));
            angle=lerp(turn,walkYaw,ease((travel-walkUp-cross+.14)/.32));
            sit=ease((travel-duration+.441)/.441);
            x=lerp(x,seat.x,v);z=lerp(z,seat.z,v);
            y=lerp(y,seat.y,ease((travel-walkUp-cross-.19)/.68));
            q.setFromEulerAngles(0,angle*57.29578,0);
            rotation=q.slerp(q,carRot,ease((v-.43)/.57));
            walk=ease(travel/.22)*(1-sit);
        }
        if(unload>0){
            const dest=2.58+nextQueueSlot(i)*.965,back=i<4,stand=ease(unload/.18);
            const advance=back?ease((unload-.31)/.69):unload;
            if(back){
                const stairsX=train.x-3.52;
                x=lerp(x,stairsX,ease(unload/.41));
                z=lerp(z,train.z+side*2.08,stand);
                sit=1-stand;rotation=null;
                angle=lerp(Math.PI/2,side>0?0:Math.PI,stand);
                x=lerp(x,train.x-4.52,ease((unload-.86)/.14));
            }
            z=lerp(z,train.z+side*dest,advance);
            y=lerp(y,stepHeight(Math.abs(z-train.z)),stand);
            steps=unload*7;walk=(1-sit)*(1-ease((unload-.9)*10));
        }
        emit(guest,x,y,z,angle,steps/guest.stride,walk,sit,"train",rotation);
    }
}

export function crowd(app,world,camera,rides,boxes,circles,booths,pavilion,pusher,height){
    const map=footpaths(boxes,circles);
    // Read the placed machines from the park without changing their game modules.
    const arcadeSites=world.findByName("Ticket Arcade machines").children.filter(node=>node.name.endsWith(" site")).map(node=>{
        const {x,z}=node.getPosition();
        return {id:node.name.replace(/ site$/,""),x,z,dir:node.forward.z>0?-1:1};
    });
    const sim=makeVisitors(map,destinations(booths,{sites:pavilion.sites,arcadeSites},pusher));
    const device=app.graphicsDevice,root=new Entity("Midway visitors");
    world.addChild(root);
    const mat=new ShaderMaterial({uniqueName:"FairgroundGuests",vertexGLSL,fragmentGLSL,
        attributes:{aPosition:SEMANTIC_POSITION,aNormal:SEMANTIC_NORMAL,aColor:SEMANTIC_COLOR,aJoints:SEMANTIC_TEXCOORD0,aWeights:SEMANTIC_TEXCOORD1,
            locationYaw:SEMANTIC_ATTR11,orientation:SEMANTIC_ATTR12,fabric:SEMANTIC_ATTR14,complexion:SEMANTIC_ATTR15}});
    mat.sceneTexturesWrite=true;
    mat.cull=CULLFACE_NONE;
    const rigs=[0,1,2].map(guestRig),capacity=160;
    const palette=Texture.createDataTexture2D(device,"Park guest joints",poseStride/4,capacity,PIXELFORMAT_RGBA32F);
    mat.setParameter("skinPalette",palette);
    const batches=[];
    let texture;
    const loaded=loadGuests(device).then(({meshes,atlas})=>{
        texture=atlas;mat.setParameter("clothes",atlas);
        for(const mesh of meshes){
            const mi=new MeshInstance(mesh,mat);
            const data=new Float32Array(16*capacity);
            const vb=new VertexBuffer(device,VertexFormat.getDefaultInstancingFormat(device),capacity,{usage:BUFFER_DYNAMIC,data});
            mi.setInstancing(vb);mi.cull=false;mi.visible=false;
            batches.push({vb,mi,data,n:0});
        }
        root.addComponent("render",{meshInstances:batches.map(b=>b.mi),castShadows:false,receiveShadows:false});
    });
    const skip=()=>{};
    let time=0,playing=false,poseBuffer,rows=0,fraction=1;
    const center=new Vec3(),sphere={center,radius:1.65};
    const tools=equipment(app,world,root),shadows=footShadows(app,root);
    const actor=new Mat4(),position=new Vec3(),uniform=new Vec3();
    const prop=(kind,p,angles,dimensions)=>tools.show(kind,actor,p,angles,dimensions);
    const staff=concessions.map(s=>({id:61+4*s.i,s,point:s.at(0,0,-.143)}));
    const riders=[];
    for(const ride of rides.rides){
        for(let i=1;i<ride.seats.length;i++){
            // Keep a mixture of single riders and adjacent pairs; never
            // fill the player's place or stand a model in the access lane.
            if(i%3===0||ride.seats.length>24&&i%2===0)continue;
            riders.push({id:(i*17+riders.length*11)%60,ride,seat:ride.seats[i],size:.94+.048*(i%3)});
        }
    }
    const actorRotation=new Quat(),riderPosition=new Vec3(),riderRotation=new Quat();
    function emit(p,x,y,z,yaw,phase,walk,sit=0,style=null,rotation=null,action=null,weight=0,slope=0){
        center.set(x,y+.9-.54*sit,z);
        const d=center.distance(camera.getPosition());
        if(d>176||d<(playing?6:.78)||!camera.camera.frustum.containsSphere(sphere))return;
        const {id}=p,b=batches[2*(id%3)+(d>17?1:0)],j=b.n++*16,a=b.data;
        const size=p.size||1;
        const rot=rotation||actorRotation.setFromEulerAngles(0,yaw*57.29578,0);
        if(!style&&p.action&&(p.site.game||p.site.arcade)){
            const s=p.site;
            const elapsed=Math.max(0,p.playTime+(fraction-1)/15),timeLeft=p.wait+(1-fraction)/15;
            const since=Math.min(elapsed,timeLeft);
            const seat=s.id==="derby"||s.id==="bingo";
            const approach=seat?1.31:s.id==="soccerpunch"||s.id==="broadside"?.886:0;
            if(approach){
                const back=ease(since/approach);
                const dest=s.id==="derby"?2.979:s.id==="bingo"?58.1:s.id==="soccerpunch"?60.06:58.886;
                z=lerp(z,dest,back);
                if(seat){sit=ease((since-.84)/.509);y=(s.id==="derby"?.744:.9)*sit;}
                walk=Math.sin(back*Math.PI)*.82;
                phase=back*Math.abs(dest-s.z)/p.stride;
            }
            weight=ease((since-approach-.21)/.39);
            if(weight>0){
                const scale=size*modelScale(id);
                const source={...s,x,z};
                actor.setTRS(position.set(x,y,z),rot,uniform.set(scale,scale,scale));
                const clock=Math.max(0,elapsed-approach-.42)*p.roundScale;
                const submit=weight>.64&&d<110?prop:skip;
                action=s.arcade?playArcadePose(source,clock,scale,submit):playGame(source,clock,scale,y,submit);
            }
        }
        // Lean with the restraints, grab the lap bar or reach up on a drop.
        if(sit>.05&&style&&style!=="bench"&&style!=="cabin"){
            const k=size*modelScale(id);
            let zBar=.431,hBar=.341,spread=.194;
            if(style==="horse"){zBar=.33;hBar=.346;spread=.067;}
            if(style==="train"){zBar=.562;hBar=.269;spread=.147;}
            if(style==="harness"){zBar=.204;hBar=.399;spread=.31;}
            const joy=style==="train"&&id%2===0?ease((.04+2*(rot.w*rot.x-rot.y*rot.z))/.54):0;
            const hold=s=>[s*lerp(spread/k,.372,joy),lerp(hBar/k,1.142,joy),lerp(zBar/k,.177,joy),.69-.58*joy,-87-61*joy];
            action={left:hold(1),right:hold(-1),lean:style==="train"?.225:.063,pitch:.065*joy};
            weight=sit;
        }
        const row=rows++;
        rigs[id%3].pose({phase,walk,sit,style,action,weight,slope,time:time+id*1.31},poseBuffer,row*poseStride);
        if(!style&&!p.s&&!sit&&d<26&&Math.abs(slope)<.04)shadows.add(x,y,z,yaw,rigs[id%3].leg,size);
        a[j]=x;a[j+1]=y;a[j+2]=z;a[j+3]=row;
        a[j+4]=rot.x;a[j+5]=rot.y;a[j+6]=rot.z;a[j+7]=rot.w;
        a.set(prints[p.s?[0,4,7][p.s.i]:id%prints.length],j+8);a[j+11]=size;
        a[j+12]=.66+(id*3%7)*.14;a[j+13]=1+(id%5)*1.3;a[j+14]=id;a[j+15]=.93+id*7%13*.012;
    }
    function tick(dt,busy){
        if(!batches.length)return;
        playing=busy;time+=dt;
        const f=fraction=sim.tick(dt);tools.begin();
        rows=0;poseBuffer=palette.lock();
        for(const b of batches)b.n=0;
        for(const p of sim.people){
            if(p.queued)continue;
            const x=lerp(p.px,p.x,f),z=lerp(p.pz,p.z,f);
            const yaw=p.yaw+(f-1)*p.turn,walk=lerp(p.prevWalk,p.walk,f);
            const phase=p.phase+(f-1)*p.distance/p.stride;
            if(p.rest&&p.site.bench){
                const b=p.site.bench;
                const since=Math.min(p.rest-p.wait+f/15,p.wait-f/15);
                const back=ease(since/1.26),sit=ease((since-.91)/.66);
                const [sx,,sz]=b.at(0,0,.065);
                emit(p,lerp(x,sx,back),sit*.592,lerp(z,sz,back),yaw,-back*1.55,
                    Math.sin(back*Math.PI)*.83,sit,"bench");
            }else{
                const floor=height(x,z);
                let slope=0;
                if(floor>.001&&walk>.001){
                    const u=Math.sin(yaw)*.24,v=Math.cos(yaw)*.24;
                    slope=(height(x+u,z+v)-height(x-u,z-v))/.48;
                }
                emit(p,x,floor,z,yaw,phase,walk,0,null,null,null,0,slope);
            }
        }
        for(const server of staff){
            const {s,point:[x,,z]}=server,reach=rides.snacks.reach(s);
            emit(server,x,.012,z,s.yaw,0,0,0,null,null,{
                left:[.212,1.18+.188*reach,.356+.225*reach,.13,-95],right:[-.243,1.19,.336,.16],
                lean:.073+reach*.134,forward:.075*reach
            },1);
        }
        rides.trains.forEach((train,i)=>passengers(train,sim.queues[i],emit));
        for(const p of riders){
            const seat=p.seat;
            seat.world.getTranslation(riderPosition);
            riderRotation.setFromMat4(seat.world);
            emit(p,riderPosition.x,riderPosition.y,riderPosition.z,0,0,0,1,seat.kind,riderRotation);
        }
        tools.end();shadows.flush();palette.unlock();
        for(const b of batches){
            b.mi.visible=b.n>0;
            if(!b.n)continue;
            b.mi.instancingCount=b.n;
            b.vb.setData(b.data);
        }
    }
    return {tick,sim,map,loaded,tools,destroy(){tools.destroy();shadows.destroy();root.destroy();palette.destroy();texture?.destroy();for(const b of batches)b.vb.destroy();mat.destroy();}};
}
