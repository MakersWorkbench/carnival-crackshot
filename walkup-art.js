import {Texture} from "playcanvas";
import {runner,brushes} from "./shop-paint.js";
import {shownGames} from "./stats.mjs";
import {entrances,stairs} from "./walkup-layout.mjs";

// Single-colour woven badges. Work in the runner's 216-pixel medallion.
export function badge(id,c,thread,ink){
    const {oval,patch}=brushes(c,0);
    const dot=(x,y,r,color=thread)=>oval(color,x,y,r,r);
    const stroke=(points,width=8,color=thread)=>{
        c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
        c.strokeStyle=color;c.lineWidth=width;c.stroke();
    };
    const arc=(x,y,r,a,b,width=7,color=thread)=>{
        c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,a,b);c.stroke();
    };
    const ring=(x,y,r,t,color=thread)=>arc(x,y,r,0,Math.PI*2,t,color);
    const sides=fn=>{for(const sign of [-1,1]){c.save();c.scale(sign,1);fn();c.restore();}};
    c.save();c.lineCap="round";c.lineJoin="round";
    switch(id){
        case "fish":
            patch(thread,-30,0,-85,-48,-85,48);
            oval(thread,13,0,64,44);dot(48,-9,8,ink);
            arc(-26,0,51,-.9,.9,6,ink);break;
        case "bottle":
            patch(thread,-16,-76,16,-76,16,-42,31,-16,31,73,-31,73,-31,-16,-16,-42);
            stroke([[-19,-76],[19,-76]],8);
            oval(ink,0,21,26,20);stroke([[-14,21],[14,21]],5);break;
        case "mallard":
            oval(thread,-14,21,62,33);dot(33,-25,28);
            patch(thread,10,17,14,-32,51,-16,56,20);
            patch(thread,54,-33,86,-19,54,-14);patch(thread,-49,18,-82,-9,-68,37);
            dot(40,-32,5,ink);oval(ink,-21,20,30,12);
            stroke([[-57,68],[-27,64],[0,69],[30,64],[53,68]],6);break;
        case "paper":{
            const star=[];for(let i=0;i<10;i++){
                const r=i%2?38:83;star.push(Math.sin(i*Math.PI/5)*r,-Math.cos(i*Math.PI/5)*r);
            }
            patch(thread,...star);ring(0,0,90,4);dot(0,0,14,ink);break;
        }
        case "darts":
            for(const x of [-44,44,0]){
                const y=x?-4:-44;stroke([[x,y+25],[x*.7,54],[0,81]],4);
                oval(thread,x,y,29,37);arc(x,y,20,3.53,4.46,5,ink);
            }break;
        case "derby":
            sides(()=>{
                stroke([[11,-23],[17,-58],[39,-74]],4);
                stroke([[15,-4],[43,1],[55,-18]],10);
                oval(thread,56,-31,22,29);patch(ink,47,-67,68,-67,55,-30);
                for(let j=0;j<3;j++)stroke([[14,4+j*13],[36,13+j*12],[45,22+j*12]],5);
                oval(thread,11,64,14,15);
            });
            oval(thread,0,10,23,43);dot(-9,-19,4,ink);dot(9,-19,4,ink);
            for(const y of [11,25,39])stroke([[-18,y],[18,y]],4,ink);break;
        case "milk":
            patch(thread,-22,-63,22,-63,22,-35,41,-9,41,68,-41,68,-41,-9,-22,-35);
            stroke([[-24,-73],[24,-73]],9);dot(0,27,19,ink);patch(ink,-18,22,0,-5,18,22);break;
        case "basket":
            arc(0,0,54,Math.PI,2*Math.PI,10);
            patch(thread,-70,-9,70,-9,52,57,-52,57);
            for(let x=-42;x<=42;x+=21)stroke([[x,3],[.8*x,45]],6,ink);
            stroke([[-75,-17],[75,-17]],11);break;
        case "peg":
            ring(-26,-9,48,13);ring(26,9,48,13);
            stroke([[-30,72],[30,72]],7);break;
        case "critter":
            for(let j=0;j<3;j++){
                let x=(j-1)*51,y=j===1?-74:-34;
                for(let i=0;i<3;i++){const t=y+i*20,r=25+i*6;patch(thread,x,t,x-r,t+42,x+r,t+42);}
                stroke([[x,y+70],[x,y+96]],9);
            }break;
        case "ski":
            for(let i=0;i<6;i++){
                c.rotate(Math.PI/3);stroke([[0,0],[0,-82]],9);
                stroke([[-20,-58],[0,-39],[20,-58]],7);
            }break;
        case "hoops":
            c.rotate(-.42);dot(0,0,75);
            stroke([[0,-72],[0,72]],7,ink);stroke([[-72,0],[72,0]],7,ink);
            sides(()=>arc(91,0,56,1.82,4.46,7,ink));break;
        case "beaver": case "frogbog":{
            const frog=id==="frogbog";
            sides(()=>{dot(42,-38,25);dot(42,-38,14,ink);});
            oval(thread,0,9,72,51);
            sides(()=>dot(frog?41:27,frog?-38:-9,frog?7:8,frog?thread:ink));
            if(frog)arc(0,-16,49,.69,2.45,7,ink);
            else{
                oval(ink,0,9,17,12);oval(ink,0,43,30,21);
                sides(()=>{c.fillStyle=thread;c.fillRect(2,29,15,28);});
            }break;
        }
        case "football":
            c.rotate(-.52);oval(thread,0,0,83,46);stroke([[-31,0],[31,0]],6,ink);
            for(let x=-24;x<=24;x+=12)stroke([[x,-11],[x,11]],5,ink);
            sides(()=>stroke([[51,-35],[51,35]],7,ink));break;
        case "targetdarts":
            ring(-13,14,61,7);ring(-13,14,36,7);dot(-13,14,12);
            stroke([[-13,14],[60,-59]],9);patch(thread,29,-29,34,-60,61,-83,61,-59,83,-59,58,-30);break;
        case "axemarks":
            c.rotate(.46);stroke([[0,-66],[0,77]],14);
            patch(thread,-48,-55,31,-55,63,-76,72,-15,59,2,28,-22,-48,-22);break;
        case "soccerpunch":
            dot(0,0,75);
            for(let j=0;j<5;j++){
                c.rotate(2*Math.PI/5);
                patch(ink,0,-31,30,-9,18,25,-18,25,-30,-9);
                stroke([[0,-28],[0,-56]],5,ink);patch(ink,-22,-75,22,-75,13,-53,-13,-53);
            }break;
        case "luckyducks":
            oval(thread,-6,23,66,40);dot(35,-26,32);dot(42,-32,6,ink);
            patch(thread,60,-29,89,-17,57,-10);oval(ink,-16,25,32,13);break;
        case "onpoint":
            ring(0,0,74,12);ring(0,0,45,11);dot(0,0,16);stroke([[0,0],[70,-70]],9);break;
        case "duckpin":
            for(let x of [-42,42,0]){
                c.save();c.translate(x,x?3:-14);c.scale(x?.75:1,x?.75:1);
                oval(thread,0,30,24,44);dot(0,-41,16);stroke([[0,-35],[0,6]],20);
                stroke([[-10,-18],[10,-18]],7,ink);c.restore();
            }break;
        case "dunk": ring(0,0,72,10);ring(0,0,44,8);dot(0,0,21,thread);break;
        case "bingo":
            for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)dot(i*30,j*30,12,i===j?ink:thread);
            stroke([[-60,-60],[60,60]],5,thread);break;
        case "broadside":
            ring(0,-58,18,9);stroke([[0,-38],[0,67]],11);
            stroke([[-38,-25],[38,-25]],10);arc(0,0,66,.22,Math.PI-.22,10);
            sides(()=>patch(thread,75,-5,42,19,74,34));break;
        default:throw Error("Missing walk-up badge for "+id);
    }
    c.restore();
}
function riser(c,id,row){
    const sea=id==="fish",paint=sea?["#12465c","#185f76"]:["#852b21","#ac4126"];
    const {oval,patch,wear}=brushes(c,76+row);
    const cream="#ffe4a3",gold=sea?"#6fc7bc":"#efa64a";
    c.fillStyle=paint[row%2];c.fillRect(0,0,2048,64);
    for(const y of [3,57]){c.fillStyle=gold;c.fillRect(0,y,2048,4);}
    for(let i=0;i<16;i++){
        c.save();c.translate(64+128*i,32);c.scale(1,1.8);
        if(sea){
            if(row%2)c.scale(-1,1);
            oval(cream,3,0,23,8);patch(cream,-17,0,-34,-9,-34,9);
            oval(paint[row%2],15,-1,3,2);
            for(let j=0;j<3;j++)oval(gold,33+j*9,3-j*4,3+j,1.6+j*.4);
        }else{
            for(const x of [-39,39]){patch(gold,x-19,0,x,-8,x+19,0,x,8);oval(paint[row%2],x,0,6,3);}
            patch(cream,-5,-11,5,-11,5,-5,11,0,11,11,-11,11,-11,0,-5,-5);
            oval(paint[row%2],0,5,6,3);
        }
        c.restore();
    }
    wear(2048,64);
}
export function mountWalkups(app,world,group,solid,finish){
    const root=group(world,"Midway entry textiles and painted steps"),resources=[];
    function panel(name,w,h,draw,position,size,rx,ry,glow=.23){
        const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
        draw(canvas.getContext("2d"));
        const tex=new Texture(app.graphicsDevice,{name,srgb:true,anisotropy:8});tex.setSource(canvas);
        const m=finish(name,"#ffffff",.17);
        m.diffuseMap=m.emissiveMap=tex;m.emissive.set(glow,glow,glow);m.update();
        resources.push(m,tex);
        solid(root,name,"box",m,position,size).setLocalEulerAngles(rx,ry,0);
    }
    for(const id of shownGames()){
        if(entrances[id]){
            const {x,z,width,depth,yaw,colors}=entrances[id];
            for(const shift of id==="onpoint"?[-5.2,0,5.2]:[0])panel(id+" runner",768,360,c=>{
                c.scale(.75,.75);runner(id,c,1024,480,colors,badge);
            },[x+shift,.001,z],[width,depth,.024],-90,yaw);
        }else if(stairs[id]){
            const {steps,rise,tread,front,landingDepth,width,x}=stairs[id];
            for(let row=0;row<steps;row++){
                const z=21.5-front-landingDepth-(steps-1-row)*tread;
                panel(id+" painted riser "+row,2048,64,c=>riser(c,id,row),
                    [x,row*rise+(rise-.035)/2,z-.003],[width-.036,rise-.042,.004],0,180,.53);
            }
        }
    }
    return ()=>{root.destroy();resources.forEach(r=>r.destroy());};
}
