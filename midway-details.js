import {Texture,Color} from "playcanvas";
import {brushes} from "./shop-paint.js";
import {FROG_X,PUB_X} from "./football-pass.mjs";

// The same painted badge identifies the shop from the avenue, on the A-board and on other booths' posters.
const games=[
    ["DINE & DASH",-40.5,"#a3212d","SMASH THE CHINA"],
    ["PICK ’N’ PIERCE",-30.2,"#185044","NUMBER KNOCKOUT"],
    ["BACKROAD PLINKING",-19.9,"#843020","SPIN THE SIGNS"],
    ["BOMBS AWAY",-9.6,"#404c32","TOSS THE BAGS"],
    ["FROG BOG",FROG_X,"#305637","LAND ON A LILY PAD"],
    ["DAPPER DARTS",PUB_X,"#104232","WILL J’S BREW PUB"],
    ["TOO TIRED",30.2,"#8f1d29","THROW A SPIRAL"],
    ["AXE MARKS THE SPOT",-39.9,"#154936","SEQUOIA LOGGING CAMP"],
    ["SOCCER PUNCH",-29.6,"#124166","BEAT THE KEEPER"],
    ["WHAT THE DUCK?",-19.3,"#922139","ROLL A STRIKE"],
    ["BROADSIDE",-9,"#133953","RULE THE WAVES"],
    ["LUCKY DUCKS",32.2,"#146056","FLYNN FARMS POND"],
    ["ON POINT",16.75,"#742137","TUCK’S TARGET RANGE"]
];
const hasBoard=i=>i!==4&&i!==6;
const boardX=i=>games[i][1]+(i===12?8.95:i>=7?4.02:-4.02);
export const signs=games.flatMap((_,i)=>hasBoard(i)?[[boardX(i),i>=7?56.72:43.32,.57]]:[]);

