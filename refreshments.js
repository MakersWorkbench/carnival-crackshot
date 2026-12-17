import {Texture,StandardMaterial,Entity,Mesh,MeshInstance,CULLFACE_NONE} from "playcanvas";
import {brass,iron,lacqueredWood as wood} from "./ride-materials.js";
import {menu,snackOrder} from "./snack-shop.mjs";
import {concessions} from "./park-stops.mjs";

const cherry=[.73,.022,.021],berry=[.83,.042,.206],teal=[.016,.26,.29],navy=[.014,.055,.145],
    vanilla=[.99,.84,.59],light=[1,.72,.36],toast=[.87,.42,.107],salt=[1,.93,.72],
    pink=[1,.311,.518],yellow=[1,.62,.019],sausage=[.43,.052,.019],paper=[.83,.549,.29];
const {sin,cos,PI}=Math,turn=PI*2;

function banner(device,parent){
    const sheet=document.createElement("canvas");sheet.width=1536;sheet.height=1536;
    const c=sheet.getContext("2d"),pos=[],idx=[],uv=[],normals=[];
    for(const {at,i,name,heading} of concessions){
        c.save();c.translate(0,i*512);
        const bg=["#a5171d","#ba2464","#146266"][i],gold="#efb34d",white="#fff2c0";
        const grad=c.createLinearGradient(0,0,0,512);
        for(const [u,color] of [[0,"#39121c"],[.28,bg],[.65,bg],[1,"#390f20"]])grad.addColorStop(u,color);
        c.fillStyle=grad;c.fillRect(0,0,1536,512);
        for(const [r,w,col] of [[13,11,gold],[32,3,white],[46,5,gold]]){
            c.strokeStyle=col;c.lineWidth=w;c.strokeRect(r,r,1536-2*r,512-2*r);
        }
        c.textBaseline="middle";c.textAlign="center";
        c.fillStyle=white;c.font="italic bold 60px Georgia";
        c.fillText(["Grilled to order","Freshly spun","Hot from the kettle"][i],768,112);
        c.font="900 198px Rockwell, Georgia, serif";
        c.lineWidth=16;c.strokeStyle="#461524";
        c.strokeText(name.toUpperCase(),768,271,1350);
        c.fillStyle="#ce792b";c.fillText(name.toUpperCase(),768,270,1350);
        c.fillStyle=white;c.fillText(name.toUpperCase(),768,257,1350);
        c.font="bold 44px Georgia";c.fillStyle=gold;
        c.fillText(["★   THE MIDWAY GRILL   ★","★   SUGAR CLOUDS   ★","★   BUTTER & SALT   ★"][i],768,411);
        for(const s of [-1,1]){
            c.font="86px Georgia";c.fillText("✦",768+s*575,130);
            c.fillRect(768+s*536-125,409,250,5);
        }
        c.restore();
        const a=heading*PI/180;
        for(const side of [-1,1]){
            const k=pos.length/3;
            for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
                pos.push(...at(side*(u-.5)*3.78,4.22-1.26*v,.26+side*.115));
                normals.push(side*sin(a),0,side*cos(a));uv.push(u,(i+v)/3);
            }
            idx.push(k,k+1,k+2,k,k+2,k+3);
        }
    }
    const map=new Texture(device,{name:"Snack bar signs",srgb:true,mipmaps:true,anisotropy:8});map.setSource(sheet);
    const mat=new StandardMaterial();mat.diffuseMap=map;mat.emissiveMap=map;
    mat.emissive.set(.75,.64,.53);mat.cull=CULLFACE_NONE;mat.update();
    const mesh=new Mesh(device);mesh.setPositions(pos);mesh.setNormals(normals);mesh.setUvs(0,uv);mesh.setIndices(idx);mesh.update();
    const e=new Entity("Snack bar marquees");parent.addChild(e);
    e.addComponent("render",{meshInstances:[new MeshInstance(mesh,mat)],castShadows:false});
    return ()=>{e.destroy();mat.destroy();map.destroy();};
}

