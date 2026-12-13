import {Asset,Color,Vec3,VertexIterator} from "playcanvas";
import url from "./models/dunk.glb?url";

// Row one is baked into the same mesh as the avenue. Keep the ground,
// perimeter and overhead strings anchored. The baked Corn Dogs bay retires.
export function shiftNorth(midway,dx){
    // The tent roof is part of the separate skyline mesh.
    const seen=new Set();
    for(const r of midway.findByName("Midway skyline surfaces").findComponents("render")){
        for(const {mesh} of r.meshInstances){
            const vb=mesh.vertexBuffer;
            if(seen.has(vb))continue;
            seen.add(vb);
            const it=new VertexIterator(vb),p=[];
            it.readData("POSITION",p);
            for(let i=0;i<p.length;i+=3){
                if(p[i]>30.5&&p[i]<37&&p[i+2]>-.4&&p[i+2]<4.4&&p[i+1]<8)p[i+1]-=20;
            }
            it.writeData("POSITION",p,vb.numVertices);it.end();
        }
    }
    for(const r of midway.findByName("Gallery and boardwalk surfaces").findComponents("render")){
        for(const mi of r.meshInstances){
            const vb=mi.mesh.vertexBuffer;
            if(seen.has(vb)||/grass|Straw-strewn|Bale twine|festoon/i.test(mi.material.name))continue;
            seen.add(vb);
            const it=new VertexIterator(vb),p=[];
            it.readData("POSITION",p);
            for(let i=0;i<p.length;i+=3){
                const x=p[i]-3.71,z=p[i+1]-2.05,y=1.14-p[i+2];
                // The prize case casks share their walnut with the fixed deck below grade.
                if(y<-.008 && mi.material.name.startsWith("Walnut board"))continue;
                if(z>6||z< -9.5||x< -31.6||x>37.1||y>8.8)continue;
                if(x>30.5 && z> -1.5)p[i+2]+=20;
                else p[i]+=dx;
            }
            it.writeData("POSITION",p,vb.numVertices);it.end();
            mi.mesh.aabb.halfExtents.x+=Math.abs(dx);
        }
    }
}

