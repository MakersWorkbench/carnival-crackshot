import {Quat, Vec3} from "playcanvas";
import skeletons from "./textures/guest-rigs.json" with {type:"json"};

// All three characters share the same 56 bone hierarchy. Work in a neutral
// clothed pose. The palette rows transform each vertex from it into the pose
// for this frame. Hands, shoes, hair and every clothing layer use the original
// glTF blend weights, including across elbows and knees.
const {sin,cos,PI,sqrt,min,max}=Math,turn=PI*2,deg=180/PI;
const clamped=x=>Math.max(0,Math.min(x,1));
const smooth=t=>{t=clamped(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const id=Object.fromEntries(skeletons[0].names.map((name,i)=>[name,i]));
const fingers=["index","middle","ring","pinky","thumb"];
const sides=["l","r"].map((s,i)=>({
    sign:i?-1:1,hip:id["thigh_"+s],knee:id["calf_"+s],ankle:id["foot_"+s],toe:id["ball_"+s],
    collar:id["clavicle_"+s],arm:id["upperarm_"+s],elbow:id["lowerarm_"+s],wrist:id["hand_"+s],
    twist:id["lowerarm_prox_"+s],digits:fingers.map(f=>[1,2,3].map(d=>id[f+"_0"+d+"_"+s]))
}));
export const boneCount=skeletons[0].names.length;
export const poseStride=boneCount*12;
export const modelScale=i=>skeletons[i%3].bind[id.head][1]/1.601;
export const strideLength=i=>1.286*modelScale(i);
const v=()=>new Vec3(),q=()=>new Quat();
const axis=v(),side=v(),hinge=v(),from=v(),to=v(),temp=v(),tmp=q(),tip=v();

// Heel strike, full-foot support, toe-off, folded knee and heel recovery.
// In stance the shoe travels backwards exactly one stride per cycle. Rotate
// around the heel/toe contact rather than the ankle so the sole stays put.
export function stepFoot(out,phase,stride,ankle,height=0){
    const u=phase-Math.floor(phase),toe=.145,heel=-.052;
    const strike=1-smooth(u/.102),off=smooth((u-.39)/.205);
    let pitch=-.207*strike+.636*off,air=0;
    let z=(.245-u)*stride;
    if(u>.595){
        const f=(u-.595)/.405;
        pitch=.636-.843*smooth((f-.065)/.79);
        air=(.093+.017*cos(PI*f))*sin(PI*f)**2;
        z+=stride*smooth(f);
    }
    const contact=pitch>=0?toe:heel;
    out.y=ankle*cos(pitch)+contact*sin(pitch)+air+height;
    out.z=z+contact*(1-cos(pitch))-ankle*sin(pitch);
    return pitch;
}

function rotateFrom(q0,origin,delta,point,out){
    q0.transformVector(temp.sub2(point,origin),out);
    return out.add(delta);
}
function palette(buffer,offset,rest,p,q){
    const x=q.x,y=q.y,z=q.z,w=q.w;
    const xx=1-2*(y*y+z*z),xy=2*(x*y-z*w),xz=2*(x*z+y*w);
    const yx=2*(x*y+z*w),yy=1-2*(x*x+z*z),yz=2*(y*z-x*w);
    const zx=2*(x*z-y*w),zy=2*(y*z+x*w),zz=1-2*(x*x+y*y);
    buffer[offset]=xx;buffer[offset+1]=xy;buffer[offset+2]=xz;buffer[offset+3]=p.x-xx*rest.x-xy*rest.y-xz*rest.z;
    buffer[offset+4]=yx;buffer[offset+5]=yy;buffer[offset+6]=yz;buffer[offset+7]=p.y-yx*rest.x-yy*rest.y-yz*rest.z;
    buffer[offset+8]=zx;buffer[offset+9]=zy;buffer[offset+10]=zz;buffer[offset+11]=p.z-zx*rest.x-zy*rest.y-zz*rest.z;
}

export function guestRig(index){
    const model=skeletons[index%3],rest=model.bind.map(([x,y,z])=>new Vec3(x,y,z));
    const pos=rest.map(p=>p.clone()),rot=rest.map(q);
    const unit=modelScale(index),stride=strideLength(index);
    const leg=sides.map(s=>({
        upper:rest[s.hip].distance(rest[s.knee]),lower:rest[s.knee].distance(rest[s.ankle]),
        foot:v(),pitch:0
    }));
    const arms=sides.map(s=>({
        upper:rest[s.arm].distance(rest[s.elbow]),lower:rest[s.elbow].distance(rest[s.wrist]),
        hand:v()
    }));
    const root=rest[id.pelvis],hips=pos[id.pelvis],hipRotation=rot[id.pelvis];
    const wrist=v(),palm=q(),finger=q(),marker=model.markers;
    const put=(child,parent)=>rotateFrom(rot[parent],rest[parent],pos[parent],rest[child],pos[child]);
    const swing=(k,end,p)=>{
        rot[k].setFromDirections(from.sub2(rest[end],rest[k]).normalize(),to.sub2(p,pos[k]).normalize());
    };
    // Two-segment IK. The pole chooses the hinge side and keeps knees and
    // elbows bending in the anatomical direction even in deep crouches.
    function solve(start,mid,end,goal,pole,lengths){
        const {upper:a,lower:b}=lengths;
        const dist=axis.sub2(goal,pos[start]).length();
        axis.mulScalar(1/max(.00001,dist));
        const l=max(Math.abs(a-b)+.0001,min(dist,a+b-.0002));
        const h=(a*a+l*l-b*b)/(2*l),d=sqrt(max(0,a*a-h*h));
        side.copy(pole).sub(temp.copy(axis).mulScalar(axis.dot(pole))).normalize();
        pos[mid].copy(pos[start]).add(temp.copy(axis).mulScalar(h)).add(side.mulScalar(d));
        pos[end].copy(pos[start]).add(temp.copy(axis).mulScalar(l));
        swing(start,mid,pos[mid]);swing(mid,end,pos[end]);
    }
    function key(phase,c){
        const f=(phase-Math.floor(phase))*marker.length,i=Math.floor(f);
        return mix(marker[i][c],marker[(i+1)%marker.length][c],f-i);
    }
    // How far the hips must sink through a stride for the leading leg to
    // reach its heel strike. Built once per rig below; null while building.
    let dip=null,drop=0;
    const dipAt=phase=>{
        const f=(phase-Math.floor(phase))*dip.length,i=Math.floor(f);
        return mix(dip[i],dip[(i+1)%dip.length],f-i);
    };
    function pose({phase=0,walk=0,time=0,sit=0,style,action=null,weight=0,slope=0},out,offset=0){
        const p=phase*turn,standing=1-sit,w=walk*standing;
        const a=action,k=a?weight:0;
        const breath=sin(time*2.35)*.0055*standing;
        const shift=(key(phase,0)*1.95+.009*sin(p))*w;
        const pelvic=cos(p)*.101*w;
        const lean=breath+.053*w+(a?.lean||0)*k;
        const yaw=(a?.twist||0)*k;
        hipRotation.setFromEulerAngles(0,(-pelvic+yaw*.29)*deg,(-.036*sin(p)*w)*deg);
        hips.set(shift+(a?.shift||0)*k,root.y-.008+breath-.042*w*(.56+.44*cos(2*p))-(a?.crouch||0)*k,
            root.z+(a?.forward||0)*k);
        hips.y=mix(hips.y,.08*unit,sit);
        hips.z=mix(hips.z,0,sit);
        if(dip)hips.y-=dipAt(phase)*w;
        const base=hips.y;
        const straddle=style==="horse",knees=style==="car"||style==="train";
        for(let i=0;i<2;i++){
            const l=leg[i],b=sides[i],f=l.foot,sign=b.sign;
            const angle=stepFoot(f,phase+.5*i,stride,rest[b.ankle].y);
            f.x=mix(sign*.142,sign*.08+sign*.012*sin(p)**2,w);
            f.y=mix(rest[b.ankle].y,f.y,w);
            f.z=mix(rest[b.ankle].z+sign*.028,f.z,w);
            l.pitch=angle*w;
            const foot=i?a?.rightFoot:a?.leftFoot;
            if(foot){
                f.x=mix(f.x,foot[0],k);f.y=mix(f.y,foot[1],k);f.z=mix(f.z,foot[2],k);
                l.pitch=mix(l.pitch,foot[3]||0,k);
            }
            f.y+=slope*f.z;
            const hanging=style==="swing"||style==="harness";
            f.x=mix(f.x,sign*(straddle?.268:.139),sit);
            f.y=mix(f.y,unit*(straddle?-.58:knees?-.334:hanging?-.53:-.445),sit);
            f.z=mix(f.z,unit*(straddle?.017:knees?.378:hanging?.35+.087*sin(time*2.8+sign):.419),sit);
            l.pitch=mix(l.pitch,hanging?.31:.03,sit);
            // Lower the hips just enough for the extended leg to keep contact.
            const h=put(b.hip,id.pelvis);
            if(!sit&&!foot){
                const cap=(l.upper+l.lower-.003)**2-(f.x-h.x)**2-(f.z-h.z)**2;
                if(cap>0)hips.y-=max(0,h.y-f.y-sqrt(cap));
            }
        }
        for(let i=0;i<2;i++){
            const s=sides[i],l=leg[i];
            if(i===0)drop=base-hips.y;
            put(s.hip,id.pelvis);
            solve(s.hip,s.knee,s.ankle,l.foot,hinge.set(s.sign*(straddle?.68:.093),0,1),l);
            rot[s.ankle].setFromEulerAngles(l.pitch*deg,s.sign*3,0);
            put(s.toe,s.ankle);rot[s.toe].copy(rot[s.ankle]);
        }
        const chestYaw=pelvic*1.16+yaw,roll=(key(phase,3)*.84*w+(a?.roll||0)*k);
        const bend=lean+sit*(straddle?.127:.052);
        for(let j=0;j<3;j++){
            const b=id.spine_01+j,u=(j+1)/3;
            put(b,b-1);
            rot[b].setFromEulerAngles(bend*deg*u,mix(-pelvic,chestYaw,u)*deg,roll*deg*u);
        }
        const headYaw=.088*sin(time*1.21)*(1-k)+(a?.look||0)*k;
        const headPitch=breath*1.4-(a?.pitch||0)*k+.055*sit;
        put(id.neck_01,id.spine_03);
        rot[id.neck_01].setFromEulerAngles(headPitch*deg,mix(chestYaw,headYaw,.6)*deg,roll*15);
        put(id.head,id.neck_01);
        rot[id.head].setFromEulerAngles(headPitch*deg,headYaw*deg,roll*9);
        for(let i=0;i<2;i++){
            const s=sides[i],sign=s.sign,l=arms[i];
            put(s.collar,id.spine_03);rot[s.collar].copy(rot[id.spine_03]);
            const shoulder=put(s.arm,s.collar);
            const swing=sign*key(phase-.22,2)*.665*w;
            const target=i?a?.right:a?.left;
            const grip=target?(target[3]??1)*k:0;
            const reach=target?k:0;
            // Relative to the shoulder so the entire arm follows the torso.
            wrist.set(shoulder.x+sign*(.063+.016*w),shoulder.y-(l.upper+l.lower)*.93+.49*swing*swing,shoulder.z+.059+swing);
            if(sit){
                wrist.x=mix(wrist.x,sign*(straddle?.142:.205),sit);
                wrist.y=mix(wrist.y,(style==="bench"?.18:.373)*unit,sit);
                wrist.z=mix(wrist.z,(straddle?.198:.303)*unit,sit);
            }
            if(target){
                palm.setFromEulerAngles(target[4]??-82,target[5]||0,target[6]||0);
                palm.transformVector(tip.set(0,-.074,.014),tip);
                wrist.lerp(wrist,temp.set(target[0],target[1],target[2]).mulScalar(unit).sub(tip),reach);
                // The shoulder girdle also reaches and elevates on high throws.
                const rise=clamped((target[1]-1.46)*1.62)*reach;
                shoulder.y+=.052*rise;
                shoulder.z+=.048*reach;
                swingCollar(s,shoulder);
            }
            const pole=hinge.set(sign*(.37+(target?.[7]??.22)*reach),-.76,-.88+reach*.57);
            solve(s.arm,s.elbow,s.wrist,wrist,pole,l);
            put(s.twist,s.elbow);rot[s.twist].copy(rot[s.elbow]);
            const hand=rot[s.wrist].copy(rot[s.elbow]);
            if(target)hand.slerp(hand,palm,reach);
            hand.transformVector(tip.set(0,-.074,.014),l.hand).add(pos[s.wrist]);
            // Curl each finger around the handle, leaving the index finger
            // extended for a button or trigger. The thumb opposes the palm.
            for(let f=0;f<5;f++){
                let parent=s.wrist;
                for(let j=0;j<3;j++){
                    const child=s.digits[f][j];
                    put(child,parent);
                    if(grip>.003){
                        const arc=f===4?sign*grip*13:-sign*(j===0?37:j===1?52:24)*grip;
                        finger.setFromEulerAngles(-grip*(f===4?10:4),0,arc);
                        rot[child].mul2(rot[parent],finger);
                    }else rot[child].copy(hand);
                    parent=child;
                }
            }
        }
        for(let j=0;j<boneCount;j++)palette(out,offset+j*12,rest[j],pos[j],rot[j]);
    }
    function swingCollar(s,shoulder){swing(s.collar,s.arm,shoulder);}
    // Sample the reach limit over one cycle at full walk, with the breath at
    // its highest. Widen each dip and blur it so the hips sink gradually
    // ahead of heel strike; the clamp in pose() then has nothing left to do,
    // instead of yanking the hips down for a frame at every step.
    {
        const n=96,r=10,need=new Float32Array(n),scratch=new Float32Array(boneCount*12);
        for(let i=0;i<n;i++){pose({phase:i/n,walk:1,time:PI/4.7},scratch,0);need[i]=drop;}
        const wide=need.map((_,i)=>{
            let m=0;
            for(let j=-r;j<=r;j++)m=max(m,need[(i+j+n)%n]);
            return m;
        });
        dip=wide.map((_,i)=>{
            let s=0,t=0;
            for(let j=-r;j<=r;j++){const g=1-Math.abs(j)/(r+1);s+=wide[(i+j+n)%n]*g;t+=g;}
            return s/t;
        });
    }
    return {pose,pos,rot,rest,leg,arms};
}
