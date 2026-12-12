import { punchPoints, paperTickets, looseCells, WIN_FRACTION, PAY_FRACTION, BONUS_BBS } from "./paper-score.mjs";
import { Asset, StandardMaterial, Texture } from "playcanvas";
import { shareTextures } from "./shared-textures.js";
import { batchStatic } from "./static-batch.js";
import { prints, drawPrint, shuffledPrints } from "./paper-prints.js";
import boothUrl from "./models/paper-punch.glb?url";

export const stallX = 11.9;
export const targetY = 1.80;
export const targetZ = 4.3 - 18 * .3048;
const inspectionZ = 3.78;
export const sheetWidth = 8 * .0254;
const resolution = 600;
const radius = 17;

const sampleStep = 2;
const maskWidth = resolution / sampleStep;

function printedSheet(id) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = resolution;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    drawPrint(ctx, prints.find(print=>print.id===id));
    return ctx;
}
// fetchModel(url) resolves to the URL to load the model from (see mountDerby).
export function mountPaperStall(app, world, gun, group, solid, fetchModel = url => Promise.resolve(url), audio) {
    const sfx = (name, o) => audio?.sfx?.(name, o);
    let dinged = 0;
    const stall = group(world, "Paper Punch");
    stall.setLocalPosition(stallX, 0, 0);
    const carrier = group(stall, "Moving paper sheet");
    const model = new Asset("Paper Punch booth", "container", {url:boothUrl, filename:"paper-punch.glb"});
    let dial, trolley, active = false, markLoaded;
    const loaded = new Promise(resolve => {markLoaded = resolve;});
    model.once("load", () => {
        shareTextures(model.resource);
        const shell = model.resource.instantiateRenderEntity();
        stall.addChild(shell);
        trolley = shell.findByName("Center return trolley");
        dial = shell.findByName("Paper selector");
        dial.reparent(gun);
        dial.setLocalPosition(.028,.009,.008);
        dial.enabled = active;
        // The stall never moves except the return trolley, which merges its own parts under itself.
        batchStatic(app, "Paper Punch static", [shell], e => e === trolley);
        if (trolley) batchStatic(app, "Trolley static", [...trolley.children]);
        markLoaded();
    });
    let destroyed = false;
    fetchModel(boothUrl).then(url => {if(destroyed) return; model.file = {url, filename:"paper-punch.glb"}; app.assets.add(model); app.assets.load(model);}, () => {});

    const textures = [], materials = [];
    function hangSheet(parent, name, canvas, x) {
        const texture = new Texture(app.graphicsDevice, {name, mipmaps:true});
        texture.setSource(canvas);
        const mat = new StandardMaterial();
        mat.diffuseMap = mat.opacityMap = mat.emissiveMap = texture;
        mat.opacityMapChannel = "a";
        mat.alphaTest = .5;
        mat.emissive.set(.43,.43,.43);
        mat.update();
        const sheet = solid(parent,name,"plane",mat,[x,targetY,targetZ+.012],[sheetWidth,1,sheetWidth]);
        sheet.setLocalEulerAngles(90,0,0);
        textures.push(texture);
        materials.push(mat);
        return texture;
    }
    hangSheet(stall, "Unclaimed heart target", printedSheet("heart").canvas, -3.12);
    hangSheet(stall, "Unclaimed lightning target", printedSheet("lightning").canvas, 3.12);
    const ctx = printedSheet("star");
    const paper = hangSheet(carrier,"Active target sheet",ctx.canvas,0);
    // Per-cell state: paper still hanging, and which cells are printed red.
    const sheet = new Uint8Array(maskWidth * maskWidth), red = new Uint8Array(maskWidth * maskWidth);
    const loose = new Uint8Array(maskWidth * maskWidth), floodStack = new Int32Array(maskWidth * maskWidth);
    let bag=[], current=prints.find(p=>p.id==="star");
    let startedAt=0, elapsed=0, total=0, redLeft=0, redShot=0, redLost=0, points=0, ammo=0, phase="ready", mode=0, progress=0;
    function loadPrint() {
        if(!bag.length) bag=shuffledPrints(total ? current : null);
        current=bag.pop();
        const path=drawPrint(ctx,current);
        total=0;sheet.fill(1);
        for(let row=0;row<maskWidth;row++) for(let col=0;col<maskWidth;col++) {
            const value=Number(ctx.isPointInPath(path,col*sampleStep+1,row*sampleStep+1));
            red[row*maskWidth+col]=value;
            total+=value;
        }
        redLeft=total;redShot=redLost=points=0;
        elapsed=0;startedAt=performance.now();
        ammo=current.magazine;
        paper.upload();
    }
    const fibers=["#fff0c5","#b63823","#ceab78"].map(color=>{
        const material=new StandardMaterial();
        material.useLighting=false;material.diffuse.set(0,0,0);
        material.emissive.fromString(color);
        material.emissiveIntensity=1.2;material.cull=0;
        material.update();materials.push(material);
        return material;
    });
    const flakes=Array.from({length:128},(_,i)=>{
        const entity=solid(stall,"Paper chip "+i,"box",fibers[0],[0,0,0],[1,1,1]);
        entity.render.castShadows=false;
        entity.enabled=false;
        return {entity,life:0};
    });
    let nextFlake=0;
    function shedPaper(px,py,metresPerPixel) {
        const left=Math.max(0,Math.floor(px-radius)),top=Math.max(0,Math.floor(py-radius));
        const w=Math.min(resolution-left,2*radius+1),h=Math.min(resolution-top,2*radius+1);
        const pixels=ctx.getImageData(left,top,w,h).data, scraps=[];
        for(let y=1;y<h;y+=4) for(let x=1;x<w;x+=4) {
            if((left+x-px)**2+(top+y-py)**2>radius**2) continue;
            const i=(y*w+x)*4;
            if(pixels[i+3]>160) scraps.push({x:left+x,y:top+y,ink:pixels[i+1]<100});
        }
        const count=Math.min(7,Math.ceil(scraps.length/7));
        for(let n=0;n<count;n++) {
            const scrap=scraps[Math.floor(Math.random()*scraps.length)];
            const f=flakes[nextFlake++%flakes.length],e=f.entity;
            const size=Math.max(.0045,metresPerPixel*4.5)*(.85+Math.random()*.55);
            f.x=(scrap.x/resolution-.5)*sheetWidth;
            f.y=targetY+(.5-scrap.y/resolution)*sheetWidth;
            f.z=targetZ+.015;const spread=Math.max(.22,metresPerPixel*75);
            f.vx=(n%2 ? 1 : -1)*(.35+Math.random()*.65)*spread;f.vy=.12+Math.random()*.19;
            f.vz=.04+Math.random()*.10;f.life=1.25+Math.random()*.4;
            f.angle=Math.random()*360;f.spin=(Math.random()-.5)*520;
            e.render.meshInstances[0].material=fibers[n%3===0 ? 2 : Number(scrap.ink)];
            e.setLocalScale(size,size*(.35+Math.random()*.5),size*.19);
            e.setLocalEulerAngles(12,17,f.angle);e.setLocalPosition(f.x,f.y,f.z);e.enabled=true;
        }
    }
    function drift(dt) {
        for(const f of flakes) {
            if(!f.entity.enabled) continue;
            f.life-=dt;
            if(f.life<=0){f.entity.enabled=false;continue;}
            f.angle+=f.spin*dt;
            f.x+=dt*(f.vx+.025*Math.sin(f.angle*Math.PI/180));f.z+=dt*f.vz;
            f.y+=dt*f.vy;f.vy=Math.max(-.59,f.vy-dt*1.5);
            f.entity.setLocalEulerAngles(48*Math.sin(f.angle*.017),30*Math.cos(f.angle*.021),f.angle);
            f.entity.setLocalPosition(f.x,f.y,f.z);
        }
    }
    // Paper cut loose from the clipped top edge drops away as its own piece.
    const chunks=[];
    function dropLoose() {
        let minCol=maskWidth,maxCol=-1,minRow=maskWidth,maxRow=-1;
        for(let i=0;i<loose.length;i++) if(loose[i]) {
            const col=i%maskWidth,row=(i-col)/maskWidth;
            sheet[i]=0;
            if(red[i]){redLeft--;redLost++;}
            if(col<minCol)minCol=col;if(col>maxCol)maxCol=col;if(row<minRow)minRow=row;if(row>maxRow)maxRow=row;
        }
        const left=minCol*sampleStep,top=minRow*sampleStep;
        const w=(maxCol-minCol+1)*sampleStep,h=(maxRow-minRow+1)*sampleStep;
        const src=ctx.getImageData(left,top,w,h), piece=new ImageData(w,h);
        for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
            if(!loose[(minRow+(y>>1))*maskWidth+minCol+(x>>1)]) continue;
            const i=(y*w+x)*4;
            for(let k=0;k<4;k++) piece.data[i+k]=src.data[i+k];
            src.data[i+3]=0;
        }
        ctx.putImageData(src,left,top);
        if(chunks.length>=6) retireChunk(chunks[0]);
        const canvas=document.createElement("canvas");
        canvas.width=w;canvas.height=h;
        canvas.getContext("2d").putImageData(piece,0,0);
        const texture=new Texture(app.graphicsDevice,{name:"Falling paper",mipmaps:true});
        texture.setSource(canvas);
        const mat=new StandardMaterial();
        mat.diffuseMap=mat.opacityMap=mat.emissiveMap=texture;
        mat.opacityMapChannel="a";mat.alphaTest=.5;mat.emissive.set(.43,.43,.43);mat.cull=0;mat.update();
        const x=((left+w/2)/resolution-.5)*sheetWidth, y=targetY+(.5-(top+h/2)/resolution)*sheetWidth;
        const entity=solid(stall,"Falling paper","plane",mat,[x,y,targetZ+.014],[w/resolution*sheetWidth,1,h/resolution*sheetWidth]);
        entity.render.castShadows=false;
        chunks.push({entity,texture,mat,x,y,z:targetZ+.014,vx:(Math.random()-.5)*.12,vy:0,vz:.05+Math.random()*.05,
            tilt:0,spin:(Math.random()-.5)*160,sway:Math.random()*6,life:2.2});
    }
    function retireChunk(c) {
        chunks.splice(chunks.indexOf(c),1);
        c.entity.destroy();c.mat.destroy();c.texture.destroy();
    }
    function fall(dt) {
        for(const c of [...chunks]) {
            c.life-=dt;
            if(c.life<=0 || c.y<-.2){retireChunk(c);continue;}
            c.vy=Math.max(-1.1,c.vy-dt*3.2);c.sway+=dt*4;
            c.x+=dt*(c.vx+.09*Math.sin(c.sway));c.y+=dt*c.vy;c.z+=dt*c.vz;c.tilt+=dt*c.spin;
            c.entity.setLocalPosition(c.x,c.y,c.z);
            c.entity.setLocalEulerAngles(90+25*Math.sin(c.sway*.7),0,c.tilt);
        }
    }
    function moveCarrier(offset) {
        carrier.setLocalPosition(0,0,offset);
        trolley?.setLocalPosition(0,0,offset);
    }
    function reset() {
        phase = "ready";dinged = 0;
        flakes.forEach(f=>f.entity.enabled=false);
        [...chunks].forEach(retireChunk);
        progress=0;
        moveCarrier(0);
    }
    return {
        get used(){return current.magazine-ammo;}, get seconds(){return elapsed;},
        get score(){return Math.round(points);},
        get fraction(){return total ? redShot/total : 0;},
        get tickets(){return paperTickets(this.fraction,ammo);},
        get bonus(){return this.fraction>=WIN_FRACTION && ammo>=BONUS_BBS;},
        get won(){return this.fraction>=WIN_FRACTION;}, get paid(){return this.fraction>=PAY_FRACTION;},
        get lostPercent(){return total ? Math.round(100*redLost/total) : 0;},
        get targetName(){return current.name;}, get phase(){return phase;}, get ammo(){return ammo;}, get mode(){return mode;},
        get percent(){return total ? Math.floor(100*redShot/total) : 0;},
        get sheetZ(){return targetZ+.012+carrier.getLocalPosition().z;},
        loaded, get ready(){return !!trolley;},
        setActive(value){active=value;if(dial) dial.enabled=value;if(!value) reset();},
        setMode(value){mode=value;if(dial) dial.setLocalEulerAngles(0,(value-1)*55,0);},
        start(){reset();loadPrint();this.setMode(0);phase="playing";sfx("carrier");},
        tick(dt){
            drift(dt);fall(dt);
            if(phase==="playing") elapsed=(performance.now()-startedAt)/1000;
            if(phase!=="returning") return;
            progress=Math.min(1,progress+dt/2.7);
            const eased=progress*progress*(3-2*progress);
            moveCarrier((inspectionZ-targetZ)*eased);
            if(progress===1) phase="results";
        },
        fire(origin,dir,metresPerPixel) {
            if(phase!=="playing") return false;
            elapsed=(performance.now()-startedAt)/1000;
            ammo--;
            const t=(this.sheetZ-origin.z)/dir.z;
            const px=((origin.x+dir.x*t-stallX)/sheetWidth+.5)*resolution;
            const py=(.5-(origin.y+dir.y*t-targetY)/sheetWidth)*resolution;
            let redCut=0, whiteCut=0;
            if(t>0 && px>=0 && px<resolution && py>=0 && py<resolution) {
                shedPaper(px,py,metresPerPixel);
                ctx.save();
                ctx.globalCompositeOperation="destination-out";
                ctx.beginPath();
                ctx.arc(px,py,radius,0,2*Math.PI);
                ctx.fill();
                ctx.restore();
                const left=Math.max(0,Math.floor((px-radius)/sampleStep));
                const top=Math.max(0,Math.floor((py-radius)/sampleStep));
                const right=Math.min(maskWidth,Math.ceil((px+radius)/sampleStep));
                const bottom=Math.min(maskWidth,Math.ceil((py+radius)/sampleStep));
                for(let row=top;row<bottom;row++) for(let col=left;col<right;col++) {
                    const i=row*maskWidth+col;
                    if(sheet[i] && (sampleStep*col+1-px)**2+(sampleStep*row+1-py)**2<=radius**2){
                        sheet[i]=0;
                        if(red[i]) redCut++; else whiteCut++;
                    }
                }
                points+=punchPoints(redCut,whiteCut,total);
                redShot+=redCut;redLeft-=redCut;
                if(redCut+whiteCut>0) sfx("paperPunch",{vel:Math.min(1,(redCut+whiteCut)/60)});
                if((redCut || whiteCut) && looseCells(sheet,maskWidth,maskWidth,loose,floodStack)) {dropLoose();sfx("paperTear",{delay:.04});}
                while(dinged<3 && total && redShot/total>=[.25,.5,.75][dinged]) sfx("paperDing",{step:dinged++,delay:.06});
                paper.upload();
            }
            if(redShot>=WIN_FRACTION*total || !redLeft || !ammo) {phase="returning";if(redShot>=WIN_FRACTION*total)sfx("starFlourish",{delay:.15});sfx("carrier",{delay:.5});}
            return redCut>0;
        },
        destroy(){destroyed = true;[...chunks].forEach(retireChunk);model.off();app.assets.remove(model);model.unload();materials.forEach(m=>m.destroy());textures.forEach(t=>t.destroy());}
    };
}