function badge(c,i){
    const {patch,oval}=brushes(c,43);
    const ink="#191f27",cream="#fff0bc",gold="#ffbd42",red="#d53628",white="#fff7e2",green="#8ac944";
    const circle=(color,x,y,r)=>oval(color,x,y,r,r);
    function poly(color,x,y,r,n,turn=0,inner=r){
        const pts=[];
        for(let j=0;j<n;j++){
            const a=turn+j*2*Math.PI/n,d=j%2?inner:r;
            pts.push(x+d*Math.sin(a),y-d*Math.cos(a));
        }
        patch(color,...pts);
    }
    function line(col,w,...pts){
        c.strokeStyle=col;c.lineWidth=w;c.lineCap="round";c.beginPath();c.moveTo(pts[0],pts[1]);
        for(let j=2;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);
        c.stroke();
    }
    c.save();
    if(i===3){
        poly(ink,0,0,254,24,0,162);poly(red,0,0,240,24,0,148);poly(gold,0,0,208,24,0,119);
        line(cream,14,46,-82,66,-149,99,-154,110,-130);
        poly(white,112,-124,48,12,0,17);
        patch(ink,-8,-93,21,-140,87,-101,60,-52);
        circle(ink,-15,18,122);circle("#344156",-18,13,107);
        oval(cream,-66,-39,26,17);
    }else{
        circle(ink,0,0,249);circle(gold,0,0,233);circle(ink,0,0,216);
        circle(games[i][2],0,0,204);
    }
    if(i===0){
        for(const [r,col] of [[178,white],[158,red],[148,white],[116,"#6595ac"],[107,cream]])circle(col,0,0,r);
        for(let j=0;j<12;j++)poly(red,133*Math.sin(j*.524),133*Math.cos(j*.524),10,4);
        patch(ink,-72,-171,-10,-65,-47,0,30,36,0,84,76,166,25,81,66,31,-13,-12,14,-70);
    }else if(i===1||i===5){
        for(const [r,col] of [[175,cream],[141,red],[102,cream],[64,red],[27,ink]])circle(col,0,0,r);
        line(ink,26,0,0,139,-133);line(gold,13,0,0,139,-133);
        patch("#43bdab",85,-87,97,-165,195,-188,166,-96);
        line(white,9,90,-90,187,-180);
    }else if(i===2){
        poly(cream,0,0,192,8,Math.PI/8);poly(red,0,0,175,8,Math.PI/8);
        c.textAlign="center";c.fillStyle=white;c.font="900 104px Arial";c.fillText("STOP",0,36,295);
    }else if(i===4){
        oval("#367946",0,111,182,63);
        for(const x of [-81,81]){
            circle(green,x,-75,73);circle(cream,x,-80,49);circle(ink,x,-72,27);circle(white,x-8,-86,9);
        }
        oval(green,0,32,158,97);oval(cream,0,65,109,60);
        c.beginPath();c.arc(0,-31,100,.62,2.52);c.strokeStyle=ink;c.lineWidth=14;c.stroke();
        for(const x of [-115,115])circle("#ed8146",x,19,18);
    }else if(i===6){
        circle("#7f4729",0,0,147);oval("#ae5428",0,0,176,103);
        line(white,16,-78,0,78,0);
        for(let j=-2;j<=2;j++)line(white,10,j*29,-22,j*29,22);
    }else if(i===7){
        for(const s of [-1,1]){
            c.save();c.scale(s,1);c.rotate(.65);
            line(ink,51,0,180,0,-171);line("#da8740",32,0,180,0,-171);
            patch(ink,-40,-164,40,-164,122,-186,127,-35,35,-66,-40,-66);
            patch("#8aa8ac",-32,-151,40,-151,112,-171,112,-51,35,-78,-32,-78);
            patch(white,85,-160,112,-171,112,-51,85,-60);c.restore();
        }
    }else if(i===8){
        circle(white,0,0,179);
        for(let j=0;j<5;j++){
            const a=j*2*Math.PI/5,x=Math.sin(a),y=-Math.cos(a);
            line(ink,9,0,0,150*x,150*y);poly(ink,141*x,141*y,44,5,a+Math.PI);
        }
        poly(ink,0,0,71,5);
    }else if(i===9){
        oval(gold,0,58,164,98);circle(gold,55,-61,91);circle(ink,87,-76,15);
        patch("#f17726",122,-55,194,-27,114,-6);oval("#ee8425",-46,55,85,41);
        for(let j=-1;j<=1;j++)line(cream,14,j*84-41,126,j*84,145,j*84+41,126);
    }else if(i===11){
        oval(gold,-14,49,135,84);circle(gold,58,-57,71);circle(ink,78,-74,14);
        patch("#f37231",117,-68,176,-40,107,-23);oval("#f88b27",-31,48,67,32);
    }else if(i===12){
        [cream,ink,"#4098bc",red,gold].forEach((col,j)=>circle(col,0,0,179-34*j));
    }else if(i===10){
        line(cream,24,0,-83,0,154);line(cream,24,-102,-48,102,-48);
        circle(cream,0,-123,53);circle(ink,0,-123,27);
        line(cream,27,-134,47,-95,112,0,161,95,112,134,47);
        for(const s of [-1,1])patch(gold,164*s,1,76*s,48,155*s,102);
    }
    c.restore();
}

function print(c,i,board){
    const [title,,color,call]=games[i],{wear,patch}=brushes(c,52+i);
    c.fillStyle="#ffdf96";c.fillRect(0,0,512,768);
    c.fillStyle=color;c.fillRect(14,14,484,740);
    for(let j=0;j<36;j++){
        const point=a=>[256+Math.sin(a)*340,354+Math.cos(a)*340];
        patch("#ffe69519",256,354,...point(j*.1745),...point(j*.1745+.077));
    }
    c.strokeStyle="#f8d994";c.lineWidth=4;c.strokeRect(26,26,460,716);
    c.textAlign="center";
    function text(str,y,h,col="#ffe9aa"){
        c.font="900 "+h+"px Georgia,serif";c.fillStyle=col;c.fillText(str,256,y,422);
    }
    text(board?"★  STEP RIGHT UP  ★":"★  ALSO ON MIDWAY 2  ★",84,35);
    text(title,176,86,"#fff5d5");
    c.save();c.translate(256,373);c.scale(.69,.69);badge(c,i);c.restore();
    c.fillStyle="#f6cd76";c.fillRect(0,568,512,88);text(call,628,51,"#302423");
    text(board?"PLAY  •  WIN  •  COLLECT":"CARNIVAL CRACKSHOT",714,32);
    wear(512,768);
}

