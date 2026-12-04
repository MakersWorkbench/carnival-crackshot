import {Texture} from "playcanvas";
import {milkX} from "./spilled-milk.js";

// Original painted outfield, in the same warm ink colours as the midway signs.
export function dressMilkField(app,world,group,solid,finish){
    const root=group(world,"Udder Field ballpark");
    root.setLocalPosition(milkX,0,0);
    const canvas=document.createElement("canvas");
    canvas.width=2048;canvas.height=800;
    const c=canvas.getContext("2d");
    c.scale(2048/1536,800/600);        // the painting below is laid out on a 1536 x 600 sheet
    let seed=20261203;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
    function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h);}
    function oval(color,x,y,rx,ry){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}
    function poly(color,points){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
    function line(color,width,points){c.strokeStyle=color;c.lineWidth=width;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
    function vgrad(y0,y1,stops,x=0,w=1536){const g=c.createLinearGradient(0,y0,0,y1);stops.forEach(([t,col])=>g.addColorStop(t,col));c.fillStyle=g;c.fillRect(x,y0,w,y1-y0);}
    function glow(x,y,r,inner,outer){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,inner);g.addColorStop(1,outer);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);}
    function label(text,x,y,size,color,weight="bold"){c.font=weight+" "+size+"px Georgia, serif";c.textAlign="center";c.textBaseline="middle";c.fillStyle=color;c.fillText(text,x,y);}

    // Late-afternoon sky with a warm horizon, a low sun and soft layered clouds.
    vgrad(0,300,[[0,"#6aa0c0"],[.55,"#a5c9cc"],[.85,"#f1d9a4"],[1,"#f7dcae"]]);
    glow(354,112,210,"rgba(255,236,170,.9)","rgba(255,236,170,0)");
    oval("#fbe3a0",354,108,46,46);oval("#fff4cf",354,108,34,34);
    for(const [x,y,k] of [[95,78,1],[650,112,1.1],[1015,60,.9],[1430,98,1.05],[1250,150,.7]]){
        for(const [dx,dy,rx,ry,col] of [[0,6,92,12,"rgba(196,178,160,.55)"],[0,0,84,13,"#f2e8d0"],[-26,-9,36,17,"#f8f0dc"],[20,-14,31,21,"#fbf4e2"],[52,-4,26,12,"#f4ead2"]])oval(col,x+dx*k,y+dy*k,rx*k,ry*k);
    }
    // A long-hit ball arcs across the sky, with a dotted trail.
    for(let i=0;i<22;i++){const t=i/22;oval("rgba(255,250,235,"+(.15+.5*t)+")",1060+t*270,150-Math.sin(t*Math.PI*.9)*110+t*40,2+t*3,2+t*3);}
    oval("#fffaf0",1340,92,10,10);line("#c44a38",1.6,[[1334,86],[1337,92],[1334,98]]);line("#c44a38",1.6,[[1346,86],[1343,92],[1346,98]]);
    // Hills fading into the haze.
    for(const [x,y,rx,ry,col] of [[-100,355,440,125,"#7d9d8c"],[360,338,420,105,"#7a9a82"],[980,343,430,108,"#7a9a80"],[1520,336,430,100,"#82a085"]])oval(col,x,y,rx,ry);
    vgrad(250,330,[[0,"rgba(247,220,174,0)"],[1,"rgba(247,220,174,.55)"]]);

    // Light towers and a grandstand with a crowd, a scoreboard and pennants.
    for(const tx of [150,1390]){rect("#59615a",tx-3,150,6,170);rect("#3f463f",tx-26,142,52,34);
        for(let r=0;r<2;r++)for(let q=0;q<5;q++){oval("#fff3bb",tx-20+q*10,148+r*12,3.4,3.4);}
        glow(tx,160,60,"rgba(255,244,190,.5)","rgba(255,244,190,0)");}
    poly("#6e3d30",[[455,236],[1081,236],[1105,300],[431,300]]);
    for(let row=0;row<5;row++){
        const y=246+row*10,x0=466-row*4,x1=1070+row*4;
        rect(row%2?"#8a5240":"#7d493a",x0,y-4,x1-x0,9);
        for(let x=x0+4;x<x1;x+=7){const col=["#e7c58a","#cf5b43","#f1e5c4","#4f7a8c","#d89a3c","#8c4b72","#f0d3b0"][Math.floor(rnd()*7)];oval(col,x+rnd()*2,y-5+rnd()*3,2.5,3.4);}
    }
    for(let x=455;x<=1081;x+=52){line("#463028",2,[[x,236],[x-12+((x-768)>0?8:0),300]]);}
    // Scoreboard.
    rect("#2d3a33",668,196,200,70);rect("#c9a05a",664,192,208,5);rect("#c9a05a",664,262,208,5);
    rect("#142019",676,204,184,54);
    label("UDDER FIELD",768,220,19,"#f5d77a");
    for(let i=0;i<9;i++){rect("#25362d",706+i*16,234,13,18);label(String([0,1,0,3,0,2,0,1,"X"][i]),712.5+i*16,243,12,"#fff3bb");}
    // Pennants along the grandstand roof.
    for(let x=470;x<1070;x+=40){poly(["#c44a38","#f1e2bb","#2f6a58"][Math.floor(x/40)%3],[[x,230],[x+14,230],[x+7,246]]);}
    line("#3b2c25",2,[[455,230],[1081,230]]);

    // Barn and silo beyond left field, kept from the first painting.
    rect("#c4b59b",378,177,63,128);oval("#807c74",409,178,32,25);
    for(let i=0;i<5;i++)rect("#908b78",378,186+i*24,63,3);
    poly("#ac4a38",[[81,300],[81,196],[119,144],[178,119],[241,145],[277,199],[277,300]]);
    line("#594338",10,[[74,200],[114,140],[178,112],[246,140],[285,200]]);
    rect("#823c30",134,219,86,81);line("#f3d7ad",5,[[134,300],[134,220],[220,220],[220,300],[134,220]]);line("#f3d7ad",5,[[134,300],[220,220]]);
    rect("#f4d6a6",155,161,46,36);rect("#4e534a",161,166,34,26);

    // Padded outfield wall with painted advertisements.
    vgrad(298,340,[[0,"#2f6a56"],[1,"#1f4a3c"]]);
    rect("#f1e0b0",0,296,1536,5);rect("#d8b25a",0,300,1536,2);
    const ads=[["MILK",110,"#f1e2bb","#b13a32"],["DAIRY",330,"#2f5f78","#f5e6c0"],["MOO-VERS",1130,"#f1e2bb","#2f6a58"],["UDDER",1330,"#b13a32","#f5e6c0"],["GOT MILK?",580,"#d8a84a","#3b2c25"],["FRESH",950,"#f1e2bb","#b13a32"]];
    for(const [t,x,bg,fg] of ads){rect(bg,x-62,306,124,26);rect("rgba(0,0,0,.25)",x-62,328,124,4);label(t,x,319,t.length>6?13:16,fg);}
    for(let x=0;x<1536;x+=48){rect("rgba(0,0,0,.22)",x,300,2,40);}
    // Warning track, then mown grass in alternating stripes with brush marks.
    vgrad(340,362,[[0,"#b98a5f"],[1,"#a87a52"]]);
    for(let i=0;i<8;i++){const y=358+i*34;rect(i%2?"#6f9560":"#7aa468",0,y,1536,34);}
    vgrad(358,600,[[0,"rgba(255,248,200,.10)"],[1,"rgba(20,40,20,.28)"]]);
    for(let i=0;i<2600;i++){const x=rnd()*1536,y=360+rnd()*240;c.strokeStyle=rnd()<.5?"rgba(255,250,200,.10)":"rgba(30,60,30,.12)";c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x+rnd()*5-2,y-3-rnd()*6);c.stroke();}
    // Cows grazing in the outfield.
    function cow(x,y,k){
        c.save();c.translate(x,y);c.scale(k,k);
        oval("rgba(20,40,20,.28)",2,40,46,7);
        for(const dx of [-28,-15,19,31])rect("#443e35",dx,8,6,32);
        oval("#f4e6c9",0,0,44,23);oval("#363b36",-21,-5,14,15);oval("#363b36",13,6,12,13);
        oval("#f2e4c6",37,-12,17,16);oval("#363b36",28,-23,8,4);oval("#363b36",49,-25,8,4);
        oval("#c79079",47,-6,12,7);oval("#363b36",43,-15,2,2);line("#443e35",3,[[-40,-5],[-49,11],[-47,21]]);c.restore();
    }
    cow(1135,395,.85);cow(1260,412,.66);cow(1362,392,.77);cow(210,402,.7);
    // Infield: dirt, base paths, bases, a mound with its rubber, chalk lines and home plate.
    const diamond=[[768,578],[1040,452],[768,372],[496,452]];
    poly("#b98558",diamond);
    glow(768,470,170,"rgba(224,178,120,.55)","rgba(224,178,120,0)");
    poly("#7ba266",[[768,540],[954,452],[768,398],[582,452]]);
    line("#f7e9bf",3.5,[[200,360],[768,578],[1336,360]]);
    oval("#c6916a",768,462,34,12);oval("#d9aa80",768,459,26,8);rect("#f6e8c2",758,458,20,4);
    for(const [x,y] of [[1034,452],[768,376],[502,452]]){poly("rgba(40,24,12,.3)",[[x-10,y+4],[x+11,y+4],[x+8,y+9],[x-8,y+9]]);poly("#fff4d2",[[x,y-6],[x+11,y],[x,y+6],[x-11,y]]);}
    poly("#fff4d2",[[760,572],[776,572],[780,580],[768,588],[756,580]]);
    for(let i=0;i<4;i++)oval("rgba(120,80,50,.35)",730+rnd()*76,520+rnd()*50,6+rnd()*8,2+rnd()*3);

    // Painted-board grain, plank seams and a soft vignette.
    for(let i=0;i<5200;i++){c.fillStyle=rnd()<.5?"rgba(255,247,222,.07)":"rgba(52,36,26,.07)";c.fillRect(rnd()*1536,rnd()*600,1+rnd()*2.5,1+rnd()*1.5);}
    for(let x=0;x<1536;x+=96){rect("rgba(60,43,32,.18)",x,0,2,600);rect("rgba(255,247,218,.14)",x+2,0,1,600);}
    glow(768,300,980,"rgba(0,0,0,0)","rgba(40,24,16,.30)");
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
