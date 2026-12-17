export const brass=[.96,.41,.055], iron=[.13,.18,.22], lacqueredWood=[.8,.67,.53];
// Bind the already-uploaded booth maps by reference. No new texture uploads,
// material edits or changes to the models that own them.
export function bindFinishes(world,paint){
    const materials=[];
    for(const r of world.findComponents("render"))for(const mi of r.meshInstances){
        const m=mi.material;
        if(m?.diffuseMap&&m.glossMap)materials.push(m);
    }
    const sky=world.findByName("Twilight sky").render.meshInstances[0].material.emissiveMap;
    paint.setParameter("reflections",sky);
    const sets={timber:/^Oiled walnut/,deck:/^Walnut board [0-4]/,
        iron:/^Blackened iron/,brass:/^Brushed honey brass/};
    const sources={};
    for(const [key,pattern] of Object.entries(sets)){
        const m=materials.find(m=>pattern.test(m.name)&&(m.normalMap||key==="brass"));
        if(!m)throw Error("Ride surface missing: "+key);
        paint.setParameter(key+"Color",m.diffuseMap);
        paint.setParameter(key+"Finish",m.glossMap);
        if(key!=="brass")paint.setParameter(key+"Normal",m.normalMap);
        sources[key]=m.name;
    }
    return sources;
}

// Physically scaled beam UVs keep wood grain along the member even through a
// banked turn. Deriving the tangent frame after articulation also works on the
// moving deck and on reflected, two-sided surfaces without extra skinning.
import {depthIncludes,depthOutput} from "./park-depth.js";
export const rideFragment=`
${depthIncludes}

varying vec3 vLight,vWorld,vObject,vNormal,vGlow;
varying vec4 vEdge;
varying vec2 vUV;
varying float lamp,surface;
uniform vec3 view_position;
uniform sampler2D enamel,reflections,leaves;
uniform sampler2D timberColor,timberFinish,timberNormal;
uniform sampler2D deckColor,deckFinish,deckNormal;
uniform sampler2D ironColor,ironFinish,ironNormal,brassColor,brassFinish;
vec3 normalMap(vec3 normal,vec3 dx,vec3 dy,vec2 du,vec2 dv,vec3 texel){
    vec3 tangent=cross(dy,normal),bitangent=cross(normal,dx);
    vec3 u=tangent*du.x+bitangent*dv.x,v=tangent*du.y+bitangent*dv.y;
    float inv=inversesqrt(max(1.e-12,max(dot(u,u),dot(v,v))));
    return normalize(normal+inv*(u*(texel.x*2.-1.)-v*(texel.y*2.-1.))*.83);
}
void main(){
    ${depthOutput}

    vec3 dx=dFdx(vWorld),dy=dFdy(vWorld),n=normalize(cross(dx,dy));
    vec3 an=abs(normalize(cross(dFdx(vObject),dFdy(vObject))));
    vec2 uv=an.y>.58?vObject.xz:an.x>.58?vObject.zy:vObject.xy;
    float id=floor(surface+.5);
    if(id>0.&&id<5.5)uv=vUV;
    vec2 du=dFdx(uv),dv=dFdy(uv);
    vec3 eye=normalize(view_position-vWorld);
    if(dot(vNormal,vNormal)>.05){
        n=normalize(vNormal);
        if(dot(n,eye)<0.)n=-n;
    }
    if(lamp>0.){
        float glass=pow(max(0.,dot(n,eye)),3.);
        gl_FragColor=vec4(vLight*(.59+1.67*glass)+vec3(.77,.59,.39)*glass,1.);return;
    }
    // A millimetre-scale rolled lip catches strip highlights along each rail.
    vec2 local=vEdge.xy,extent=vEdge.zw;
    vec2 edgeX=dFdx(local),edgeY=dFdy(local);
    float radius=min(.019,min(extent.x,extent.y)*.14);
    float bevel=0.;
    if(radius>.0005&&id!=5.){
        vec2 face=smoothstep(vec2(0.),vec2(radius),local)
                 -smoothstep(vec2(0.),vec2(radius),extent-local);
        float visible=clamp(radius/(length(edgeX)+length(edgeY)+.0001),0.,1.);
        bevel=length(face)*visible;
        n=normalMap(n,dx,dy,edgeX,edgeY,vec3(.5+face*vec2(.46,-.46)*visible,1.));
    }
    vec3 base=vLight;
    float rough=.35,metal=.12;
    if(id==5.){
        base*=texture2D(leaves,uv).rgb*(.45+.85*clamp(vWorld.y+.24,0.,1.));
        rough=.94;metal=0.;
    }else if(id==1.||id==4.){
        vec3 grain=id==1.?texture2D(timberColor,uv).rgb:texture2D(deckColor,uv).rgb;
        vec3 bump=id==1.?texture2D(timberNormal,uv).xyz:texture2D(deckNormal,uv).xyz;
        rough=id==1.?texture2D(timberFinish,uv).g:texture2D(deckFinish,uv).g;
        base=grain*(.62+1.9*vLight);
        n=normalMap(n,dx,dy,du,dv,bump);
        metal=0.;
    }else if(id==2.){
        vec3 patina=texture2D(ironColor,uv).rgb;
        base=.42*vLight+patina*.72;
        n=normalMap(n,dx,dy,du,dv,texture2D(ironNormal,uv).xyz);
        metal=.79;rough=texture2D(ironFinish,uv).g*.69;
    }else if(id==3.){
        base=mix(texture2D(brassColor,uv).rgb,vLight,.26);
        metal=.85;rough=texture2D(brassFinish,uv).g;
    }else{
        vec3 coat=texture2D(enamel,uv*.55).rgb;
        vec3 mill=texture2D(ironNormal,uv*1.35).rgb;
        base*=.84+.32*coat;
        n=normalMap(n,dx,dy,du,dv,mix(vec3(.5,.5,1.),mill,.26));
        rough=.24+.21*texture2D(ironFinish,uv*1.35).g;
    }
    vec3 key=normalize(vec3(-.72,.92,.4)),fill=normalize(vec3(.58,.42,-.75));
    float lobe=mix(136.,8.,clamp(rough,.06,.98));
    float spec=pow(max(0.,dot(n,normalize(key+eye))),lobe)+
        .64*pow(max(0.,dot(n,normalize(fill+eye))),lobe);
    float rim=pow(1.-clamp(dot(eye,n),0.,1.),4.);
    vec3 light=vec3(.26,.235,.32)+vec3(1.,.77,.45)*max(0.,dot(n,key))+
        vec3(.32,.43,.68)*max(0.,dot(n,fill));
    float foot=.52+.48*smoothstep(-.05,1.45,vWorld.y);
    light+=vec3(.25,.145,.05)*(.55+.45*n.y);
    light+=min(vGlow,vec3(1.18))*.76;
    vec3 reflected=reflect(-eye,n);
    vec3 sky=mix(vec3(.17,.115,.092),vec3(.91,.51,.31),smoothstep(-.19,.04,reflected.y));
    sky=mix(sky,vec3(.19,.28,.59),smoothstep(.07,.55,reflected.y));
    vec3 c=base*(light+sky*metal)*foot;
    if(id==2.||id==3.){
        vec2 st=vec2(atan(reflected.z,reflected.x)*.15915494+.5,acos(clamp(reflected.y,-1.,1.))*.31830989);
        vec3 sunset=textureLod(reflections,st,2.+rough*4.).rgb;
        float broad=pow(1.-abs(reflected.y),9.);
        float edge=pow(1.-abs(dot(eye,n)),3.);
        vec3 sheen=id==3.?vec3(1.,.61,.19):vec3(.69,.78,.92);
        c+=sheen*((sunset*.52+.088*sky)*(.34+.68*edge)+.24*broad);
        c+=sheen*pow(max(0.,dot(reflected,normalize(vec3(.16,.78,.58)))),24.)*.63;
    }
    c+=mix(vec3(1.,.77,.56),base,metal)*(spec*(.22+metal)+rim*(.08+metal*.46));
    // Clearcoat reflects a broad amber strip and cooler carnival bulbs.
    float coatStrength=(id==5.?0.:1.-rough)*(.135+metal*.49);
    float strip=pow(max(0.,1.-abs(reflected.y-.24)),18.);
    float bulbs=pow(max(0.,cos(atan(reflected.z,reflected.x)*26.)),8.);
    c+=coatStrength*vec3(1.,.62,.29)*strip*(.66+.86*bulbs);
    c+=coatStrength*vec3(.36,.61,1.)*pow(max(0.,1.-abs(reflected.y+.36)),13.);
    c+=bevel*vec3(.14,.099,.063)+min(vGlow,vec3(1.18))*(.023+.19*rim);
    gl_FragColor=vec4(c,1.);
}`;

