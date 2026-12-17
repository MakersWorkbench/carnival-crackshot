import { Texture } from "playcanvas";

// Split-flap round clock (M:SS) over the balloon board. Each digit is a fixed
// top and bottom half card plus two leaves that fall forward on a change.
// opts (all optional): at, the clock centre local to parent (default over the balloon board); scale;
// housing, the enamel colour behind the cards; name, the entity name; digits, a plain counter of that many
// cards (no colon) instead of M:SS, so show(n) flips to the number n.
export function mountFlipClock(app, parent, group, solid, finish, brass, opts = {}) {
    const textures=[], materials=[];
    const W=128, H=80;
    function half(ch,top){
        const sheet=document.createElement("canvas");sheet.width=W;sheet.height=H;
        const c=sheet.getContext("2d");
        const shade=c.createLinearGradient(0,0,0,H);
        shade.addColorStop(0,top?"#2a2c33":"#1d1f25");shade.addColorStop(1,top?"#1f2127":"#25272e");
        c.fillStyle=shade;c.fillRect(0,0,W,H);
        c.fillStyle="#f4ead2";c.font="bold 138px Georgia";c.textAlign="center";c.textBaseline="middle";
        c.fillText(ch,W/2,top?H+6:6);
        // The split line between the halves.
        c.fillStyle="#08090b";c.fillRect(0,top?H-3:0,W,3);
        const texture=new Texture(app.graphicsDevice,{name:"Flip card "+ch+(top?" top":" bottom"),mipmaps:true,srgb:true});
        texture.setSource(sheet);textures.push(texture);
        const mat=finish("Flip card "+ch,"#ffffff",.5);
        mat.diffuseMap=mat.emissiveMap=texture;mat.emissive.set(.55,.55,.55);mat.cull=0;mat.update();
        materials.push(mat);return mat;
    }
    const tops=[...Array(10).keys()].map(d=>half(String(d),true));
    const bottoms=[...Array(10).keys()].map(d=>half(String(d),false));

    const clock=group(parent,opts.name??"Round clock");
    clock.setLocalPosition(...(opts.at??[0,4.6,-7.0]));
    if(opts.scale)clock.setLocalScale(opts.scale,opts.scale,opts.scale);
    const housing=finish("Clock housing enamel",opts.housing??"#1a3f78",.55);materials.push(housing);
    const pin=finish("Clock colon lamp","#000000",.2);pin.emissive.set(1,.72,.38);pin.emissiveIntensity=2.2;pin.update();materials.push(pin);
    const counter=opts.digits??0;
    const width=counter?counter*.36+.14:1.5;
    solid(clock,"Gilt clock bezel","box",brass,[0,0,-.02],[width+.12,.6,.12]);
    solid(clock,"Clock housing","box",housing,[0,0,.02],[width,.5,.1]);
    const cardW=.3, cardH=.4;
    const plane=(p,name,mat,y)=>{const e=solid(p,name,"plane",mat,[0,y,0],[cardW,1,cardH/2]);e.setLocalEulerAngles(90,0,0);return e;};
    const slots=counter?[...Array(counter).keys()].map(i=>(i-(counter-1)/2)*.36):[-.5,-.12,.22,.56];    // clock: minute, colon, tens, ones
    if(!counter)for(const y of [.07,-.07])solid(clock,"Colon lamp","sphere",pin,[slots[1]+.02,y,.08],[.045,.045,.03]);
    const digits=(counter?[...slots.keys()]:[0,2,3]).map(i=>{
        const d=group(clock,"Flip digit "+i);d.setLocalPosition(slots[i],0,.075);
        solid(d,"Card slot","box",housing,[0,0,-.006],[cardW+.03,cardH+.03,.004]);
        const top=plane(d,"Top card",tops[0],cardH/4), bottom=plane(d,"Bottom card",bottoms[0],-cardH/4);
        const topHinge=group(d,"Top leaf hinge"), bottomHinge=group(d,"Bottom leaf hinge");
        topHinge.setLocalPosition(0,0,.006);bottomHinge.setLocalPosition(0,0,.006);
        const topLeaf=plane(topHinge,"Falling top leaf",tops[0],cardH/4), bottomLeaf=plane(bottomHinge,"Falling bottom leaf",bottoms[0],-cardH/4);
        topHinge.enabled=bottomHinge.enabled=false;
        return {value:0,next:0,t:1,top,bottom,topHinge,bottomHinge,topLeaf,bottomLeaf};
    });
    const skin=(e,m)=>{e.render.meshInstances[0].material=m;};
    function show(seconds){
        let want;
        if(counter){
            const n=Math.max(0,Math.min(10**counter-1,Math.round(seconds)));
            want=[...String(n).padStart(counter,"0")].map(Number);
        }else{
            const s=Math.max(0,Math.min(599,Math.ceil(seconds)));
            want=[Math.floor(s/60),Math.floor(s%60/10),s%10];
        }
        digits.forEach((d,i)=>{
            if(want[i]===d.next)return;
            if(d.t<1)d.value=d.next;              // a new change finishes the old flip at once
            d.next=want[i];d.t=0;
            skin(d.top,tops[d.next]);skin(d.topLeaf,tops[d.value]);
            skin(d.bottomLeaf,bottoms[d.next]);skin(d.bottom,bottoms[d.value]);
            d.topHinge.enabled=true;d.topHinge.setLocalEulerAngles(0,0,0);d.bottomHinge.enabled=false;
        });
    }
    const flipSeconds=.24;
    function tick(dt){
        for(const d of digits){
            if(d.t>=1)continue;
            d.t=Math.min(1,d.t+dt/flipSeconds);
            if(d.t<.5){d.topHinge.setLocalEulerAngles(180*d.t,0,0);}
            else{
                d.topHinge.enabled=false;d.bottomHinge.enabled=true;
                d.bottomHinge.setLocalEulerAngles(-90+180*(d.t-.5),0,0);
            }
            if(d.t>=1){d.value=d.next;skin(d.bottom,bottoms[d.value]);d.bottomHinge.enabled=false;}
        }
    }
    show(counter?0:60);for(const d of digits){d.t=1;d.value=d.next;d.topHinge.enabled=d.bottomHinge.enabled=false;skin(d.bottom,bottoms[d.value]);}
    return {show,tick,destroy(){clock.destroy();materials.forEach(m=>m.destroy());textures.forEach(t=>t.destroy());}};
}