function food(g,i,p){
    if(i===0){
        const roll=(len,w,d,h,z,color)=>g.lathe((u,v,t)=>p(u,h+v,z+t),
            [-1,-.94,-.77,0,.77,.94,1].map((s,k)=>[len*s,w*[0,.76,1,1,1,.76,0][k],d*[0,.76,1,1,1,.76,0][k]]),color,14);
        for(const s of [-1,1])roll(.155,.044,.036,.01,s*.041,toast);
        roll(.179,.033,.036,.043,0,sausage);
        for(let j=0;j<20;j++){
            const top=k=>p((k-10)*.0125,.077-.014*((k-10)/10)**2,.013*sin(1.38*k));
            g.beam(top(j),top(j+1),.008,yellow);
        }
        for(const s of [-1,1])g.beam(p(-.139,-.016,s*.068),p(.139,-.016,s*.068),.042,vanilla,.006);
    }else if(i===1){
        g.beam(p(0,-.196,0),p(0,.178,0),.015,vanilla);
        g.ball(p(0,.168,0),.127,.18,.127,pink,16);
        for(let j=0;j<22;j++){
            const a=j*2.39,h=j/22;
            const r=.069*sin(PI*h);
            g.ball(p(r*sin(a),.04+.274*h,r*cos(a)),.067,.073,.072,j%3?pink:[1,.44,.631],10);
        }
    }else{
        const at=(u,h,r)=>p(r*cos(u),h,r*sin(u));
        for(let j=0;j<24;j++){
            const a=j*turn/24,b=a+turn/24;
            g.quad(at(a,-.117,.076),at(b,-.117,.076),at(b,.086,.093),at(a,.086,.093),j%2?cherry:salt);
        }
        g.lathe((h,x,z)=>p(x,h,z),[[.076,.096],[.091,.096],[.092,0]],salt,24);
        for(let j=0;j<46;j++){
            const r=.086*Math.sqrt(j/46);
            g.ball(p(r*sin(j*2.4),.135-.034*j/46,r*cos(j*2.4)),.02,.022,.018,j%3?vanilla:light,6);
        }
    }
}
const offset=(p,x,y,z)=>(u,h,v)=>p(x+u,y+h,z+v);
function stand(g,{at:p,i}){
    const paint=[cherry,berry,teal][i],trim=i===1?teal:navy;
    // Slatted front, deep counter, striped canvas and service shelf.
    for(let j=0;j<18;j++){
        const a=-1.98+.22*j,b=a+.218;
        g.quad(p(a,-.112,.87),p(b,-.112,.87),p(b,1.04,.87),p(a,1.04,.87),j%2?paint:vanilla);
    }
    for(const y of [.04,.88,.996]){
        g.beam(p(-2,y,.896),p(2,y,.896),.087,y===.88?brass:trim);
    }
    for(const s of [-1,1]){
        const a=s*1.94;
        g.quad(p(a,-.13,-1),p(a,-.13,.87),p(a,1.04,.87),p(a,1.04,-1),paint);
        g.quad(p(a,1.04,-1),p(a,1.04,.87),p(a,2.4,.87),p(a,2.4,-1),trim);
        for(const z of [-1,.89]){
            g.beam(p(a,-.13,z),p(a,2.67,z),.133,paint);
            for(const y of [.12,.87,1.21,2.18,2.4])g.beam(p(a,y,z),p(a,y+.064,z),.18,brass);
        }
        g.beam(p(a*.78,2.51,.21),p(a*.78,3.54,.21),.132,brass);
        for(let j=0;j<6;j++)g.lamp(p(a,1.29+j*.159,.989),light,j/6,.046);
    }
    g.quad(p(-1.96,0,-1),p(1.96,0,-1),p(1.96,2.58,-1),p(-1.96,2.58,-1),paint);
    for(const [y,z,d] of [[1.05,.51,1.11],[1.592,-.83,.35],[2.102,-.83,.35]]){
        g.quad(p(-2,y,z-d/2),p(2,y,z-d/2),p(2,y,z+d/2),p(-2,y,z+d/2),wood);
        g.beam(p(-2,y-.015,z+d/2),p(2,y-.015,z+d/2),.067,brass);
    }
    for(let j=0;j<16;j++){
        const x=-2.24+.28*j,col=j%2?vanilla:paint;
        g.quad(p(x,2.916,-1.23),p(x+.28,2.916,-1.23),p(x+.28,2.51,1.13),p(x,2.51,1.13),col);
        g.quad(p(x,2.51,1.13),p(x+.28,2.51,1.13),p(x+.28,2.246,1.13),p(x,2.246,1.13),col);
        g.quad(p(x,2.246,1.13),p(x+.28,2.246,1.13),p(x+.14,2.125,1.13),p(x+.14,2.125,1.13),col);
        g.lamp(p(x+.14,2.26,1.153),light,j/8,.051);
    }
    g.quad(p(-1.955,2.9,.26),p(1.955,2.9,.26),p(1.955,4.27,.26),p(-1.955,4.27,.26),trim);
    for(const h of [2.91,4.275]){
        g.beam(p(-1.988,h,.26),p(1.988,h,.26),.125,brass);
        for(let j=-11;j<=11;j++)g.lamp(p(j*.169,h,.37),light,j/8,.053);
    }
    const bottle=(x,z,h,c)=>g.lathe((v,u,w)=>p(x+u,h+v,z+w),[[0,.079],[.218,.079],[.27,.051],[.335,.012]],c,10);
    for(let j=-5;j<=5;j++){
        if(Math.abs(j)<2)continue;
        bottle(j*.28,-.85,1.61,[teal,light,redSauce][(j+6)%3]);
        bottle(j*.28,-.85,2.11,j%2?navy:vanilla);
    }
    if(i===0){
        for(let j=0;j<11;j++)g.beam(p(-1.68,1.137,.16+j*.07),p(.06,1.137,.16+j*.07),.061,iron);
        for(let j=0;j<6;j++)g.lathe((d,x,y)=>p(-1.538+j*.267+x,1.211+y,.54+d),
            [[-.244,0],[-.22,.043],[.22,.043],[.244,0]],sausage,12);
        for(let j=0;j<4;j++)bottle(.957+j*.201,.31,1.075,j%2?yellow:redSauce);
        for(let j=0;j<3;j++)food(g,0,offset(p,.399+j*.48,1.111,.822));
    }else if(i===1){
        g.lathe((v,u,w)=>p(u-1,1.05+v,.415+w),[[0,.296],[.263,.29],[.3,.324],[.47,.471],[.513,.486],[.526,.437],[.391,.272]],iron,28);
        g.ball(p(-1,1.454,.415),.34,.116,.34,pink,20);
        for(let row=0;row<2;row++){
            const h=1.154+row*.28,z=.767-.49*row;
            for(const x of [.538,1.69])g.beam(p(x,1.052,z),p(x,h,z),.075,brass);
            g.beam(p(.481,h,z),p(1.754,h,z),.054,wood,.21);
            for(let j=0;j<3;j++)food(g,1,offset(p,.67+j*.451,h+.196,z));
        }
    }else{
        for(const h of [1.12,1.993])g.beam(p(-1.64,h,.53),p(-.36,h,.53),.14,cherry,.71);
        for(const x of [-1.57,-.44])for(const z of [.206,.828])g.beam(p(x,1.16,z),p(x,1.96,z),.065,brass);
        for(let j=0;j<110;j++)g.ball(p(-1.495+j%11*.099,1.23+.082*sin(j)*sin(j),.25+(j%9)*.065),.07,.062,.063,j%4?vanilla:light,6);
        g.lathe((v,u,w)=>p(u-1,v,.518+w),[[1.595,.203],[1.7,.249],[1.773,.245],[1.78,0]],iron,18);
        g.beam(p(-1,1.78,.52),p(-1,1.95,.52),.06,iron);
        for(let j=0;j<5;j++)food(g,2,offset(p,.51+j*.276,1.172,.687));
    }
}
const redSauce=[.74,.043,.012];