// Bake each assembly's bulb spill at load instead of allocating live scene
// lights for thousands of bulbs. A sparse one-metre grid keeps the work local.
// Moving parts carry their own colours with them, like the enamel and decals.
export function bakeBulbs(positions,lamps,motion){
    const glow=new Float32Array(positions.length),cells=new Map();
    // Do not add all cabin lights together at the shared modelling origin.
    const key=(x,y,z,slot)=>x+512*y+262144*z+134217728*slot;
    for(const [x,y,z,c,r,slot] of lamps){
        const power=Math.min(.28,r*1.72);
        for(let i=Math.ceil(x-2);i<=x+2;i++)for(let j=Math.ceil(y-2);j<=y+2;j++)for(let k=Math.ceil(z-2);k<=z+2;k++){
            const d=(i-x)**2+(j-y)**2+(k-z)**2;
            if(d>=4)continue;
            const id=key(i,j,k,slot),weight=power*(1-d*.25)**2/(.68+d);
            let e=cells.get(id);
            if(!e){e=[0,0,0];cells.set(id,e);}
            for(let s=0;s<3;s++)e[s]+=weight*c[s];
        }
    }
    if(!cells.size)return glow;
    for(let i=0;i<positions.length;i+=3){
        const x=positions[i],y=positions[i+1],z=positions[i+2];
        const u=Math.floor(x),v=Math.floor(y),w=Math.floor(z);
        for(let j=0;j<8;j++){
            const a=u+(j&1),b=v+((j>>1)&1),c=w+(j>>2);
            const rgb=cells.get(key(a,b,c,motion[i]));
            if(!rgb)continue;
            const f=(1-Math.abs(a-x))*(1-Math.abs(b-y))*(1-Math.abs(c-z));
            glow[i]+=rgb[0]*f;glow[i+1]+=rgb[1]*f;glow[i+2]+=rgb[2]*f;
        }
    }
    return glow;
}