const clamp=v=>Math.min(1,Math.max(0,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
export function mountDunk(app,world,group,solid,finish,fetchModel,audio){
    const x=31.5,root=group(world,"Dunk Unk"),lanes=[],eye=new Vec3(),look=new Vec3();
    root.setPosition(x,0,0);
    const asset=new Asset("Dunk Unk","container");
    let lane=1,state="idle",hits=0,thrown=0,stroke=null,shot=null,feedback="",counter,house,ball;
    // Metres. The seat top is 2.337 high with 1.478 clear above it.
    // The replacement adult should have its local origin at the seated pelvis.
    const tankZ=-6.096, faceZ=tankZ+.14, centreY=2.22, band=.034;
    const line=5.45, step=1.524, bay=i=>(i-1)*3.68;
    const top=solid(root,"Polished walnut slab","box",finish("Walnut edge","#68321d"),[0,.84,3.34],[11.405,.111,1.135]);
    function matchCounter(m){
        counter=m;top.render.meshInstances[0].material=m;
        for(const r of house?.findComponents("render")||[])for(const mi of r.meshInstances)
            if(mi.material.name==="Dunk hardwood")mi.visible=false;
    }
    function view(n){
        eye.set(x+bay(lane),1.74,line+n*step);
        look.set(eye.x,2.14,tankZ);
    }
    view(0);
    function pose(l,drop=0,tip=0,push=0){
        l.seat.setLocalEulerAngles(88*tip,0,0);
        l.unk.setLocalPosition(0,2.35-drop*1.77,.12*drop);
        l.unk.setLocalEulerAngles(-13*drop,0,9*drop);
        l.target.setLocalPosition(1.78,centreY,.07-push*.15);
        l.latch.setLocalPosition(.53,2.21,-.4-tip*.27);
    }
    const foam=finish("Frozen spray","#9bfaff",.85);
    const drops=Array.from({length:30},()=>{const e=solid(root,"Spray","sphere",foam,[0,0,0],[.06,.13,.06]);e.enabled=false;return e});
    const loaded=fetchModel(url).then(src=>new Promise((resolve,reject)=>{
        asset.file={url:src,filename:"dunk.glb"};
        asset.once("error",reject);
        asset.once("load",()=>{
            try{
                const model=asset.resource.instantiateRenderEntity();
                function take(n,parent){
                    const e=model.findByName(n).clone();parent.addChild(e);return e;
                }
                house=take("House",root);
                if(counter)matchCounter(counter);
                ball=take("Ball",root);ball.enabled=false;
                for(let i=0;i<3;i++){
                    const station=group(root,"Bath "+(i+1));
                    station.setLocalPosition(bay(i)-.76,0,tankZ);
                    take("Tank",station);
                    const l={seat:take("Seat",station),unk:take("Unk",station),target:take("Target",station),
                        latch:solid(station,"Sliding catch","box",foam,[0,0,0],[.12,.08,.35])};
                    l.seat.setLocalPosition(0,2.29,-.62);
                    l.rack=Array.from({length:3},(_,j)=>{
                        const e=take("Ball",station);e.setLocalPosition(1.43+j*.11,.94,3.24-tankZ);return e;
                    });
                    lanes.push(l);pose(l);
                    const light=group(station,"Ring light");
                    light.setLocalPosition(.55,3.46,2);
                    light.addComponent("light",{type:"omni",range:5.3,intensity:1.75,color:new Color(1,.83,.69)});
                }
                model.destroy();resolve();
            }catch(e){reject(e)}
        });
        app.assets.add(asset);app.assets.load(asset);
    }));
    function reset(){
        stroke=shot=null;hits=thrown=0;feedback="";
        if(ball)ball.enabled=false;
        for(const l of lanes){pose(l);for(const e of l.rack)e.enabled=true}
        for(const e of drops)e.enabled=false;
        view(0);
    }
    const ideal=()=>.72+.055*hits;
    function moveStroke(y,time,cx){
        if(!stroke)return;
        const s=stroke;
        s.dy=Math.max(0,s.y-y);s.dx=cx-s.x;
        s.wobble=Math.max(s.wobble,Math.abs(s.dx));
        s.power=clamp(2.65*s.dy+.14*Math.min(1,1000*s.dy/Math.max(1,time-s.t)));
    }
    function release(origin,aim,ads,time){
        if(!stroke)return;
        const s=stroke;stroke=null;
        const dz=origin.z-faceZ,scale=dz/(origin.z-aim.z);
        const error=s.power-ideal(),toss= Math.max(0,s.wobble-.024);
        const end=new Vec3(origin.x+(aim.x-origin.x)*scale+dz*(s.dx*.97+Math.sign(s.dx||1)*toss),
            origin.y+(aim.y-origin.y)*scale+error*dz*.15,faceZ);
        const off=Math.hypot(end.x-(x+bay(lane)+1.02),end.y-centreY);
        const hit=off<=.076 && Math.abs(error)<=band+1e-6 && s.wobble<.022;
        const from=origin.clone();from.y-=.27;from.z-=.68;from.x+=.28;
        shot={from,end,hit,off,error,t:0,flight:dz/(10+8*s.power)};
        lanes[lane].rack[2-thrown++].enabled=false;
        feedback="";audio.sfx("throw");ball.enabled=true;ball.setPosition(from);
    }
    function tick(dt){
        if(!shot)return;
        const l=lanes[lane],a=shot;
        a.t+=dt;
        const t=a.t-a.flight;
        if(t<0){
            const u=a.t/a.flight,p=new Vec3().lerp(a.from,a.end,u);
            p.y+=.95*u*(1-u);
            ball.setPosition(p);ball.rotateLocal(720*dt,0,0);return;
        }
        if(!a.resolved){
            a.resolved=true;ball.enabled=false;
            audio.sfx(a.off<.2?"tinDuck":"bbMiss");
            if(a.hit){hits++;feedback="Dunk!  +100";audio.sfx("comboPing",{streak:hits})}
            else feedback=a.off>.19?"Miss":a.off>.076?"Hit the red centre":a.error < -band?"Too soft to trip":a.error>band?"Released too late":"Push straighter";
        }
        if(a.hit){
            const drop=smooth((t-.09)/.48)*(1-smooth((t-1.35)/.56));
            pose(l,drop,smooth(t/.2)*(1-smooth((t-1.68)/.33)),1-smooth(t/.45));
            if(t>.34&&!a.wet){a.wet=true;audio.sfx("splashHit");audio.sfx("splashHit",{delay:.12})}
            drops.forEach((e,i)=>{
                const u=(t-.34-i%5*.024)/.81,r=.17+u*.79;
                e.enabled=u>0&&u<1;
                if(e.enabled)e.setLocalPosition(bay(lane)-.76+r*Math.cos(i*2.4),1.75+(3+i%7*.67)*u*(1-u),tankZ+r*Math.sin(i*2.4));
            });
            view(hits-1+smooth((t-1.08)/.94));
        }else pose(l,0,0,a.off<.19?.43*Math.sin(Math.PI*clamp(t/.32)):0);
        if(t>(a.hit?2.1:.68)){
            pose(l);shot=null;
            if(thrown===3)state="results";
        }
    }
    return {id:"dunk",title:"Dunk Unk",x,loaded,eye,look,matchCounter,stroke:true,lockStrokeAim:true,noZoom:true,
        get fov(){return 42},get counterZ(){return line},get standX(){return x+bay(lane)},
        pick(px){lane=Math.max(0,Math.min(2,Math.round((px-x)/3.68)+1));view(0)},
        stationName(px){return "Dunk Unk · "+(px<x-1.84?"Left":px>x+1.84?"Right":"Centre")},
        start(){reset();state="playing"},leave(){reset();state="idle"},
        charge(y,t,cx){if(state==="playing"&&!shot&&!stroke)stroke={y,t,x:cx,power:0,wobble:0,dx:0,dy:0}},
        cancelCharge(){stroke=null},moveStroke,release,tick,
        get state(){return state},get charging(){return !!stroke},get power(){return stroke?.power||0},
        get green(){return [ideal()-band,ideal()+band]},
        get powerLabel(){return shot?feedback||"In flight":!stroke?"Hold LMB and push up":stroke.wobble>=.022?"Keep straight":Math.abs(stroke.power-ideal())<=band+1e-6?"Release!":stroke.power>ideal()?"Too hard":"Push up"},
        get hud(){return (3-thrown)+" balls left   ·   "+hits+(hits===1?" dunk":" dunks")+"   ·   "+(hits*5)+" ft back   ·   "+feedback},
        get stats(){return {score:100*hits,stats:{hits,thrown}}},get result(){return hits+" / 3 dunks"},
        destroy(){root.destroy();app.assets.remove(asset);asset.unload();foam.destroy()}
    };
}

