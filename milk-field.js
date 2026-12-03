import {Texture} from "playcanvas";
import {milkX} from "./spilled-milk.js";

// Original painted outfield, in the same warm ink colours as the midway signs.
export function dressMilkField(app,world,group,solid,finish){
    const root=group(world,"Udder Field ballpark");
    root.setLocalPosition(milkX,0,0);
    const canvas=document.createElement("canvas");
    canvas.width=1536;canvas.height=600;
    const c=canvas.getContext("2d");
    function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h);}
    function oval(color,x,y,rx,ry){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}
    function poly(color,points){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
    function line(color,width,points){c.strokeStyle=color;c.lineWidth=width;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
    rect("#91bcc0",0,0,1536,600);
    oval("#f3d28a",354,108,51,51);
    for(const [x,y] of [[85,82],[650,110],[1010,65],[1420,105]]){
        oval("#efe2c3",x,y,74,11);oval("#efe2c3",x-20,y-9,32,15);oval("#efe2c3",x+15,y-13,27,20);
    }
    for(const [x,y] of [[-100,350],[360,330],[980,335],[1520,328]])oval("#6f9272",x,y,430,112);
    rect("#889e67",0,290,1536,310);
    // Gambrel barn and adjoining silo behind the left field fence.
    rect("#c4b59b",378,177,63,128);oval("#807c74",409,178,32,25);
    for(let i=0;i<5;i++)rect("#908b78",378,186+i*24,63,3);
    poly("#ac4a38",[[81,300],[81,196],[119,144],[178,119],[241,145],[277,199],[277,300]]);
    line("#594338",10,[[74,200],[114,140],[178,112],[246,140],[285,200]]);
    rect("#823c30",134,219,86,81);line("#f3d7ad",5,[[134,300],[134,220],[220,220],[220,300],[134,220]]);line("#f3d7ad",5,[[134,300],[220,220]]);
    rect("#f4d6a6",155,161,46,36);rect("#4e534a",161,166,34,26);
    for(let x=0;x<1536;x+=54)rect("#dcccaa",x,298,6,38);
    rect("#efe3c1",0,304,1536,5);rect("#efe3c1",0,318,1536,4);
    function cow(x,y,k){
        c.save();c.translate(x,y);c.scale(k,k);
        for(const dx of [-28,-15,19,31])rect("#443e35",dx,8,6,32);
        oval("#f4e6c9",0,0,44,23);oval("#363b36",-21,-5,14,15);oval("#363b36",13,6,12,13);
        oval("#f2e4c6",37,-12,17,16);oval("#363b36",28,-23,8,4);oval("#363b36",49,-25,8,4);
        oval("#c79079",47,-6,12,7);oval("#363b36",43,-15,2,2);line("#443e35",3,[[-40,-5],[-49,11],[-47,21]]);c.restore();
    }
    cow(1135,265,.85);cow(1260,279,.66);cow(1362,260,.77);
    for(let i=0;i<7;i++)poly(i%2?"#719263":"#789a65",[[0,346+i*37],[1536,346+i*37],[1536,383+i*37],[0,383+i*37]]);
    const diamond=[[768,563],[995,449],[768,370],[541,449]];
    poly("#bd8059",diamond);poly("#799263",[[768,531],[928,449],[768,392],[607,449]]);
    line("#f7e4b7",3,[[316,333],[768,563],[1220,333]]);
    for(const [x,y] of diamond)poly("#fff0c9",[[x,y-4],[x+9,y],[x,y+5],[x-9,y]]);
    oval("#bc835e",768,452,24,8);rect("#f0dfb3",761,450,14,3);
    for(let x=0;x<1536;x+=96){rect("rgba(60,43,32,.16)",x,0,2,600);rect("rgba(255,247,218,.16)",x+2,0,1,600);}
    const texture=new Texture(app.graphicsDevice,{name:"Udder Field hand-painted fence",srgb:true,mipmaps:true});texture.setSource(canvas);
    const paint=finish("Painted outfield boards","#ffffff",.18);paint.diffuseMap=texture;paint.update();
    solid(root,"Farm league outfield mural","box",paint,[0,1.99,-7.27],[9.54,3.68,.07]);
    const tin=finish("Galvanized churns","#92aaa6",.67),red=finish("Barn red bands","#a74132");
    for(const side of [-1,1]){
        const churn=group(root,"Dairy milk can");churn.setLocalPosition(side*2.75,0,-4.4);
        solid(churn,"Can","cylinder",tin,[0,.55,0],[.58,.84,.58]);
        solid(churn,"Shoulder","sphere",tin,[0,.96,0],[.58,.25,.58]);
        solid(churn,"Lid","cylinder",red,[0,1.10,0],[.38,.08,.38]);
        for(const y of [.24,.82])solid(churn,"Rolled hoop","cylinder",tin,[0,y,0],[.60,.046,.60]);
    }
    return ()=>{root.destroy();texture.destroy();paint.destroy();tin.destroy();red.destroy();};
}