export function refreshments(app,parent,camera,place,build,sound){
    const clear=banner(app.graphicsDevice,parent);
    const held=concessions.map(s=>{
        place(parent,s.name,build(g=>stand(g,s)),0,0,0,0);
        const mesh=build(g=>{
            food(g,s.i,(x,y,z)=>[x,y,z]);
        });
        const glove=build(g=>{
            const h=s.i===0?-.082:s.i===1?-.118:-.111;
            g.ball([0,h+.016,0],.075,.067,.067,paper);
            g.ball([-.048,h+.029,.046],.036,.051,.035,paper);
            g.beam([.021,h-.043,.063],[.086,h-.169,.208],.123,navy);
            g.beam([.021,h-.043,.063],[.035,h-.068,.09],.133,vanilla);
        });
        const e=place(camera,"Takeaway "+s.name,mesh,.227,-.224,-.51,0);
        const hand=place(camera,"Snack sleeve",glove,.227,-.224,-.51,0);
        for(const piece of [e,hand]){
            const mi=piece.render.meshInstances[0];mi.visible=false;mi.cull=false;
        }
        return {e,hand};
    });
    const order=snackOrder();
    let time=0,handoff=0,seller=null;
    return {
        order,
        reach:s=>s===seller?Math.sin(handoff*Math.PI):0,
        async buy(scores,stand){
            if(order.busy||order.item)return;
            sound.unlock();
            if(await order.buy(scores,stand.i)){sound.snack(stand.i,false);seller=stand;handoff=1;}
        },
        eat(){
            if(handoff<=0&&order.eat())sound.snack(menu.indexOf(order.item),true);
        },
        tick(dt,free){
            time+=dt;order.tick(dt);handoff=Math.max(0,handoff-dt*1.52);
            for(let i=0;i<held.length;i++){
                const {e,hand}=held[i],visible=free&&order.item===menu[i];
                e.render.meshInstances[0].visible=hand.render.meshInstances[0].visible=visible;
                if(!visible)continue;
                const f=order.lift,portion=.36+.64*order.bites/3;
                for(const obj of [e,hand]){
                    obj.setLocalPosition(.222-.165*f,-.157+.098*f+.004*sin(time*4)-(i===1?.068:0),-.567+.237*f);
                    obj.setLocalEulerAngles(-8-9*f,-16,-7+sin(time*2)+18*f);
                }
                const size=i===1?.71:.88;
                e.setLocalScale(size*(i===0?portion:1),size*(i===0?1:portion),size*(i===1?portion:1));
                if(i!==0)e.translateLocal(0,-(1-portion)*.086,0);
                if(handoff>0){
                    const a=handoff*handoff*(3-2*handoff);
                    const [x,y,z]=seller.at(.21,1.405+.22*sin(PI*a),.38+(1-a)*.49);
                    const end=e.getPosition();
                    e.setPosition(x*a+end.x*(1-a),y*a+end.y*(1-a),z*a+end.z*(1-a));
                    hand.translateLocal(0,-.51*a,0);
                }
            }
        },
        destroy(){clear();for(const {e,hand} of held){e.destroy();hand.destroy();}}
    };

}