export function mountDetails(app,world,group,solid,finish){
    const root=group(world,"Midway 2 sign shop");
    const oak=finish("Board frame","#68351b"),brass=finish("Aged edging","#ca9046"),resources=[oak,brass];
    function paint(name,width,height,draw,shine,cutout=false){
        const c=document.createElement("canvas");c.width=width;c.height=height;draw(c.getContext("2d"));
        const tex=new Texture(app.graphicsDevice,{name,srgb:true,anisotropy:8});tex.setSource(c);
        const m=finish(name,"#ffffff",.1);
        m.diffuseMap=m.emissiveMap=tex;m.emissive.set(shine,shine,shine);
        if(cutout){m.opacityMap=tex;m.opacityMapChannel="a";m.alphaTest=.48;}
        m.update();resources.push(m,tex);return m;
    }
    for(const [i,[name,x]] of games.entries()){
        const far=i>=7,shop=group(root,name+" signs");
        shop.setLocalPosition(x,0,far?62.55:37.52);
        if(far)shop.setLocalEulerAngles(0,180,0);
        if(i!==5&&i!==6){
            const mark=paint(name+" enamel",512,512,c=>{c.translate(256,256);badge(c,i);},.85,true);
            const [dx,y,z,size]=far?[i===12?8.85:4.31,5.61,4.48,1.02]:i===4?[4.1,5.33,4.94,1.06]:[4.52,5.49,4.99,i===2?.77:.94];
            for(const s of [-1,1])solid(shop,"Marquee emblem","plane",mark,[s*dx,y,z],[size,1,size]).setLocalEulerAngles(90,0,0);
        }
        if(far){
            const wash=group(shop,"Sign wash");wash.setLocalPosition(0,5.82,6.1);
            wash.addComponent("light",{type:"omni",color:new Color(1,.79,.57),intensity:1.72,range:5.5});
        }
        if(hasBoard(i)){
            const board=group(shop,"A-frame");
            board.setLocalPosition(i===12?-8.95:-4.02,0,far?5.83:5.8);board.setLocalEulerAngles(0,18,0);
            const art=paint(name+" sandwich board",512,768,c=>print(c,i,true),.61);
            for(const s of [-1,1]){
                const leaf=group(board,"Hinged frame");
                leaf.setLocalPosition(0,.82,s*.166);leaf.setLocalEulerAngles(-s*11,0,0);
                for(const side of [-1,1])solid(leaf,"Leg","box",oak,[side*.492,0,0],[.082,1.68,.085]);
                solid(leaf,"Panel","box",oak,[0,.073,0],[.93,1.4,.068]);
                solid(leaf,"Showcard","plane",art,[0,.073,s*.038],[.89,1,1.33]).setLocalEulerAngles(90,s>0?0:180,0);
                for(const y of [-.62,.765])solid(leaf,"Trim","box",brass,[0,y,s*.043],[.96,.036,.029]);
            }
            solid(board,"Hinge","cylinder",brass,[0,1.635,0],[.087,1.12,.087]).setLocalEulerAngles(0,0,90);
        }
        // Axe Marks and Soccer Punch (club.glb terrace trim, inner face 4.655) hang theirs 8 cm off the boards.
        // Broadside's side walls are lined with portholes that would cover the visiting-game prints.
        if(name!=="BROADSIDE")for(const side of [-1,1]){
            const other=(i+(side<0?3:7))%games.length;
            const paper=paint(games[other][0]+" lithograph",512,768,c=>print(c,other,false),.53);
            const frame=group(shop,"Visiting game");
            frame.setLocalPosition(side*(i===12?9.54:i===7||i===8?4.54:4.61),i===5?2.16:2.32,side<0?1.43:-.84);
            frame.setLocalEulerAngles(0,-90*side,0);
            solid(frame,"Frame","box",oak,[0,0,0],[1.06,1.55,.065]);
            solid(frame,"Broadside print","plane",paper,[0,0,.039],[.98,1,1.47]).setLocalEulerAngles(90,0,0);
        }
    }
    return ()=>{root.destroy();resources.forEach(r=>r.destroy());};
}

// Reuse the deck's five walnut materials, including normal and roughness maps.
export function layDeck(midway,solid){
    const boards=new Map();
    for(const r of midway.findByName("Stadium Walk").findComponents("render")){
        for(const {material} of r.meshInstances)if(material.name.startsWith("Walnut board "))boards.set(material.name,material);
    }
    const wood=[...boards.values()];
    if(!wood.length)return;
    const pitch=23.7/80;
    for(let j=0;j<80;j++){
        solid(midway,"Passage plank","box",wood[(j*3+Math.floor(j/4))%wood.length],
            [-.3,.004,17.55+(j+.5)*pitch],[4.56,.038,pitch-.005]);
    }
}

