import {mountDunk,shiftNorth} from "./dunk.js";
const mallardX=-5;
import {mountDetails,signs,layDeck,retireEasels} from "./midway-details.js";
import { FROG_X } from "./football-pass.mjs";
import { mountPassage } from "./stadium-passage.js";
import { installPassageCulling } from "./passage-visibility.mjs";
import { trimMemory, releaseTextureSources } from "./memory-trim.js";
import {mountWalkups} from "./walkup-art.js";
import {mountMidwayPair} from "./midway-pair.js";
import {paintEvening,landscape} from "./evening.js";
import {crowd} from "./crowd.js";
import {nearSnack} from "./park-stops.mjs";
import {constrainPark,nearGate} from "./park-map.mjs";
import {TANK} from "./tank-rally.mjs";
import {mountRides,openGround} from "./perimeter-rides.js";
import {mountTimers} from "./station-timers.js";
import {mountBeaver} from "./beaver.js";
import {mountFairGame} from "./fair-games.js";
import {mountFrogBog} from "./frogbog.js";
import {mountPrizeDarts} from "./prize-darts.js";
import {mountTooTired} from "./too-tired.js";
import {mountHoopin} from "./hoopin.js";
import {mountSkiSlopes} from "./ski-slopes.js";
import {mountCritters,critterX} from "./critter-gallery.js";
import {roundSounds} from "./round-sounds.mjs";
import {CRITTER_BULL_BONUS} from "./stats.mjs";
import {mountFishbowl} from './fishbowl.js';
import {mountRings,platformHeight as ringPlatformHeight} from "./ring-games.js";
import {fishPlatformHeight} from "./fish-toss.mjs";
import {mountBasket,basketX} from "./basket-case.js";
import dairyPrizesUrl from "./models/udder-field.glb?url";
import {dressMilkField} from "./milk-field.js";
import { mountMilk, milkX } from "./spilled-milk.js";
import { mountDarts, dartX } from "./balloon-darts.js";
import { mountDerby,derbyX } from "./lobster-derby.js";
import { PaperTrigger, paperStroke } from "./paper-trigger.mjs";
import { mountPaperStall, stallX, targetY, targetZ, sheetWidth } from "./paper-stall.js";
import { gallerySound } from "./gallery-sound.js";
import { shareTextures, useSharedFetch, sharedTextureUrl } from "./shared-textures.js";
import modelManifest from "./models/manifest.json";
import { createScoreboard as createLocalScoreboard } from "./scoreboard.js";
import { createScoreboard as createOgScoreboard } from "./og-scoreboard.js";
const createScoreboard=import.meta.env.VITE_RELEASE_PREVIEW==="1"?createOgScoreboard:createLocalScoreboard;
import { roundRows, leaderboardRows, recordRows, hallRows } from "./scorecard.js";
import { BOOTHS, STUFFIE_BY_ID, prizeRules } from "./prizes.mjs";
import { lockerKeyRows, lockerTabs } from "./locker.js";
import { mountHallBoard, hallFenceX, hallZ, hallW } from "./hall-board.js";
import {mountTop,clearGrove} from "./big-top.js";
import {mountArchMarquees} from "./arch-marquee.js";
import { mountCoinPusher } from "./coin-pusher.js";
import { mountPrizeCounter } from "./prize-counter.js";
import { hangFestoons, festoonBulbs } from "./avenue-festoons.js";
import { mountToys } from "./midway-toys.js";
import { paceFrames } from "./frame-pacer.js";
import { mountTouchControls, touchText, touchRules, isIOS, lowPower } from "./touch-controls.js";
import { mountGamepad, padText, padRules } from "./gamepad.js";
import {
    Asset, CameraFrame, Color, CULLFACE_NONE, Entity, EnvLighting, Mat4, SHADERLANGUAGE_GLSL, SHADERLANGUAGE_WGSL, ShaderChunks, SHADOWUPDATE_THISFRAME, SSAOTYPE_COMBINE, SSAOTYPE_NONE,StandardMaterial, TEXTUREPROJECTION_EQUIRECT,
    Texture, TONEMAP_ACES2, Vec3, basisInitialize, meshoptInitialize
} from "playcanvas";

// The midway GLB uses EXT_meshopt_compression; the decoder is bundled (no extra file to host).
meshoptInitialize({ decoder: MeshoptDecoder });
// KTX2 (Basis) textures, transcoded in a worker to the GPU's compressed format.
// Absolute URLs from the page, so it works from a subfolder and inside the worker.
basisInitialize({
    glueUrl: new URL("basis/basis.wasm.js", document.baseURI).href,
    wasmUrl: new URL("basis/basis.wasm.wasm", document.baseURI).href,
    lazyInit: true
});
import {mountBingo,clearCarousel} from "./bingo.js";
import {mountHarbor} from "./harbor.js";
import {mountFields,clearRange} from "./fields.js";
import {mountFourth} from "./fourth-row.js";
import {midwayProps} from "./midway-props.js";
import {batchStatic} from "./static-batch.js";
import midwayUrl from "./models/midway.glb?url";
import counterPropsUrl from "./models/counter-props.glb?url";
import { MeshoptDecoder } from "meshoptimizer";
import layout from "./rail-layout.json" with { type: "json" };
import controls from "./booth.html?raw";
import { buildCredits } from "./credits.js";
// Raised landings in front of Bottle Wrangler and Something's Fishy: the eye climbs the stairs.
const platformHeight=(x,z)=>Math.max(ringPlatformHeight(x,z),fishPlatformHeight(x,z));
// Walking footstep sounds, off for now (2026-12-07).
const FOOTSTEPS=false;

// Loading-sign channel letters: rasterize each title's letter face, find the cells deepest
// inside the strokes (erosion depth, as marquee.py does for the booth signs) and set a
// socketed bulb on each, deepest first, kept a bulb-gap apart. Fitted at run time so the
// bulbs follow whichever fallback font the player's machine renders.
const TITLE_FONT='"Sancreek"';
async function fitLetterBulbs(svg) {
    const holder=svg?.querySelector("#ls-letter-bulbs");
    if(!holder) return;
    // The title face is a web font (Google Fonts, TITLE_FONT), so every browser shows the same circus
    // letters. Ask for it explicitly and wait for it, but give up after a few seconds if it is blocked,
    // in which case the bulbs are fitted to whichever fallback font is showing.
    await Promise.race([document.fonts?.load('94px '+TITLE_FONT,"CARNIVALCRACKSHOT"),new Promise(r=>setTimeout(r,4000))]).catch(()=>{});
    await document.fonts?.ready;
    const [vx,vy,vw,vh]=svg.viewBox.baseVal?[svg.viewBox.baseVal.x,svg.viewBox.baseVal.y,svg.viewBox.baseVal.width,svg.viewBox.baseVal.height]:[0,0,1000,510];
    const scale=3, step=1.25, NS="http://www.w3.org/2000/svg";
    for(const src of svg.querySelectorAll(".bulb-src")) {
        const r=+src.dataset.r, gap=+src.dataset.gap, style=getComputedStyle(src);
        // Rasterize the letter faces from the visible <text> itself: each glyph's position, rotation and
        // width come from the live SVG layout and it is drawn with the page's own resolved font, so the
        // bulbs follow whatever font this browser actually shows (no second, possibly different, render).
        const canvas=document.createElement("canvas");canvas.width=vw*scale;canvas.height=vh*scale;
        const ctx=canvas.getContext("2d",{willReadFrequently:true});
        ctx.scale(scale,scale);ctx.translate(-vx,-vy);ctx.fillStyle="#000";
        ctx.font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const raw=src.textContent;
        for(let c=0;c<src.getNumberOfChars()&&c<raw.length;c++) {
            const ch=raw[c].toUpperCase();if(!ch.trim()) continue;
            const p=src.getStartPositionOfChar(c), rot=src.getRotationOfChar(c), ext=src.getExtentOfChar(c), adv=ctx.measureText(ch).width;
            ctx.save();ctx.translate(p.x,p.y);ctx.rotate(rot*Math.PI/180);
            if(src.hasAttribute("textLength")&&adv>0) ctx.scale(ext.width/adv,1);
            ctx.fillText(ch,0,0);ctx.restore();
        }
        const px=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        const cols=Math.floor(vw/step), rows=Math.floor(vh/step);
        let layer=new Uint8Array(cols*rows);
        for(let j=0;j<rows;j++) for(let i=0;i<cols;i++)
            layer[j*cols+i]=px[(Math.floor((j+.5)*step*scale)*canvas.width+Math.floor((i+.5)*step*scale))*4+3]>127?1:0;
        const depth=new Uint16Array(cols*rows);
        for(let any=true;any;) {
            any=false;const next=new Uint8Array(cols*rows);
            for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
                const k=j*cols+i;if(!layer[k]) continue;
                depth[k]++;any=true;
                if(i&&j&&i<cols-1&&j<rows-1&&layer[k-1]&&layer[k+1]&&layer[k-cols]&&layer[k+cols]&&layer[k-cols-1]&&layer[k-cols+1]&&layer[k+cols-1]&&layer[k+cols+1]) next[k]=1;
            }
            layer=next;
        }
        // Bulbs trace each letter: thin the face to its one-cell centerline (Zhang-Suen), then walk that line from its
        // free ends, setting a bulb every bulb-gap, so the lamps spell the letter rather than sprinkling over it.
        const sk=new Uint8Array(cols*rows);
        for(let k=0;k<sk.length;k++) sk[k]=depth[k]?1:0;
        const nb=k=>[sk[k-cols],sk[k-cols+1],sk[k+1],sk[k+cols+1],sk[k+cols],sk[k+cols-1],sk[k-1],sk[k-cols-1]];
        for(let changed=true;changed;) {
            changed=false;
            for(let pass=0;pass<2;pass++) {
                const del=[];
                for(let j=1;j<rows-1;j++) for(let i=1;i<cols-1;i++) {
                    const k=j*cols+i;if(!sk[k]) continue;
                    const p=nb(k), B=p.reduce((a,v)=>a+v,0);if(B<2||B>6) continue;
                    let A=0;for(let q=0;q<8;q++) if(!p[q]&&p[(q+1)%8]) A++;if(A!==1) continue;
                    if(pass===0?(p[0]&&p[2]&&p[4])||(p[2]&&p[4]&&p[6]):(p[0]&&p[2]&&p[6])||(p[0]&&p[4]&&p[6])) continue;
                    del.push(k);
                }
                if(del.length){changed=true;for(const k of del) sk[k]=0;}
            }
        }
        // Turn the centerline into strokes. Cells where 3+ branches meet are joints; the rest split into runs
        // between joints and free ends. Short runs that end in nothing are serif and corner spurs, not strokes:
        // drop them, then join runs through any joint left with just two, so each stroke is one smooth line.
        const N8=[-cols-1,-cols,-cols+1,1,cols+1,cols,cols-1,-1];
        const trans=k=>{let t=0;for(let q=0;q<8;q++) if(!sk[k+N8[q]]&&sk[k+N8[(q+1)%8]]) t++;return t;};
        const pos=k=>[vx+(k%cols+.5)*step, vy+(Math.floor(k/cols)+.5)*step];
        const cells=[], J=new Uint8Array(cols*rows);
        for(let j=1;j<rows-1;j++) for(let i=1;i<cols-1;i++) {const k=j*cols+i;if(!sk[k]) continue;cells.push(k);
            // A joint is where 3+ branches meet. On a staircase centerline that can hide from the crossing count,
            // so a cell with 3+ neighbours counts too; extra joints this makes are merged away below.
            let nb=0;for(const d of N8) if(sk[k+d]) nb++;
            if(trans(k)>=3||nb>=3) J[k]=1;}
        const node=new Int32Array(cols*rows).fill(-1), nodes=[];
        for(const k0 of cells) {
            if(!J[k0]||node[k0]>=0) continue;
            const id=nodes.length, members=[k0];node[k0]=id;
            for(let m=0;m<members.length;m++) for(let dj=-2;dj<=2;dj++) for(let di=-2;di<=2;di++) {
                const n=members[m]+dj*cols+di;if(J[n]&&node[n]<0){node[n]=id;members.push(n);}
            }
            let sx=0,sy=0;for(const m of members){const [x,y]=pos(m);sx+=x;sy+=y;}
            nodes.push({p:[sx/members.length,sy/members.length],cells:members});
        }
        const touching=k=>{for(const d of N8) if(node[k+d]>=0) return node[k+d];return -1;};
        const run=new Uint8Array(cols*rows);
        let strokes=[];
        for(const k0 of cells) {
            if(J[k0]||run[k0]) continue;
            const comp=[k0];run[k0]=1;
            for(let m=0;m<comp.length;m++) for(const d of N8) {const n=comp[m]+d;if(sk[n]&&!J[n]&&!run[n]){run[n]=1;comp.push(n);}}
            // Order the run: start at the cell farthest from an arbitrary one (an end), then always step to the
            // nearest unvisited neighbour, which follows staircase pixels in order.
            const inComp=new Set(comp), d2=(a,b)=>{const [x1,y1]=pos(a),[x2,y2]=pos(b);return (x1-x2)**2+(y1-y2)**2;};
            let start=comp[0];for(const c of comp) if(d2(c,comp[0])>d2(start,comp[0])) start=c;
            const order=[start], used=new Set([start]);
            for(let cur=start;;) {
                let best=-1,bd=1e9;for(const d of N8){const n=cur+d;if(inComp.has(n)&&!used.has(n)){const dd=d2(n,cur);if(dd<bd){bd=dd;best=n;}}}
                if(best<0) break;used.add(best);order.push(best);cur=best;
            }
            if(order.length<2) continue;
            const a=touching(order[0]), b=touching(order[order.length-1]);
            const closed=a<0&&b<0&&order.length>8&&d2(order[0],order[order.length-1])<=2.1*step*step;
            const pts=order.map(pos);
            if(a>=0) pts.unshift(nodes[a].p);if(b>=0) pts.push(nodes[b].p);
            strokes.push({pts,a,b,closed});
        }
        const len=pts=>{let L=0;for(let q=1;q<pts.length;q++) L+=Math.hypot(pts[q][0]-pts[q-1][0],pts[q][1]-pts[q-1][1]);return L;};
        const halfAt=([x,y])=>(depth[Math.floor((y-vy)/step)*cols+Math.floor((x-vx)/step)]||0)*step;
        // Prune once, against the raw centerline only: pruning again after runs merge would eat real strokes.
        {
            const keep=[];
            for(const s of strokes) {
                const free=(s.a<0)+(s.b<0), L=len(s.pts), joint=s.a>=0?s.a:s.b;
                if(!s.closed&&free===1&&L<Math.max(gap*1.15,halfAt(nodes[joint].p)*1.5)) continue;
                if(!s.closed&&free===2&&L<gap*.5) continue;
                keep.push(s);
            }
            strokes=keep;
            // Join pairs of runs through joints that are left with exactly two.
            for(let merged=true;merged;) {
                merged=false;
                const ends=nodes.map(()=>[]);
                strokes.forEach((s,i)=>{if(s.a>=0) ends[s.a].push([i,"a"]);if(s.b>=0) ends[s.b].push([i,"b"]);});
                for(let n=0;n<nodes.length&&!merged;n++) {
                    if(ends[n].length!==2) continue;
                    const [[i,ei],[j2,ej]]=ends[n], s=strokes[i], t=strokes[j2];
                    if(i===j2) {s.closed=true;s.a=s.b=-1;merged=true;break;}
                    const sp=ei==="b"?s.pts:[...s.pts].reverse(), tp=ej==="a"?t.pts:[...t.pts].reverse();
                    const joined={pts:[...sp,...tp.slice(1)],a:ei==="b"?s.a:s.b,b:ej==="a"?t.b:t.a,closed:false};
                    strokes=strokes.filter((_,q)=>q!==i&&q!==j2);strokes.push(joined);merged=true;
                }
            }
        }
        // Smooth the pixel staircase, then lay bulbs out evenly along each stroke: one on every joint and stroke
        // end, and the rest spaced as close to bulb-gap as divides the stroke exactly. The bulbs spell the letter.
        const picked=[];
        // Size the lamps to this font's strokes: thin-stroked circus faces get smaller bulbs, packed closer,
        // so every stroke still carries a full row. A bulb sits wholly inside the letter face, never over the
        // outline or the gap between letters; where a stroke narrows it takes a slightly smaller lamp rather
        // than leaving a hole in the letter.
        const hs=[];for(const s of strokes) for(const p of s.pts) hs.push(halfAt(p));hs.sort((a,b)=>a-b);
        const R=Math.min(r,(hs[Math.floor(hs.length*.25)]||r*1.25)/1.25), G=gap*R/r, rMin=R*.7;
        const add=p=>{const h=halfAt(p);if(h<rMin*1.2||picked.some(([x,y])=>(x-p[0])**2+(y-p[1])**2<(G*.6)**2)) return;
            picked.push([p[0],p[1],Math.min(R,h/1.2)]);};
        const ends=nodes.map(()=>0);
        for(const s of strokes){if(s.a>=0) ends[s.a]++;if(s.b>=0) ends[s.b]++;}
        nodes.forEach((n,i)=>{if(ends[i]&&ends[i]!==2) add(n.p);});
        for(const s of strokes) {
            const src=s.pts, pts=src.map((p,q)=>{
                if(!s.closed&&(q<1||q>src.length-2)) return p;
                let x=0,y=0,c=0;for(let o=-3;o<=3;o++){const w=src[s.closed?(q+o+src.length)%src.length:Math.min(src.length-1,Math.max(0,q+o))];x+=w[0];y+=w[1];c++;}
                return [x/c,y/c];
            });
            if(s.closed) pts.push(pts[0]);
            // Pull each open end back to where a whole bulb fits, so a stroke that runs out into a thin serif
            // still gets its end lamp just inside the face instead of losing it.
            if(!s.closed){const fits=p=>halfAt(p)>=rMin*1.2;
                while(pts.length>1&&!fits(pts[0])) pts.shift();
                while(pts.length>1&&!fits(pts[pts.length-1])) pts.pop();
                if(!fits(pts[0])) continue;}
            const L=len(pts);if(L<1){if(!s.closed) add(pts[0]);continue;}
            const n=s.closed?Math.max(3,Math.round(L/G)):Math.max(1,Math.round(L/G));
            const at=t=>{let acc=0;for(let q=1;q<pts.length;q++){const sl=Math.hypot(pts[q][0]-pts[q-1][0],pts[q][1]-pts[q-1][1]);
                if(acc+sl>=t){const f=sl?(t-acc)/sl:0;return [pts[q-1][0]+(pts[q][0]-pts[q-1][0])*f,pts[q-1][1]+(pts[q][1]-pts[q-1][1])*f];}acc+=sl;}return pts[pts.length-1];};
            if(!s.closed){add(pts[0]);add(pts[pts.length-1]);}
            for(let q=s.closed?0:1;q<n;q++) add(at(q*L/n));
        }
        // Dark socket, warm glass, then two lit sets that alternate between full and slightly dimmed,
        // so the letters shimmer like a live marquee but never look like they have bulbs missing.
        const sockets=document.createElementNS(NS,"g"), glass=document.createElementNS(NS,"g");
        const lampsA=document.createElementNS(NS,"g"), lampsB=document.createElementNS(NS,"g");
        sockets.setAttribute("fill","#3b1310");glass.setAttribute("fill","#e0a050");
        for(const l of [lampsA,lampsB]) {l.setAttribute("fill","url(#ls-bulb)");l.setAttribute("filter","url(#ls-glow-sm)");}
        lampsA.setAttribute("class","lamps-a");lampsB.setAttribute("class","lamps-b");
        picked.forEach(([x,y,rb],n)=>{
            const mk=(parent,rad)=>{const c=document.createElementNS(NS,"circle");c.setAttribute("cx",x.toFixed(1));c.setAttribute("cy",y.toFixed(1));c.setAttribute("r",rad.toFixed(1));parent.appendChild(c);};
            mk(sockets,rb+1.3);mk(glass,rb);mk(n%2?lampsB:lampsA,rb);
        });
        holder.append(sockets,glass,lampsA,lampsB);
    }
    // A slow web font that arrives after the fallback fit: lay the bulbs out again for it.
    if(document.fonts&&!document.fonts.check('94px '+TITLE_FONT,"C"))
        document.fonts.load('94px '+TITLE_FONT,"C").then(f=>{if(f.length){holder.replaceChildren();fitLetterBulbs(svg);}}).catch(()=>{});
}

function group(parent, name) {
    const entity = new Entity(name);
    parent.addChild(entity);
    return entity;
}

function finish(name, hex, gloss = 0.35) {
    const material = new StandardMaterial();
    material.name = name;
    material.diffuse.fromString(hex);
    material.gloss = gloss;
    material.update();
    return material;
}

function solid(parent, name, type, material, position, dimensions) {
    const part = group(parent, name);
    part.addComponent("render", { type, material });
    part.setLocalPosition(...position);
    part.setLocalScale(...dimensions);
    return part;
}

function twilight(app, world) {
    const sheet=paintEvening();
    const removeHills=landscape(app,world);
    const texture = new Texture(app.graphicsDevice,{name:"Painted dusk sky",mipmaps:true,srgb:true,projection:TEXTUREPROJECTION_EQUIRECT});
    texture.setSource(sheet);
    const previousAtlas = app.scene.envAtlas;
    const reflectionSource = EnvLighting.generateLightingSource(texture, { size: 64 });
    const reflectionAtlas = EnvLighting.generateAtlas(reflectionSource, { size: 256, numReflectionSamples: 64, numAmbientSamples: 64 });
    app.scene.envAtlas = reflectionAtlas;
    reflectionSource.destroy();
    const material = finish("Dusk","#ffffff");
    material.useLighting=false;
    material.diffuse.set(0,0,0);
    material.emissive.set(1.02,1.04,1.24);
    material.emissiveMap=texture;
    material.cull=CULLFACE_NONE;
    material.update();
    const dome=solid(world,"Twilight sky","sphere",material,[0,0,26],[650,650,650]);
    dome.render.castShadows=false;
    return () => { app.scene.envAtlas = previousAtlas; removeHills();reflectionAtlas.destroy(); material.destroy(); texture.destroy(); };
}

function makeDuck(parent, row, slot, palette) {
    const pivot = group(parent, "Rail " + (row+1) + " · duck " + (slot+1));
    const scale = layout.rows[row].scale;
    pivot.setLocalScale(scale,scale,scale);
    const hits = [];
    const ellipsoid = (name,mat,pos,size) => {
        const part=solid(pivot,name,"sphere",mat,pos,size);
        hits.push(part);
        return part;
    };
    const body = slot ? palette.ivory : palette.amber;
    ellipsoid("Pressed tin body",body,[0,.18,0],[.73,.38,.20]);
    ellipsoid("Head",body,[.26,.42,.01],[.32,.32,.21]);
    ellipsoid("Bill",palette.red,[.44,.40,.025],[.26,.09,.14]);
    ellipsoid("Tail",body,[-.29,.25,0],[.25,.16,.16]).setLocalEulerAngles(0,0,-30);
    ellipsoid("Eye",palette.ink,[.30,.46,.10],[.043,.044,.026]);
    ellipsoid("Painted wing",palette.red,[-.045,.19,.10],[.32,.20,.03]);
    ellipsoid("Ivory wing marking",palette.ivory,[-.04,.19,.12],[.15,.10,.016]);
    solid(pivot,"Rail shoe","box",palette.brass,[0,-.08,0],[.12,.32,.1]);
    return {pivot,hits,row,slot,key:row+4*slot};
}

// Transform the sight ray into each ellipsoid's unit sphere space.
function pickDuck(ducks, origin, direction) {
    const wing = layout.curtain;
    const tWing = (wing.backZ - origin.z) / direction.z;
    const wingX = Math.abs(origin.x-mallardX + direction.x*tWing);
    const wingY = origin.y + direction.y*tWing;
    if (tWing > 0 && wingX >= wing.innerX && wingX <= wing.outerX && wingY >= wing.bottom && wingY <= wing.top) return null;
    const inverse=new Mat4();
    let nearest=Infinity, picked=null;
    for(const duck of ducks) {
        if(!duck.available) continue;
        for(const surface of duck.hits) {
            inverse.copy(surface.getWorldTransform()).invert();
            const o=inverse.transformPoint(origin), d=inverse.transformVector(direction);
            const a=d.dot(d), b=o.dot(d), c=o.dot(o)-.25, det=b*b-a*c;
            if(det<0) continue;
            const t=(-b-Math.sqrt(det))/a;
            if(t>0 && t<nearest) {nearest=t; picked=duck;}
        }
    }
    pickDuck.distance=nearest;
    return picked;
}

export function mountBooth(app,controller) {
    const world=group(controller.entity,"Carnival midway");
    const palette=Object.fromEntries(Object.entries({
        amber:"#efb548",ivory:"#ffe6aa",red:"#b2402b",brass:"#d4a45a",wood:"#8c5d3f",
        ink:"#291c22",coat:"#3a5f60",glove:"#ead6ad"
    }).map(([key,value])=>[key,finish(key,value)]));
    const camera=group(world,"Player camera");
    camera.addComponent("camera",{priority:20,fov:50,nearClip:.025,farClip:485,clearColor:new Color(.25,.17,.24)});
    // TAA keeps 50% of the reprojected history even on a whip turn, and that history has been
    // resampled every frame, so turning fast smeared the whole view. Lean on the new frame
    // sooner and harder in motion: 85% current from 24 px of movement a frame, while a still or
    // slowly drifting view still gets the full accumulation. The TAA pass re-sets its chunk
    // whenever it is rebuilt, so the map's set() applies the change every time.
    const tuneTaa = code => code
        .replace(/TAA_MOTION_BLEND(\s*:\s*f32)?\s*=\s*0\.5\s*;/, "TAA_MOTION_BLEND$1 = 0.85;")
        .replace(/TAA_MOTION_PIXELS(\s*:\s*f32)?\s*=\s*32\.0\s*;/, "TAA_MOTION_PIXELS$1 = 24.0;");
    for (const lang of [SHADERLANGUAGE_GLSL, SHADERLANGUAGE_WGSL]) {
        const chunks = ShaderChunks.get(app.graphicsDevice, lang);
        const set = chunks.set.bind(chunks);
        chunks.set = (name, code) => set(name, name === "taaResolvePS" && typeof code === "string" ? tuneTaa(code) : code);
        if (chunks.has("taaResolvePS")) chunks.set("taaResolvePS", chunks.get("taaResolvePS"));
    }
    const optics = new CameraFrame(app, camera.camera);
    optics.rendering.toneMapping = TONEMAP_ACES2;
    optics.rendering.samples = 1;
    optics.bloom.intensity = .065;
    optics.bloom.threshold = .86;
    optics.bloom.blurLevel = 6;
    optics.rendering.renderTargetScale = 1;
    // Strong sharpening offsets the softness TAA leaves on fast turns.
    // 4x MSAA was tried instead: much costlier, made the frame pacer hunt
    // between scales, and let thin detail shimmer.
    optics.rendering.sharpness = .7;
    optics.ssao.type = SSAOTYPE_COMBINE;
    optics.ssao.intensity = .4;
    optics.ssao.radius = 2.5;
    optics.ssao.power = 2;
    optics.ssao.samples = 8;
    optics.taa.enabled = true;
    // When the frame pacer lowers renderTargetScale, TAA resolves straight to
    // full resolution from the jittered history instead of the image being
    // stretched afterwards, so a lowered scale stays sharp while walking.
    optics.taa.upscale = true;
    optics.grading.enabled = true;
    optics.grading.contrast = 1;
    optics.grading.saturation = 1.06;
    optics.grading.tint = new Color(1, .96, .9);
    optics.colorEnhance.enabled = true;
    optics.colorEnhance.shadows = .25;
    optics.colorEnhance.highlights = -.05;
    optics.colorEnhance.vibrance = .15;
    optics.vignette.intensity = .14;
    optics.vignette.inner = .64;
    // Phone and tablet GPUs can't hold a steady frame with ambient occlusion over ~23 point
    // lights, and a low frame rate makes aiming feel choppy: drop SSAO there.
    if(lowPower) optics.ssao.type = SSAOTYPE_NONE;
    optics.update();
    // Point lights never cast shadows here, so the clustered shader needs no
    // shadow code (about 4 ms per frame on integrated GPUs), and a finer grid
    // means fewer lights tested per pixel.
    const lighting = app.scene.lighting;
    const previousLighting = {shadows: lighting.shadowsEnabled, cells: lighting.cells.clone()};
    lighting.shadowsEnabled = false;
    lighting.cells = new Vec3(32, 4, 24);
    const pacer = paceFrames(app, optics, lowPower ? {minScale: .5} : undefined);
    const clearSky=twilight(app,world);
    const previousAmbient=app.scene.ambientLight.clone();
    app.scene.ambientLight.set(.56,.535,.565);
    const sun=group(world,"Last light from the midway");
    sun.addComponent("light",{type:"directional",color:new Color(1,.81,.65),intensity:1.42,castShadows:true,shadowDistance:32,shadowResolution:2048,normalOffsetBias:.03,shadowType:4});
    sun.setEulerAngles(43,-28,-28);
    sun.light.shadowIntensity=.58;
    const bounce=group(world,"Warm canvas bounce");
    bounce.addComponent("light",{type:"directional",color:new Color(1,.87,.71),intensity:.45,castShadows:false});
    bounce.setEulerAngles(-32,128,22);
    // Pools of light along each deck and inside the two deeper fourth-row stalls.
    for(const [x,y,z,range,intensity] of [
        ...[-41,-28,-14,0,14,28,36].flatMap(x=>[5,16,43,56].map(z=>[x,4.5,z,9.5,.92])),
        [-37,5.15,10.6,9,2.85],[37,5.15,10.6,9,2.85],[34,4.8,50,12,1.65],[32.2,4.1,67.6,4.7,2.6],[32.2,3.7,62.1,5.8,1.35],
        ...[11.55,16.75,21.95].flatMap(x=>[[x,5.72,56.6,4.5,1.62],[x,4.2,82.4,5.4,2.62],
            [x,3.8,65,6.4,1.33],[x,3.8,74.2,7.5,1.52]]),
        ...[8.45,25.05].flatMap(x=>[61,68,76,82].map(z=>[x,3.3,z,5.4,1.74]))
    ]){
        const fill=group(world,"Carnival lantern wash");
        fill.setPosition(x,y,z);fill.addComponent("light",{type:"omni",color:new Color(1,.855,.67),range,intensity});
    }
    // Carousel and booth lighting, then a warm glow under the festoon strings down the avenue. The two at
    // x 6.5 and -7.10 light Ski Slopes and Hoopin' from high under the front of the roof, not at cabinet height,
    // so they no longer wash out the score screens.
    for(const [x,y,z,range,intensity] of [[0,3.05,63.8,6,2],[30.2,4.3,32.32,9,2.25],[30.2,4.2,41.42,8,1.65],[-36,4.8,50.3,11,1.5],[-18,4.8,50.3,11,1.5],[0,4.8,50.3,11,1.5],[18,4.8,50.3,11,1.5],[6.5,4.7,17.2,7.5,1.5],[-7.10,4.7,17.2,7.5,1.5],
        ...[-11.2,-6.9,-2.7,2.2,6.6,10.7].map(x=>[x,3.25,14.55,6.2,1.66]),
        ...[-34,-30.2,-25.05,-19.9,-15.9].map(x=>[x,3.25,44,6.35,1.78]),
        [-33,5.6,10.75,10,1.25],[-21,5.6,10.75,10,1.25],[-9,5.6,10.75,10,1.1],[9,5.6,10.75,10,1.1],[21,5.6,10.75,10,1.25],[33,5.6,10.75,10,1.25],
        ...[-39,-27,-15,-3,9,21,33].map(x=>[x,5.6,50.15,10,1.25])]) {
        const lantern=group(world,"Midway practical "+x+" "+z);
        lantern.setLocalPosition(x,y,z);
        lantern.addComponent("light",{type:"omni",color:new Color(1,.84,.63),range,intensity});
    }
    for(const x of [-3,3]) {
        const fill=group(world,"Booth reflector "+x);
        fill.setLocalPosition(x+mallardX,3.9,-.3);
        fill.addComponent("light",{type:"omni",color:new Color(1,.76,.48),range:7.2,intensity:2.15});
    }
    // The concealed footlights wash the painted panels and the lamp housings.
    for (const [name,x,y,z,range,intensity] of [
        ["Dead Ringers marquee glow",-30.2,5.9,17.5,5.5,3.0],["Bottling Co. marquee glow",30.2,5.9,17.5,5.5,3.0],["Dead Ringers lamps",-30.2,3.8,19,9,2.2],["Bottling Co. lamps",30.2,3.8,21,10,2.9],
        ["Dead Ringers peg wash",-30.2,3.3,19.6,7.5,2.0],["Dead Ringers front fill",-31.5,3.4,14.6,10,2.6],["Dead Ringers board light",-34.1,2.6,14.9,5,1.6],["Bottling Co. carousel wash",30.2,3.5,19.2,7,2.8],["Bottling Co. throwing lamp",30.2,3.2,16.6,5,1.7],
        ["Timber Creek marquee wash",-40.7,4.6,15.2,7,2.8],["Timber Creek deck lamp",-40.7,3.35,19.05,5.5,2.4],
        ["Timber Creek left lantern",-38.25,3.0,20.1,4.5,2.2],["Timber Creek right lantern",-43.15,3.0,20.1,4.5,2.2],["Timber Creek lake wash",-40.7,2.9,21.6,5,1.6],
        ["Fishbowl deck lights",-17.65,3.4,21.2,9,2.6],["Shipwreck lantern",-14.73,2.18,20.61,8,3.8],["Fishy marquee lamps",-17.65,5.3,15.4,7,3.1],
        // Critter Crack Shot (north row, faces south) and Basket Case (south row, faces north) swapped 2026-12-07.
        ["Woodland marquee",critterX,5.6,5.4,8,3],["Woodland footlights",critterX,3,1,10,3.7],["Woodland clearing",critterX,4.3,-8,12,2.8],["Woodland backdrop",critterX,5.2,-12,10,1.5],
        ["Basket Case lamps",basketX,4,22.5,9,4],
        ["Udder Field lamps",milkX,4,-1,9,4],
        ["Derby tide board",derbyX,3.7,-1.4,8,3.3],
        ["Derby frontage",derbyX,4.6,4.5,7,3.0],
        ["Paper Punch ceiling wash", stallX, 3.95, -.18, 7.5, 4.5],
        ["Heart lane footlight", stallX-3.25, 2.7, -1.85, 4.8, 3.25],
        ["Bolt lane footlight", stallX+3.25, 2.7, -1.85, 4.8, 3.25],
        ["Paper Punch marquee reflector", stallX, 4.6, 4.8, 6.4, 3.75],
        ["Frontage left", mallardX-3.2, 2.6, 4.3, 6.8, 2.15],
        ["Frontage right", mallardX+ 3.7, 3.5, 4.1, 6.8, 1.75],
        ["Stage reflector", mallardX, 3.2, -.5, 7.5, 1.75],
        ["Marquee reflector", mallardX, 6, 3.55, 5.8, .76],
        // The gallery's prize cases, moved up to the counter line (scripts/nudge-gallery-cases.mjs).
        ["Prize case left", mallardX-6.0, 3.9, 2.85, 3.3, 1.4],
        ["Prize case right", mallardX+ 5.95, 3.9, 2.85, 3.3, 1.4],
        // The Spilled Milk prize cases in the gaps either side of the booth (build_milk_prizes.py).
        ["Spilled Milk prize case left", milkX-5.92, 3.5, 3.7, 3.3, 1.4],
        ["Spilled Milk prize case right", milkX+5.92, 3.5, 3.7, 3.3, 1.4],
        // Under-hood washes for the awninged Sky Pop prize stands either side of that booth (midway_avenue.py, x +-6).
        // (Basket Case's side hutch was removed when it moved to the narrower south bay: scripts/strip-basket-hutch.mjs.)
        ["Sky Pop prize stand wash left", dartX-6, 2.85, 2.8, 2.6, 1.7],
        ["Sky Pop prize stand wash right", dartX+6, 2.85, 2.8, 2.6, 1.7],
        // Too Tired (BadYear Stadium, origin 30.2, 37.52 since the 2026-12-09 back-row move): the mural and field, the packed prize walls, the counter, the
        // marquee and the two prize stands beside the booth (Assets/Booth/Too Tired/build.py).
        ["Too Tired mural wash", 30.2, 4.2, 31.8, 7, 2.4],
        ["Too Tired left shelf wash", 26.4, 3.6, 35.2, 5.5, 2.4],
        ["Too Tired right shelf wash", 34.0, 3.6, 35.2, 5.5, 2.4],
        ["Too Tired counter lamps", 30.2, 3.6, 39.8, 6, 2],
        ["Too Tired marquee glow", 30.2, 6.2, 42.8, 5.5, 3],
        ["Too Tired stand wash left", 26.04, 2.9, 42.55, 3, 1.7],
        ["Too Tired stand wash right", 34.36, 2.9, 42.55, 3, 1.7],
        ["Too Tired field wash", 30.2, 3.4, 36.2, 7, 1.8],
        ["Too Tired poster wall right", 37.2, 3.2, 35.2, 6, 1.6],
        ["Frog Bog mural wash", FROG_X, 4.0, 33.3, 7, 2.4],
        ["Frog Bog left shelf wash", FROG_X-3.8, 3.4, 35.6, 5.5, 2.3],
        ["Frog Bog right shelf wash", FROG_X+3.8, 3.4, 35.6, 5.5, 2.3],
        ["Frog Bog pool wash", FROG_X, 3.7, 35.3, 7.5, 2.3],
        ["Frog Bog counter lamps", FROG_X, 3.4, 40.7, 6, 2],
        ["Frog Bog marquee glow", FROG_X, 6.3, 42.9, 5.5, 3],
        ["Frog Bog left prizes", FROG_X-4.24, 2.65, 42.7, 3, 1.5],
        ["Frog Bog right prizes", FROG_X+4.24, 2.65, 42.7, 3, 1.5],
        ["Frog Bog walk fill", FROG_X, 3.3, 44.6, 7, 1.6]
    ]) {
        const light = group(world, name);
        light.setLocalPosition(x,y,z);
        light.addComponent("light", {type:"omni", color:new Color(1,.85,.67), range, intensity});
    }
    const ducks=[];
    for(let row=0;row<4;row++) for(let slot=0;slot<2;slot++) ducks.push(makeDuck(world,row,slot,palette));
    palette.brass.useMetalness=true;
    palette.brass.metalness=.61;
    palette.brass.gloss=.72;
    palette.brass.update();
    const audio=gallerySound();
    const bulbs=new Map();
    let chaseTime=0;
    const steadyLights=window.matchMedia("(prefers-reduced-motion: reduce)");
    let panYaw=-.215, panPitch=.055, dragging=false, aiming=false, ads=0;
    const gun=group(camera,"Held gallery BB gun");
    gun.setLocalScale(.75,.75,.75);
    // Every model and every shared texture starts downloading the moment the midway mounts. The
    // welcome card (handle and rules) is up over the loading art the whole time, and its OK button is
    // the count: it opens the midway only once every booth is built and has drawn once, so the player
    // never walks into a half-built carnival.
    const download=new AbortController(), files=[], blobUrls=[], sharedDownloads=new Map();
    let loadFailed=false, allReady=false, lastByteAt=performance.now();
    const LOAD_TRIES=6, IDLE_MS=20000, SLOW_MS=8000, MAX_LOADS=6;
    const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    // At most six files in flight, midway first, then each booth model followed by its textures in mount
    // order. Booths then finish one after another and build while the rest download, and no request sits
    // queued in the browser (HTTP/1.1 hosts allow six connections) where the idle deadline would cut it.
    const slots={active:0,queue:[],seq:0};
    const pumpSlots=()=>{
        while(slots.active<MAX_LOADS&&slots.queue.length) {
            slots.queue.sort((a,b)=>a.rank-b.rank||a.seq-b.seq);
            slots.active++;slots.queue.shift().start();
        }
    };
    // Ranked once the whole first wave has been asked for, so the midway goes out first.
    const takeSlot=rank=>new Promise(start=>{slots.queue.push({rank,seq:slots.seq++,start});queueMicrotask(pumpSlots);});
    const freeSlot=()=>{slots.active--;pumpSlots();};
    // Streams one file with an idle deadline (reset by every chunk) and retries with backoff and jitter.
    // The count for a file never goes back: a retry holds it until the new attempt passes the old mark.
    async function downloadBytes(url,file,rank) {
        for(let attempt=1;;attempt++) {
            await takeSlot(rank);
            if(download.signal.aborted){freeSlot();throw new Error("loading stopped");}
            const attemptAbort=new AbortController(), stop=()=>attemptAbort.abort();
            download.signal.addEventListener("abort",stop,{once:true});
            let timer;
            const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>attemptAbort.abort(),IDLE_MS);};
            try {
                arm();
                const response=await fetch(url,{signal:attemptAbort.signal});
                if(!response.ok||!response.body) throw new Error(`HTTP ${response.status}`);
                // Content-Length is the compressed size when the server sends brotli/gzip,
                // so prefer the decoded size our server reports.
                const expected=Number(response.headers.get("X-Decoded-Length"))||
                    (response.headers.get("Content-Encoding")?0:Number(response.headers.get("Content-Length")))||0;
                if(!file.size&&expected){file.size=expected;}
                const reader=response.body.getReader(), parts=[];let got=0;
                for(;;) {
                    const {done,value}=await reader.read();
                    if(done) break;
                    arm();parts.push(value);got+=value.length;lastByteAt=performance.now();
                    if(got>file.loaded){file.loaded=Math.min(got,file.size||got);showLoading();}
                }
                if(expected&&got!==expected) throw new Error(`got ${got} of ${expected} bytes`);
                file.loaded=file.size=got;showLoading();
                return parts;
            } catch(error) {
                if(download.signal.aborted) throw error;
                if(attempt>=LOAD_TRIES) {console.error(`Could not download ${file.name}:`,error);loadingFailed(file.name);throw error;}
                console.warn(`Retrying ${file.name} (attempt ${attempt} failed):`,attemptAbort.signal.aborted?"no bytes for "+IDLE_MS/1000+" s":error.message);
            } finally {clearTimeout(timer);download.signal.removeEventListener("abort",stop);freeSlot();}
            await sleep(Math.min(8000,400*2**attempt)*(.75+Math.random()*.5));
        }
    }
    const track=(name,size)=>{const file={name,loaded:0,size:size||0};files.push(file);return file;};
    // Shared textures (models/shared) are fetched alongside the model that names them, once each,
    // and handed to shared-textures.js when the model's parser asks for them.
    function fetchShared(hash,rank=2) {
        const url=sharedTextureUrl(hash);
        if(!url||sharedDownloads.has(url)) return;
        const file=track(hash,modelManifest.shared[hash]);
        const bytes=downloadBytes(url,file,rank).then(parts=>new Blob(parts).arrayBuffer());
        bytes.catch(()=>{});
        sharedDownloads.set(url,bytes);
    }
    useSharedFetch(url=>{
        if(!sharedDownloads.has(url)) {const hash=Object.keys(modelManifest.shared).find(h=>sharedTextureUrl(h)===url);if(hash)fetchShared(hash);}
        return sharedDownloads.get(url)||Promise.reject(new Error(`Shared texture ${url} is not in the manifest`));
    });
    function fetchModel(url) {
        const name=String(url).split("/").pop().replace(/(?:-[\w-]{8})?\.glb(?:\?.*)?$/,"");
        const entry=modelManifest.models[name];
        const file=track(name+".glb",entry?.size), rank=name==="midway"?0:name==="counter-props"?1:2;
        const blob=downloadBytes(url,file,rank).then(parts=>{
            const blobUrl=URL.createObjectURL(new Blob(parts,{type:"model/gltf-binary"}));
            blobUrls.push(blobUrl);
            return blobUrl;
        });
        for(const hash of entry?.shared||[]) fetchShared(hash,rank);
        return blob;
    }
    const dairyAsset=new Asset("Udder Field Blender prizes","container",{url:dairyPrizesUrl,filename:"udder-field.glb"});
    const dairyLoaded=fetchModel(dairyPrizesUrl).then(url=>new Promise((resolve,reject)=>{
        dairyAsset.file={url,filename:"udder-field.glb"};
        dairyAsset.once("error",reject);
        dairyAsset.once("load",()=>{
            if(!download.signal.aborted){
                const scenery=dairyAsset.resource.instantiateRenderEntity();
                world.addChild(scenery);scenery.setLocalPosition(milkX,0,0);
            }
            resolve();
        });
        app.assets.add(dairyAsset);app.assets.load(dairyAsset);
    }));
    // Spare BB guns and jars of BBs on the bar ends, shared by Mallard Lake (x 0) and Paper Punch.
    const counterAsset=new Asset("Counter BB guns and jars","container",{url:counterPropsUrl,filename:"counter-props.glb"});
    const countersLoaded=fetchModel(counterPropsUrl).then(url=>new Promise((resolve,reject)=>{
        counterAsset.file={url,filename:"counter-props.glb"};
        counterAsset.once("error",reject);
        counterAsset.once("load",()=>{
            if(!download.signal.aborted){
                for(const x of [mallardX,stallX]) {
                    const props=counterAsset.resource.instantiateRenderEntity();
                    world.addChild(props);props.setLocalPosition(x,0,0);
                }
            }
            resolve();
        });
        app.assets.add(counterAsset);app.assets.load(counterAsset);
    }));
    const rides=mountRides(app,world,group,camera,fetchModel,audio);
    const removeDetails=mountDetails(app,world,group,solid,finish);
    const removePassage=mountPassage(app,world,group,solid,finish);
    const removeWalkups=mountWalkups(app,world,group,solid,finish);
    const removeMilkField=dressMilkField(app,world,group,solid,finish);
    const milk=mountMilk(world,group,solid,finish,audio,app);
    const rings=["peg","bottle"].map(id=>mountRings(app,world,group,finish,fetchModel,id,audio));
    rings.push(mountBeaver(app,world,group,fetchModel,audio));
    rings.push(mountFishbowl(app,world,group,fetchModel,audio));
    rings.push(mountSkiSlopes(app,world,group,solid,finish,fetchModel,audio),mountHoopin(app,world,group,solid,finish,fetchModel,audio));
    const football=mountTooTired(app,world,group,solid,finish,fetchModel,audio);
    const prizeDarts=[false,true].map(grid=>mountPrizeDarts(app,world,group,solid,finish,football,audio,grid,fetchModel));
    const [backroad,bombs]=[true,false].map(wheel=>mountMidwayPair(app,world,group,solid,finish,fetchModel,audio,wheel));
    // Frog Bog has its own modelled booth and mallet game now; fair-games.js still builds Dine & Dash.
    const fairGames=[mountFrogBog(app,world,group,fetchModel,audio),mountFairGame(app,world,group,solid,finish,audio,fetchModel)];
    const fourth=[true,false].map(camp=>mountFourth(app,world,group,solid,finish,fetchModel,audio,camp));
    for(const duck of [true,false])fourth.push(mountHarbor(app,world,group,solid,finish,fetchModel,audio,duck));
    for(const pond of [true,false])fourth.push(mountFields(app,world,group,solid,finish,fetchModel,audio,pond));
    const bingo=mountBingo(app,world,group,solid,finish,audio,()=>ui);
    fourth.push(bingo);
    rings.push(...fourth,football,...prizeDarts,...[backroad,bombs].filter(Boolean),...fairGames);
    const dunk=mountDunk(app,world,group,solid,finish,fetchModel,audio);
    rings.push(dunk);
    const timers=mountTimers(app,world,group,solid,finish,rings,controller);
    const nearRing=()=>player.z>=3.8&&player.z<5.4 && Math.abs(player.x-dunk.x)<5.75?dunk:rings.find(b=>b!==dunk && (fourth.includes(b)?player.z>56.2&&player.z<59: (b===football || b===backroad || b===bombs || fairGames.includes(b) || prizeDarts.includes(b)) ? player.z>41.45 && player.z<43.7 : player.z>16 && player.z<18.1) && Math.abs(player.x-b.x)<(b.reach??4.7));
    const critters=mountCritters(app,world,group,fetchModel,audio,solid,finish);
    const barn=mountBasket(app,world,group,solid,finish,fetchModel,audio);
    const darts=mountDarts(app,world,group,solid,finish,audio);
    let basket=barn;
    const derby=mountDerby(app,world,group,solid,fetchModel,audio);
    const paper=mountPaperStall(app,world,gun,group,solid,fetchModel,audio);
    const hall=mountHallBoard(app,world,group,solid,finish);
    // CC Token Pusher (prototype): a four-player machine in the middle of each midway's walkway.
    const pavilion=mountTop(app,world,group,solid,finish,audio,()=>scores,fetchModel);
    // CARNIVAL CRACKSHOT bulb-lettered marquees hung on the two entrance arches.
    mountArchMarquees(app,world,bulbs);
    const pusher=mountCoinPusher(app,world,group,solid,finish,audio,fetchModel,()=>scores);
    const prizeCounter=mountPrizeCounter(app,world,group,solid,finish,audio,fetchModel,()=>scores);
    // The skateboard and BB gun, once won at the Prize Counter (midway-toys.js).
    const toys=mountToys(app,{camera,prizeCounter,scores:()=>scores,audio,bulbs:festoonBulbs(),ground:platformHeight});
    const bead=solid(world,"Arcade shot glint","sphere",palette.ivory,[0,0,0],[.025,.025,.025]);
    bead.enabled=false;
    const shotFrom=new Vec3(), shotTo=new Vec3();
    // Hit sparks: a pool of tiny unlit streaks that fly off the tin, fall and fade,
    // plus a brief warm flash light at the impact.
    const sparkMat=new StandardMaterial();
    sparkMat.useLighting=false;
    sparkMat.diffuse.set(0,0,0);
    sparkMat.emissive.set(1,.72,.32);
    sparkMat.emissiveIntensity=7;
    sparkMat.update();
    const sparks=Array.from({length:22},(_,i)=>{
        const e=group(world,"Hit spark "+i);
        e.addComponent("render",{type:"box",material:sparkMat,castShadows:false});
        e.enabled=false;
        return {e,vel:new Vec3(),life:0,max:1};
    });
    const sparkLight=group(world,"Hit spark flash");
    sparkLight.addComponent("light",{type:"omni",color:new Color(1,.78,.45),range:1.6,intensity:0});
    let sparkFlash=0;
    const sparkLook=new Vec3();
    function sparkBurst(point,dir) {
        for(const s of sparks) {
            const spread=new Vec3(Math.random()-.5,Math.random()*.9-.2,Math.random()-.5).normalize();
            s.vel.copy(dir).mulScalar(-(1.2+Math.random()*1.6)).add(spread.mulScalar(1.4+Math.random()*2.2));
            s.e.setPosition(point);
            s.life=s.max=.2+Math.random()*.25;
            s.e.enabled=true;
        }
        sparkLight.setPosition(point.x-dir.x*.12,point.y-dir.y*.12,point.z-dir.z*.12);
        sparkFlash=1;
    }
    function updateSparks(dt) {
        sparkFlash=Math.max(0,sparkFlash-dt*12);
        sparkLight.light.intensity=3.5*sparkFlash;
        for(const s of sparks) {
            if(!s.e.enabled) continue;
            s.life-=dt;
            if(s.life<=0){s.e.enabled=false;continue;}
            s.vel.y-=9.8*dt;
            const p=s.e.getPosition().clone().add(s.vel.clone().mulScalar(dt));
            s.e.setPosition(p);
            sparkLook.copy(p).add(s.vel);
            s.e.lookAt(sparkLook);
            const k=s.life/s.max, len=Math.min(.07,s.vel.length()*.016);
            s.e.setLocalScale(.005*k+.0015,.005*k+.0015,len*k+.006);
        }
    }
    let shotAge=1;
    const host=document.createElement("div");
    document.body.append(host);
    const ui=host.attachShadow({mode:"open"});
    ui.innerHTML=controls;
    const power=ui.getElementById("power"), powerRest=power.querySelector(".rest"), powerGreen=power.querySelector(".green"), powerLabel=ui.getElementById("power-label");
    const action=ui.getElementById("action"), hud=ui.getElementById("hud"), message=ui.getElementById("message"), sight=ui.getElementById("sight"), prompt=ui.getElementById("prompt");
    const walkup=ui.getElementById("walkup"), walkupBooth=ui.getElementById("walkup-booth"), walkupVerb=ui.getElementById("walkup-verb");
    const walkupPress=ui.getElementById("walkup-press"), walkupKey=ui.getElementById("walkup-key");
    const leave=ui.getElementById("leave"), scope=ui.getElementById("scope"), reticle=ui.getElementById("reticle");
    const card=ui.getElementById("card"), cardTitle=ui.getElementById("card-title"), cardTagline=ui.getElementById("card-tagline");
    const cardRules=ui.getElementById("card-rules"), cardOk=ui.getElementById("card-ok"), cardFine=ui.getElementById("card-fine");
    const cardName=ui.getElementById("card-name"), handleInput=ui.getElementById("handle"), handleNote=ui.getElementById("handle-note");
    const cardTabs=ui.getElementById("card-tabs"), cardClose=ui.getElementById("card-close");
    // The welcome card's credits (who made it, links to the channel and site) and the dev note under it.
    const cardCredits=ui.getElementById("card-credits"), cardDev=ui.getElementById("card-dev");
    // Welcome card: a returning player pastes the Locker key from their other computer or browser.
    const cardKey=ui.getElementById("card-key"), keyInput=ui.getElementById("key-input"), keyNote=ui.getElementById("key-note");
    const keyHelp=keyNote.textContent, keyBoxAllowed=import.meta.env.VITE_RELEASE_PREVIEW!=="1";
    ui.getElementById("made-by-logo").src=new URL("./tmwb-stadium-carnival.png",import.meta.url).href;
    const creditsContent=ui.getElementById("credits-content"), menuCredits=ui.getElementById("menu-credits");
    buildCredits(creditsContent,new URL("./tmwb-stadium-carnival.png",import.meta.url).href);
    const gameMenu=ui.getElementById("game-menu"), menuToggle=ui.getElementById("menu-toggle");
    const menuOptions=ui.getElementById("menu-options"), menuSettings=ui.getElementById("menu-settings");
    // How To Play: shown once the welcome card closes (unless the player ticked it off) and from the game menu.
    const menuHowto=ui.getElementById("menu-howto"), howtoSkipRow=ui.getElementById("howto-skip-row"), howtoSkip=ui.getElementById("howto-skip");
    const HOWTO_SKIP_KEY="crackshot.howtoSkip";
    const howtoSkipped=()=>{try{return localStorage.getItem(HOWTO_SKIP_KEY)==="1";}catch{return false;}};
    const lockerOpen=ui.getElementById("locker-open"), settingsContent=ui.getElementById("settings-content");
    const settingsKeys=ui.getElementById("settings-keys");
    let activeKeyRows=null;
    const scores=createScoreboard();
    // How-to-play cards. The welcome card opens the midway; each booth's card starts its round on OK.
    const briefings={
        welcome:{title:"Carnival Crackshot",tagline:"Games of skill on the midway. Win yourself a prize!",ok:"OK · Open the midway",
            rules:[["Mouse","Look around. Click the midway to grab the mouse, Esc to let go"],["W A S D","Walk where you look. Hold Shift to hurry"],
                   ["E","Play the booth you are nearest"],["Tab","Open your Prize Locker"],["O","Game menu and settings"],["M","Music on or off"]],
            fine:import.meta.env.VITE_RELEASE_PREVIEW==="1"?"Your OpenGame name goes on the leaderboards. Each booth explains its own game when you step up.":"Your handle goes on the leaderboards. Each booth explains its own game when you step up."},
        howto:{title:"How To Play",tagline:"Win stuffies, earn tickets and fill your Prize Locker.",ok:"OK · Let's go!",rules:[],
            fine:"Open this card again any time from the game menu. Esc closes."},
        mallard:{title:"Mallard Lake",tagline:"Knock the tin ducks off their rails before the bell.",ok:"OK · Let's play!",
            rules:[["LMB","Fire the BB gun at a passing duck"],["RMB","Hold to aim down the sights"],["R","Reload: six BBs a load, 24 in all"],
                   ["Score","Bottom row 10, then 20, 30 and 40 up top. 60 seconds on the clock"],
                   ["Tickets","1,200+ points win 10 tickets · 800+ win 4"]],
            fine:"Esc steps away from the counter."},
        paper:{title:"Paper Punch",tagline:"Punch every bit of the red shape out with your BBs.",ok:"OK · Let's play!",
            rules:[["LMB","Fire. Every BB punches a hole"],["1 · 2 · 3","Semi, three-shot Burst or full Automatic"],["RMB","Hold to use the iron sights"],
                   ["Score","Points for every bit of red your BBs punch away. A hit that also tears white paper pays half"],
                   ["No cheating","Shooting just the outline so the middle drops out does not pay: red that falls away scores nothing"],
                   ["Prizes","Punch 99% of the red to win the most tickets; 88% still pays. Hit 99% with 10 BBs left for 5 bonus tickets"]],
            fine:"The trolley brings your sheet back to the counter when you are done. Esc steps away."},
        milk:{title:"Spilled Milk",tagline:"Knock down as many bottles as you can in one minute",ok:"OK · Play ball",rules:[["60 seconds","Unlimited baseballs. Clear the stand and a fresh stack is racked, so keep throwing until the clock runs out."],["Throw","Hold RMB to zoom. Hold LMB and drag the mouse back to set power, then release to throw. More pull is more power, but pulling into the red veers wildly. Play the center lane."],["Score","100 per bottle · +150 for clearing the stand · +250 more if one baseball does it. A bottle lying on the board still counts as standing."],["Tickets","1,500 points wins 10 tickets · 800 wins 4"]],fine:"Try hitting the base of the pyramid. Esc steps away."},
        ...Object.fromEntries(rings.map(b=>[b.id,{title:b.title,tagline:b.id==="peg"?"Dead Ringers":"Crackshot Bottling Co.",ok:"Step up",rules:b.id==="peg"?[["60 seconds","Unlimited rings. Ring the brass-capped pegs for the value painted under each one: 1 to 50."],["Throw","Aim, hold the left mouse button for power, then release. The big numbers sit in the thick of the pegs, so only a clean shot threads them."],["Prizes","75 points wins 4 tickets (an alley token) · 150 wins 10 and a diamond ring plush · 250 wins 15 and the giant faceted diamond"]]:[["60 seconds","Unlimited rings. Ring each moving bottle for 100 points, and the seven brown bonus bottles for 500 each; a ring that tumbles off keeps bouncing between bottles."],["Throw","Aim, hold the left mouse button for power, then release."],["Prizes","3 bottles win 4 tickets · 5 win 10 and a soda bottle plush · 8 win 15 and the jumbo bottle plush"]],fine:"Throws released before the bell can still score."}])),
        beaver:{title:"Beat-A-Beaver",tagline:"Timber Creek Logging Camp",ok:"Pick up the mallet",rules:[["60 seconds","Beavers pop out of the nine stumps at random. Aim the mallet and click or tap to bonk 'em on the noggin."],["Faster and faster","They duck back quicker as the minute runs down, and up to three come up at once."],["Prizes","45 beavers win a plush log and 4 tickets. More than 60 win a plush beaver and 10 tickets."]],fine:"Each beaver counts once per appearance."},
        critter:{title:"Critter Crack Shot",tagline:"Woodland Hideaway",ok:"Step up",rules:[
            ["60 seconds","Hit the chest bullseye before the critter ducks away. Any ring scores. Body hits leave it standing."],
            ["Points","Burrows pay 50. Rocks and the log pay 100. Tree peeks, the birds and the fish leaping from the creek pay 150. The little squirrels on the ground and stumps carry the smallest bullseyes and pay 200. A shot in the red center rings the bell and adds a "+CRITTER_BULL_BONUS+" bonus."],
            ["LMB","Fire an unlimited supply of BBs."],["RMB","Hold to aim down the sights."],["1 · 2 · 3","Choose semi, three-round burst or automatic fire."],
            ["Prizes","800 points earns 4 tickets. 1,500 earns 10 tickets and the woodland bear prize."]],fine:"Each critter scores once per appearance."},
        ski:{title:"Ski Slopes",tagline:"Alpine bowling club",ok:"Hit the slopes",rules:[["Nine balls","Move the mouse to line the ball up on the deck. Hold LMB, push the ball up the lane and let go. A faster push rolls harder, and the angle of the push steers it. If every push rolls too soft or too hard, set Push speed at the top left."],["Scoring","The gutter pays 10 and the hole inside the big ring 20. The cups pay 30, 40 and 50, and the two corner cups pay 100. A ball that doesn't clear the hop rolls back to you to roll again."],["Prize shelf","200 wins 4 tickets and a snowy mountain plush · 270 wins 6 and a snowman · 360 wins 10 and the abominable snowman."]],fine:"Too soft drops short into the 10. Too hard flies past the 50 into the backstop."},
        ...Object.fromEntries(prizeDarts.map(b=>[b.id,{title:b.title,tagline:b.id==="griddarts"?"Number Knockout":"Public House",ok:b.id==="griddarts"?"Start 60 seconds":"Start five rounds",rules:[["Target",b.id==="griddarts"?"25 darts, 60 seconds. Release in green during a straight forward push. A sideways finish steers the dart; a pause or off-green release scores zero. Every hit tears its square. Adjust Dart sensitivity to suit your mouse.":"Throw three darts at each of five distances. Inspect your board between rounds. All 15 throws count. Inner bulls score 50 and count as bullseyes."],["Throw","Aim, hold LMB, push straight forward, then release in the green power band. Sideways drift steers the dart. Weak throws land low and hard throws fly high."],["Tickets",b.id==="griddarts"?"250 points earns 2 tickets. 500 earns 4. 800 earns 10.":"100 points earns 2 tickets. 175 earns 4. 250 earns 10."]],fine:b.id==="griddarts"?"Darts released before the buzzer count.":"Three darts per round."}])),
        football:{title:"Too Tired",tagline:"BadYear Stadium",ok:"Take the snap",rules:[["60 seconds","Throw as many complete passes as you can through the swinging tire in your lane."],["Pass","Aim where the tire will be. Hold LMB for a faster spiral and release to throw."],["Prizes","17 completes earn a tire plush and 4 tickets. At 20, win a football plush and 10 tickets. At 30, add your lane’s helmet plush."]],fine:"Passes already in flight at the whistle count."},
        backroad:{title:"Backroad Plinking",tagline:"County Route 08",ok:"Start 60 seconds",rules:[["Score","Eight moving targets. Outer ring 5, inner ring 20, bullseye 50. Each bull adds 15% wheel speed and 5% sign speed."],["Controls","LMB fires. 1 Semi / 2 Burst / 3 Automatic. R reloads. Empty magazines reload automatically."]],fine:"20 BBs per load. Highest 60-second score wins."},
        frogbog:{title:"Frog Bog",tagline:"Lily Pad Swamp",ok:"Play for 90 seconds",rules:[["Aim","Point at the water. The launcher turns to face the green ring."],["Mallet","Hold LMB to raise the mallet. Let go while the power bar is in the green to land on the ring. Too soft falls short, too hard sails long."],["Score","Unlimited frogs. Each frog still on a pad when the last shot settles counts once."],["Bumping","Land on top of a frog and you knock it into the bog. Land close beside one and you shove it outward."],["Tipping","Frogs on one side tip a pad; balance them across it and it holds. Watch the lean. Big pads float 4 frogs, small ones 3."],["Speed","Every frog that lands speeds its pool's pads up a little."],["Prizes","Keep 3 frogs for the frog plush, 6 for the snake or 10 for the giant fly."]],fine:"Choose your pool by walking up to its launcher."},
        dinedash:{title:"Dine & Dash",tagline:"Oscar's Diner",ok:"Take ten balls",rules:[["Throw","Aim, hold LMB, pull straight down for power and release. Pulling sideways steers your throw."],["Break","Above 50% power, a hit inside the gold ring breaks the plate. Rim hits only spin."],["Score","A broken plate scores its number plus 10 for centre or 4 for an off-centre break. Spun plates score nothing."],["Prizes","100 points wins 2 tickets, 200 wins 4, and 300 wins 10, each with a plush."]],fine:"Ten throws in 60 seconds."},
        duckpin:{title:"What The Duck?",tagline:"Tell Feather Lanes",ok:"Bowl ten frames",rules:[["Roll","Aim across the pin deck. Hold and release for speed. The center rolls faster than the edges."],["Three tries","Strike adds your next two rolls. Spare adds the next one. A third-ball clear is 10. Earn bonus balls in frame ten."],["Tickets","Each bowling point earns 10 arcade points. Every 100 arcade points pays a ticket."]],fine:"30 feet from foul line to head pin"},
        dunk:{title:"Dunk Unk",tagline:"World Wide Bath Time!",ok:"Play ball",rules:[["Three baseballs","Aim at the red centre and hold LMB. Push straight up and release in the green band."],["Trip the latch","A weak throw or an edge hit leaves Unk dry. Each dunk moves you back five feet."]],fine:"A fast finish adds power. Watch the gauge as you push."},
        bingo:{title:"Bingo Battle",tagline:"Champion's Hall BINGO",ok:"Roll for bingo",rules:[["Take turns","Aim across the spinning table. Hold for speed and release. Each card has 24 of 36 numbers. Only matching cards get marked. Claimed holes close until the next game."],["Beat the house","First line across, down or diagonal wins. FREE counts. Three house cards play along. Only players roll."]],fine:"Local play · Best card pays once to this locker · First bingo ends play."},
        broadside:{title:"Broadside",tagline:"Jacob's Armada",ok:"Take 20 shots",rules:[["Aim","Hold to build power. Release to lock aim and light the 0.55 s fuse. The aim circle swells and shrinks: the ball lands anywhere inside it, so fire when it is tight. Lead the hull and allow for drop. Sails and holes pay nothing."],["Three hits sink a ship","Five zones pay 65 down to 15. Aim at the waterline. Medium ships pay 25% more, small ships 50% more."],["Cumulative prizes","2 ships for a cutlass · 4 for a pirate ship · 6 for a kraken"]],fine:"Prizes go by ships sunk."},
        luckyducks:{title:"Lucky Ducks",tagline:"Flynn Farms Pond",ok:"Go fishing",rules:[["One minute","Hold the button to lower the hook. Follow a duck and release over its loop. Hook as many as you can before the clock on the back wall runs out."],["Flip to reveal","Every duck has a number on the bottom. Your score is all of them added up. Three gold ducks hide 100, 150 and 300."],["Prizes","600 for a duck · 1200 for a fish · 1800 for a hay bale"]],fine:"60 seconds, unlimited catches."},
        onpoint:{title:"On Point",tagline:"Tuck's Target Range",ok:"Enter the range",rules:[["Draw","Hold for power and release in green. Watch the wind and the moving target."],["Five rounds","Five shots each at still, swinging, crossing and retreating targets. Finish with three hits on the pop-up. Only the faces score."],["Score","Inner bull 5 · Outer bull 4 · Other rings 1–3. Earn crossed arrows at 20, the honey beaver at 45 and the woodland fox at 75."]],fine:"Points add up across all five rounds."},
        axemarks:{title:"Axe Marks The Spot",tagline:"Sequoia Logging Camp",ok:"Throw for 45 seconds",rules:[["Throw","Lead your moving round. Hold LMB and pull DOWN. Sideways movement steers. Release in green."],["Score","Outer ring 1 to bullseye 5. Bad rotation or a wall hit scores zero."],["Plush prizes","6 points for an axe · 12 for a stump · 17 for a blue ox"]],fine:"Unlimited throws. Three or more bullseyes add 25% to all bullseye points."},
        soccerpunch:{title:"Soccer Punch",tagline:"Midway Athletic",ok:"Kick for 90 seconds",rules:[["Kick","Aim past the keeper, hold LMB and push the mouse forward, then release. Push speed is power: green is clean, past it the ball flies high and wild. Finish the push sideways to curl it."],["Goal","The points are painted on the net: Center 1 · Sides 2 · Corners 3. Saves and misses score zero."],["Score","Your goal points × the number of goals you score. The board over the goal flips the clock, goals and score."],["Plush prizes","25 ball · 100 glove · 300 trophy"]],fine:"90 seconds, unlimited kicks. The ball moves to the next penalty mark after every kick."},
        bombsaway:{title:"Bombs Away",tagline:"U.S. Army Air Forces",ok:"Toss for 60 seconds",rules:[["Toss","Aim, hold LMB for power, release to lob. Bags slide after touchdown."],["Bags","Unlimited bags. Every hole adds its value. A direct landing earns 25% extra."]],fine:"The hole the bag enters determines the score."},
        hoops:{title:"Hoopin'",tagline:"Geckos vs. Opossums, tip-off tonight",ok:"Take the court",rules:[["60 seconds","Make as many baskets as you can. Aim at either rim with the mouse, and aim higher on the board for a higher arc. Each ball rolls back down the net to the counter, ready to shoot again."],["Hold and let go","Hold LMB. The meter fills, then runs back. Let go in the green: early drops short, late flies long. Hard shots can bank in."],["Prize shelf","5 baskets wins 4 tickets and a basketball plush · 8 baskets wins 10 tickets and a Gecko or Opossum mascot."]],fine:"A higher arc gives you a wider green. Shots in the air at the buzzer still count."},
        fish:{title:"Something's Fishy",tagline:"Goldfish Gulch",ok:"Step up",rules:[["60 seconds","Land a ping pong ball in an empty bowl for 100 points. Each bowl counts once."],["Throw","Aim at a bowl, hold for power and let go in the middle of the meter."],["Prizes","800 points wins 4 tickets. 1,000 wins 10 tickets and a goldfish plush."]],fine:"Balls released before the bell count."},
        basket:{title:"Basket Case",tagline:"Make the softball stay in the bushel",ok:"OK · Play ball",rules:[["60 seconds","Land as many softballs in the center bushel as you can. Each one that stays in earns 100 points."],["Underhand toss","Aim with the mouse. Hold LMB for power, then release. A gentle lob just inside the near rim sticks best."],["Prizes","3 kept: chick plush + 4 tickets · 6 kept: sheep plush + 10 · 10 kept: grand prize corn cob + 15"]],fine:"Balls that ring the rim and hop out do not count. Esc steps away."},
        darts:{title:"Sky Pop",tagline:"Pop as many balloons as you can in one minute",ok:"OK · Throw darts",
            rules:[["60 seconds","Unlimited darts. Pop every coloured balloon for a fresh wall"],["LMB","Aim high, hold to build power, release to throw. Top of the green flies truest. Hold RMB to zoom"],["Pops","Large 100 · Medium 150 · Small 250 · Three in a row +100"],["Black","Black balloons cost 200 points and break your streak"],["Surprises","Three balloons burst with confetti for 500 extra. Some hide tickets"],["Tickets","2,800–2,999 pts win 4 tickets · 3,000+ wins 10"]],
            fine:"Yellow is weak and drops short. Red is wild, but hard enough to pop a dull dart. Esc steps away."},
        derby:{title:"Splash & Dash",tagline:"Race your lobster to the top of the board!",ok:"OK · Let's race!",
            rules:[["Lane 3","That lobster is yours"],["LMB","Hold to spray water at your target"],["Aim","Keep the jet on the bullseye to push your lobster up"],
                   ["RMB","Zoom in. First lobster to the top wins the race"],["Tickets","Win the race for 10 tickets · reach 90% of the way for 4"]],
            fine:"Esc steps away from the counter."}};
    let briefing=null;
    // The shared card: how-to-play cards, the end-of-round card (with tabs) and the Hall of Fame all use it.
    let panel=null, roundLogged=false, resultShown=false, resultWait=0, lastResult=null;
    function setNote(text,bad=false){handleNote.textContent=text;handleNote.className=bad?"bad":"";}
    function paintRows(rows, target=cardRules) {
        if(target===cardRules)cardRules.className="stats";
        target.replaceChildren(...rows.map(r=>{
            const li=document.createElement("li");
            if(r.type==="head"){li.className="head";li.textContent=r.text;return li;}
            if(r.key){
                const key=document.createElement("input");
                key.className="locker-key";key.readOnly=true;key.value=r.key;key.size=24;
                key.setAttribute("aria-label",r.keyLabel);
                key.addEventListener("focus",()=>key.select());
                li.append(key);return li;
            }
            // The Locker's picture grid (locker.js): a shelf of tiles per group, silhouettes for the ones not won.
            if(r.type==="shelves"){li.className="shelves";
                // The name over the tile under the pointer (or keyboard focus), won or not. One label per grid, kept
                // inside the grid's width and flipped below the tile when the tile is at the top of the scroll.
                const tip=document.createElement("span");tip.className="tile-tip";tip.hidden=true;li.append(tip);
                const showTip=b=>{tip.textContent=b.dataset.name;tip.hidden=!b.dataset.name;if(tip.hidden)return;
                    const w=li.clientWidth, tw=tip.offsetWidth, x=b.offsetLeft+b.offsetWidth/2-tw/2;
                    const room=b.getBoundingClientRect().top-cardRules.getBoundingClientRect().top;
                    tip.style.left=Math.max(0,Math.min(w-tw,x))+"px";
                    tip.style.top=(room<tip.offsetHeight+8?b.offsetTop+b.offsetHeight+4:b.offsetTop-tip.offsetHeight-4)+"px";};
                const hideTip=b=>{if(tip.textContent===b.dataset.name)tip.hidden=true;};
                for(const g of r.groups){const shelf=document.createElement("div"),tiles=document.createElement("div");shelf.className="shelf";tiles.className="tiles";
                    if(g.title){const t=document.createElement("span");t.className="shelf-title";t.textContent=g.title;shelf.append(t);}
                    for(const it of g.items){const b=document.createElement("button"),im=document.createElement("img"),c=document.createElement("span");
                        b.className="tile"+(it.earned?"":" locked")+(it.selected?" sel":"");b.dataset.name=it.title||"";b.setAttribute("aria-label",(it.title||"")+(it.earned?", "+it.count:", not won yet"));
                        im.src=it.img;im.alt="";im.draggable=false;c.className="count";c.textContent=it.count||"";
                        b.append(im,c);b.addEventListener("click",()=>{audio.sfx("cardClick");it.onClick?.();});
                        b.addEventListener("pointerenter",()=>showTip(b));b.addEventListener("focus",()=>showTip(b));
                        b.addEventListener("pointerleave",()=>hideTip(b));b.addEventListener("blur",()=>hideTip(b));tiles.append(b);}
                    shelf.append(tiles);li.append(shelf);}
                return li;}
            if(r.me)li.classList.add("me");
            if(r.dim)li.classList.add("dim");
            if(r.faint)li.classList.add("faint");
            if(r.pick)li.classList.add("pick");
            if(r.img){const im=document.createElement("img");im.className="thumb"+(r.locked?" locked":"");im.src=r.img;im.alt="";li.append(im);}
            const label=document.createElement("span");label.className="label";label.textContent=r.label;
            if(r.status)label.setAttribute("role","status");
            if(r.note){const note=document.createElement("span");note.className="note";note.textContent=r.note;label.append(note);}
            li.append(label);
            if(r.value){const value=document.createElement("span");value.className="value";value.textContent=r.value;li.append(value);}
            if(r.tag){const tag=document.createElement("span");tag.className="tag";tag.textContent=r.tag;li.append(tag);}
            if(r.button){const b=document.createElement("button");b.className="row-btn";b.textContent=r.button.text;b.disabled=!!r.button.disabled;if(r.button.title)b.title=r.button.title;
                b.addEventListener("click",()=>{audio.sfx("cardClick");r.button.onClick();});li.append(b);}
            if(r.form){li.classList.add("form");const f=document.createElement("form"),i=document.createElement("input"),b=document.createElement("button"),out=document.createElement("span");
                i.placeholder=r.form.placeholder||"";i.autocomplete="off";i.spellcheck=false;b.className="row-btn";b.textContent=r.form.button;out.className="note";
                i.setAttribute("aria-label",r.form.label||r.label);out.setAttribute("role","status");
                f.addEventListener("submit",async e=>{
                    e.preventDefault();
                    if(b.disabled)return;
                    b.disabled=true;out.textContent="…";
                    try{out.textContent=await r.form.onSubmit(i.value)||"";}
                    catch(error){console.error(error);out.textContent="The request failed. Try again.";}
                    finally{b.disabled=false;}
                });
                f.append(i,b,out);li.append(f);}
            return li;
        }));
    }
    async function selectTab(id) {
        if(!panel) return;
        panel.tab=id;
        for(const b of cardTabs.children) b.setAttribute("aria-selected",String(b.dataset.tab===id));
        paintRows([{type:"row",label:"Loading…",value:"",dim:true}]);
        let rows;
        try {rows=await panel.tabs.find(t=>t.id===id).rows();} catch(error) {console.error(error);rows=[{type:"row",label:"Could not load this page",value:"",dim:true}];}
        if(panel && panel.tab===id) {paintRows(rows);fitCard();}
    }
    function showPanel(kind,{title,tagline,ok,fine,tabs,closable}) {
        briefing=kind;panel={tabs,tab:null};
        cardTitle.textContent=title;cardTagline.textContent=tagline;cardOk.textContent=ok;cardFine.textContent=touch.active?touchText(fine,currentVerb()):pad.active?padText(fine,pad.names):fine;
        cardOk.disabled=false;cardName.hidden=cardCredits.hidden=cardDev.hidden=cardKey.hidden=howtoSkipRow.hidden=true;cardClose.hidden=!closable;
        card.querySelector(".marquee").classList.toggle("wide",kind==="locker");card.querySelector(".marquee").classList.remove("welcome");
        cardTabs.hidden=tabs.length<2;
        cardTabs.replaceChildren(...tabs.map(t=>{const b=document.createElement("button");b.textContent=t.label;b.dataset.tab=t.id;b.setAttribute("role","tab");b.addEventListener("click",()=>selectTab(t.id));return b;}));
        card.hidden=false;keys.clear();
        selectTab(tabs[0].id);fitCard();
        if(document.pointerLockElement)document.exitPointerLock();
        requestAnimationFrame(()=>cardOk.focus({preventScroll:true}));
    }
    // The How To Play rows, worded for the keyboard, a controller or touch.
    function howtoRules(mode) {
        const n=pad.names||{};
        const play=mode==="touch"?"Walk up to a booth and tap PLAY when it appears":mode==="pad"?"Walk up to a booth and press "+n.a+" to play":"Walk up to a booth and press E to play";
        const locker=mode==="touch"?"Tap BAG":mode==="pad"?"Press "+n.y:"Press Tab";
        return [
            ["Step up",play+". Each booth explains its own game before the round starts."],
            ["Rides","Follow the lamps beyond either end of the midway. "+(mode==="touch"?"Tap RIDE":mode==="pad"?"Press "+n.a:"Press E")+" at a sign to board. The front seat is yours on both coasters."],
            ["Win","Every booth pays at three levels: Easy wins 2 tickets, Medium 4 and Hard 10, and each level wins its own stuffie, a plushie to keep."],
            ["Spend","Trade your tickets for prizes at the Prize Counter (the prize booth on Midway 2), or play the Ticket Arcade machines in the Big Top to win more."],
            ["Claw","The claw machines in the Big Top hold plushies you can only win there."],
            ["Locker",locker+" to open your Prize Locker: your stuffies, prizes, tickets and records."],
            ["Goal","Collect every stuffie, buy every prize at the Prize Counter and win every claw machine plushie."],
            ["Leaderboards",import.meta.env.VITE_RELEASE_PREVIEW==="1"
                ?"Your best scores go on the OpenGame leaderboards under your OpenGame name and stay there between visits. The Hall of Fame on the midway shows the best shots."
                :"Your best scores stay on the leaderboards between visits. Walk up to the Hall of Fame to see the best shots on the midway."]];
    }
    function showHowto() {
        if(gameMenu.hidden||briefing)return;
        setMenuOpen(false);audio.unlock();audio.sfx("cardClick");cancelHeldInput();
        showCard("howto");
    }
    function showCard(kind) {
        const b=briefings[kind];briefing=kind;panel=null;
        const tapped=touch.active, verb=verbFor(kind);
        const padded=!tapped&&pad.active;
        const fine=tapped?touchText(b.fine,verb)+(kind==="welcome"&&isIOS?" No sound? Flip the ring/silent switch on your iPhone or iPad.":"")
            :padded?padText(b.fine,pad.names)
            :b.fine+(kind==="welcome"?" Playing with a controller? Press any button on it.":"");
        // Prize lines come from the catalogue (prizes.mjs), so the card always says what the booth pays.
        const own=BOOTHS[kind]?[...b.rules.filter(([key])=>!/ticket|prize/i.test(key)),...prizeRules(kind)]:b.rules;
        const rules=kind==="howto"?howtoRules(tapped?"touch":padded?"pad":"keys"):tapped?touchRules(kind,own,verb):padded?padRules(kind,own,pad.names):own;
        cardTitle.textContent=b.title;cardTagline.textContent=b.tagline;cardOk.textContent=b.ok;cardFine.textContent=fine;
        cardOk.disabled=kind==="welcome"&&!allReady;
        cardOk.classList.remove("loading");if(kind==="welcome"&&!allReady&&!loadFailed)showLoading();
        cardName.hidden=cardCredits.hidden=cardDev.hidden=kind!=="welcome";cardKey.hidden=kind!=="welcome"||!keyBoxAllowed;cardTabs.hidden=true;cardClose.hidden=true;cardRules.className="";
        card.querySelector(".marquee").classList.toggle("wide",kind==="howto");card.querySelector(".marquee").classList.toggle("welcome",kind==="welcome");
        howtoSkipRow.hidden=kind!=="howto";if(kind==="howto")howtoSkip.checked=howtoSkipped();
        if(kind==="welcome"){if(!handleInput.value)handleInput.value=scores.handle||scores.suggestedHandle||"";
            if(import.meta.env.VITE_RELEASE_PREVIEW==="1"){const l=ui.querySelector?.('label[for="handle"]')||document.querySelector('label[for="handle"]');if(l)l.textContent="Your OpenGame name";handleInput.placeholder="Your OpenGame name";
                setNote(scores.suggestedHandle?"Signed in to OpenGame as "+scores.suggestedHandle+". Your scores post under your OpenGame account.":scores.handle?"Welcome back! Not you? Type your OpenGame name.":"Type the name on your OpenGame profile (3 to 20 letters, numbers, - or _). Scores post under your OpenGame account.");}
            else setNote(scores.handle?"Welcome back! Not you? Type a new handle.":"3 to 20 letters, numbers, spaces, - _ . or '. This name goes on the leaderboards.");}
        cardRules.replaceChildren(...rules.map(([key,text])=>{const li=document.createElement("li"),k=document.createElement("b");k.textContent=key;li.append(k,text);return li;}));
        if(kind==="bingo"){
            const row=document.createElement("li"),label=document.createElement("label"),select=document.createElement("select");
            label.textContent="Local players  ";
            for(let i=1;i<=3;i++)select.add(new Option(i===1?"1 · Solo":i+" · Take turns",i));
            select.value=bingo.players;select.style.cssText="font:inherit;color:#25142f;background:#fff4ca;border-radius:6px;padding:2px 8px";
            select.onchange=()=>bingo.players=Number(select.value);
            label.append(select);row.append(label);cardRules.prepend(row);
        }
        card.hidden=false;keys.clear();fitCard();
        if(document.pointerLockElement)document.exitPointerLock();
        requestAnimationFrame(()=>(kind==="welcome"?handleInput:cardOk).focus({preventScroll:true}));
    }
    // What the finished round of the booth you are standing at reported, ready for the scoreboard.
    function collectRound() {
        if(critterSelected) return critters.summary;
        if(milkSelected) {
            const m=milk.summary;if(!m) return null;
            return {game:"milk",score:m.score,tickets:0,stats:{cleared:m.cleared,stacks:m.stacks,perfect:m.perfect,thrown:m.thrown}};
        }
        if(basketSelected) return {game:basket.id||"basket",...basket.stats};
        if(dartsSelected) return {game:"darts",...darts.stats};
        if(derbySelected) return {game:"derby",...derby.stats};
        if(paperSelected) {
            const won=paper.won, seconds=Math.round(paper.seconds*10)/10;
            return {game:"paper",score:paper.score,tickets:paper.tickets,stats:{percent:paper.percent,cleared:Number(won),bbsLeft:paper.ammo,bbsClear:won?paper.used:null,secondsClear:won?seconds:null},extra:{bbsUsed:paper.used,seconds,lost:paper.lostPercent}};
        }
        const r=controller.round, [large,medium,small,tiny]=r.tiers;
        return {game:"mallard",score:r.score,tickets:Math.floor(r.score/100),stats:{ducks:r.hits,large,medium,small,tiny,streak:r.bestStreak,accuracy:r.shots?Math.round(100*r.hits/r.shots):0}};
    }
    function resultHeading(c) {
        if(c.game==="critter") return ["Time Up",c.tickets===10?"Grand prize · "+STUFFIE_BY_ID.critter_bear.name:c.stats.hits+" critters knocked down"+(c.stats.bulls?" · "+c.stats.bulls+(c.stats.bulls===1?" bullseye":" bullseyes"):"")];
        if(c.game==="milk") {const m=milk.summary;return ["Time!",m.cleared+(m.cleared===1?" bottle":" bottles")+" · "+m.stacks+(m.stacks===1?" stack":" stacks")+(m.perfect?" · "+m.perfect+(m.perfect===1?" one-pitch sweep":" one-pitch sweeps"):"")];}
        if(c.game==="paper") return [paper.won?"Winner!":paper.paid?"Nice Shooting":"No Prize This Time",paper.targetName+" · "+paper.percent+"% of the red punched"];
        if(basketSelected) return [basket.counterZ?"Round complete":"Time Up",basket.result];
        if(c.game==="darts") return ["Time Up",c.stats.popped+" balloons popped"];
        if(c.game==="derby") return c.stats.won?["Lane 3 Wins!","Your lobster takes "+STUFFIE_BY_ID.derby_lobster.name]:["Race Over",derby.result];
        const r=controller.round;return [r.reason==="ammo"?"Out of Ammunition":"Time Up",r.hits+" of "+r.shots+" shots hit"];
    }
    function showResult() {
        const c=lastResult;if(!c) return;
        if(c.game==="bingo")bingo.closeCards();
        const [title,tagline]=resultHeading(c), game=c.game;
        showPanel("result",{title,tagline:tagline+" · "+scores.handle,ok:"OK · Play again",closable:true,
            fine:scores.online===false?"The shared leaderboard is offline: your scores are saved on this device and will sync later.":"Esc steps away from the counter.",
            tabs:[
                {id:"round",label:"This round",rows:async()=>roundRows(game,c,c.flags)},
                {id:"board",label:"Leaderboard",rows:async()=>{const move=await c.synced;return leaderboardRows(game,await scores.fetchBoard(true),scores.handle,scores.record(game),move);}},
                {id:"records",label:"Your records",rows:async()=>recordRows(game,scores.record(game))}]});
    }
    // Redraws the open tab in place (no "Loading…" flash, scroll kept): the Locker after a trade or a refresh.
    async function repaintTab() {
        if(!panel) return;
        const id=panel.tab, tab=panel.tabs.find(t=>t.id===id), top=cardRules.scrollTop;
        let rows;try{rows=await tab.rows();}catch(error){console.error(error);return;}
        if(panel && panel.tab===id){paintRows(rows);cardRules.scrollTop=top;fitCard();}
    }
    function showLocker() {
        if(!freeWalking()) return;
        audio.unlock();audio.sfx("cardClick");
        showPanel("locker",{title:"Prize Locker",tagline:scores.handle?scores.handle+"'s locker":"Your locker",ok:"OK · Back to the midway",closable:false,
            fine:"Tickets and prizes are kept on the server and belong to this browser. Esc closes.",
            tabs:lockerTabs(scores,{repaint:()=>{if(briefing==="locker")repaintTab();},sfx:name=>audio.sfx(name)})});
    }
    function setMenuOpen(open) {
        menuOptions.hidden=!open;
        menuToggle.setAttribute("aria-expanded",String(open));
        if(!open)return;
        keys.clear();
        if(document.pointerLockElement===canvas)document.exitPointerLock();
        menuSettings.focus();
    }
    // Settings and Credits share the menu card; both run as briefing "settings" so the same input guards apply.
    function openMenuCard(title) {
        if(gameMenu.hidden||briefing)return false;
        setMenuOpen(false);
        audio.unlock();audio.sfx("cardClick");
        cancelHeldInput();
        briefing="settings";
        cardTitle.textContent=title;cardTagline.textContent="";cardFine.textContent="";
        cardOk.textContent="Done";cardOk.disabled=false;cardOk.classList.remove("loading");
        cardName.hidden=cardCredits.hidden=cardDev.hidden=cardKey.hidden=cardTabs.hidden=cardClose.hidden=cardRules.hidden=howtoSkipRow.hidden=true;
        card.querySelector(".marquee").classList.remove("wide");card.querySelector(".marquee").classList.remove("welcome");
        return true;
    }
    function showCredits() {
        if(!openMenuCard("Credits"))return;
        creditsContent.hidden=false;card.hidden=false;
        creditsContent.scrollTop=0;
        fitCard();
        cardOk.focus({preventScroll:true});
    }
    function showSettings() {
        if(!openMenuCard("Settings"))return;
        settingsContent.hidden=false;card.hidden=false;
        musicOn.checked=audio.musicOn;
        const paintKeys=lockerKeyRows(scores,{
            repaint:()=>{
                if(activeKeyRows!==paintKeys)return;
                paintRows(paintKeys(),settingsKeys);
                settingsKeys.querySelector(".locker-key,.row-btn")?.focus();
            },
            onSwitch:()=>refreshHall()
        });
        activeKeyRows=paintKeys;
        paintRows(atCounter
            ? [{type:"row",label:"Step away from the booth to use a Locker key."}]
            : paintKeys(),settingsKeys);
        settingsContent.scrollTop=0;
        fitCard();
        cardOk.focus({preventScroll:true});
    }
    function closeSettings() {
        briefing=null;card.hidden=settingsContent.hidden=creditsContent.hidden=true;
        cardRules.hidden=false;settingsKeys.replaceChildren();activeKeyRows=null;
        audio.sfx("cardClick");
        gameMenu.hidden=false;menuToggle.focus({preventScroll:true});
    }
    function showHall() {
        showPanel("hall",{title:"Hall of Fame",tagline:"The best shots on the midway",ok:"OK · Back to the midway",closable:false,fine:"Handle: "+scores.handle+". Esc closes.",
            tabs:[{id:"all",label:"Leaderboards",rows:async()=>hallRows(await scores.fetchBoard(true),scores.handle,scores.records())}]});
    }
    // Shrink the card to fit short windows, so the OK button never falls off screen.
    function fitCard() {
        const frame=card.querySelector(".marquee");
        frame.style.zoom="";
        const k=Math.min(1,(window.innerHeight-40-(cardDev.hidden?0:cardDev.offsetHeight+16))/frame.offsetHeight);
        if(k<1) frame.style.zoom=String(Math.max(.5,k));
    }
    async function closeCard() {
        if(loadFailed&&!allReady){location.reload();return;}
        const kind=briefing;if(!kind||cardOk.disabled)return;
        if(kind==="settings"){closeSettings();return;}
        if(kind==="welcome") {
            cardOk.disabled=true;setNote("Checking your handle…");
            const signedIn=await scores.signIn(handleInput.value.trim());
            if(briefing!=="welcome") return;
            if(!signedIn.ok) {setNote(signedIn.error,true);cardOk.disabled=!allReady;handleInput.focus();return;}
        }
        briefing=null;panel=null;card.hidden=true;howtoSkipRow.hidden=true;audio.unlock();audio.sfx("cardClick");
        if(kind==="welcome") {refreshHall();if(!howtoSkipped()){showCard("howto");return;}}
        if(kind==="welcome"||kind==="howto"||kind==="hall"||kind==="locker") lockLook();
        else if(atCounter) beginRound();
    }
    function dismissResult() {if(briefing==="result"){briefing=null;panel=null;card.hidden=true;}}
    const entryPosition=new Vec3();
    const canvas=app.graphicsDevice.canvas;
    const input=new AbortController();
    const on=(object,event,fn)=>object.addEventListener(event,fn,{signal:input.signal});
    on(window,"resize",()=>{if(!card.hidden)fitCard();});
    const keys=new Set();
    // Free look: the mouse turns the view (pointer lock) while walking the midway.
    let looking=false,lockPending=false,mouseReleased=false;
    function lockLook() {
        if(looking||lockPending||atCounter||approaching||briefing||!menuOptions.hidden||pavilion.active||pusher.active||prizeCounter.active||touch.active||pad.active||!canvas.requestPointerLock) return;
        // Ask for raw mouse input first (Chromium): it skips the OS pointer warp that can
        // hand back one huge movement on a fast flick. Fall back to a plain lock elsewhere.
        lockPending=true;
        const failed=()=>{lockPending=false;};
        const plain=()=>{try {const p=canvas.requestPointerLock();p?.catch?.(failed);} catch {failed();}};
        try {
            const p=canvas.requestPointerLock({unadjustedMovement:true});
            p?.catch?.(error=>{if(error?.name==="NotSupportedError")plain();else failed();});
        } catch {plain();}
    }
    // A pointer-locked flick can report one bogus jump of hundreds of pixels (the browser
    // re-centring the hidden cursor), which snapped the camera. Drop a lone delta that is
    // far bigger than the ones around it; real fast turns build up over several events.
    let lastLook=0;
    function lookDelta(dx,dy){
        const size=Math.hypot(dx,dy), spike=size>180&&size>6*(lastLook+12);
        lastLook=spike?lastLook*.5:size;
        return spike?null:[dx,dy];
    }
    const cursor={x:.5,y:.5};
    let strokeAim=null;
    // Touch controls (phones and tablets, touch-controls.js). At a counter a virtual pointer stands in
    // for the mouse: ACTION is the left button and ZOOM the right, fed through the same buttons()
    // and pointerMove() as real mouse events, so every booth's own handling works unchanged.
    const vp={x:.5,y:.5};
    let touchFiring=false;
    const verbFor=kind=>kind==="luckyducks"?"HOOK":kind==="onpoint"?"DRAW":(kind==="duckpin"||kind==="bingo")?"ROLL":kind==="broadside"?"FIRE":kind==="soccerpunch"?"KICK":kind==="ski"?"ROLL":kind==="hoops"?"SHOOT":kind==="backroad"||kind==="mallard"||kind==="paper"||kind==="critter"?"FIRE":kind==="derby"?"SPRAY":"THROW";
    const currentVerb=()=>basketSelected&&["bingo","duckpin","broadside","onpoint","luckyducks"].includes(basket.id)?verbFor(basket.id):basketSelected&&basket.id==="soccerpunch"?"KICK":basketSelected&&basket===backroad?"FIRE":basketSelected&&basket.id==="beaver"?"WHACK":basketSelected&&basket.id==="ski"?"ROLL":basketSelected&&basket.id==="hoops"?"SHOOT":derbySelected?"SPRAY":basketSelected||milkSelected||dartsSelected?"THROW":"FIRE";
    function virtualPointer(bits) {
        const b=canvas.getBoundingClientRect();
        return {buttons:bits,clientX:b.left+vp.x*b.width,clientY:b.top+vp.y*b.height,timeStamp:performance.now(),pointerId:-1,pointerType:"touch",isTrusted:false,movementX:0,movementY:0};
    }
    function touchButtons(bits){if(bits!==held)buttons(virtualPointer(bits));}
    function touchAction(down) {
        if(down) {
            if(briefing) return;
            if(isPlaying()){touchFiring=true;touchButtons(held|1);}
            else if(!(freeWalking()&&!walkupShown&&toys.fire())) start();   // FIRE the BB gun out on the midway, else PLAY: step up to the booth you are at, or play again
        } else if(touchFiring){touchFiring=false;touchButtons(held&~1);}
    }
    // Game controllers (gamepad.js). The pad drives the same virtual pointer as touch: RT or A is
    // the left button, LT the right, and the sticks steer the aim, so every booth works unchanged.
    let padFiring=false, padHurry=false;
    const pad=mountGamepad({
        action:(down,src)=>{
            if(down) {
                audio.unlock();
                if(briefing) return;
                // A on an open card only closes it (confirm, below)
                if(src?.trigger && freeWalking() && toys.fire()) return;   // RT fires a carried BB gun on the midway
                if(isPlaying()){padFiring=true;touchButtons(held|1);}
                else start();
            } else if(padFiring){padFiring=false;touchButtons(held&~1);}
        },
        confirm:()=>{if(briefing)closeCard();},
        zoom:on=>{if(isPlaying()||!on)touchButtons(on?held|2:held&~2);},
        reload:()=>{if(briefing||!menuOptions.hidden)return;if(atWheel())backroad.reload();else if(isPlaying()&&!paperSelected&&!critterSelected)app.fire("crackshot:reload");},
        mode:()=>{if(briefing||!menuOptions.hidden)return;if((critterSelected||paperSelected||atWheel())&&isPlaying()){const gun=selectedGun();gun.setMode((gun.mode+1)%3);trigger.cancel();}else if(!isPlaying())showLocker();},
        back:()=>stepAway(),
        tab:dir=>{
            if(!panel||panel.tabs.length<2) return;
            const i=Math.max(0,panel.tabs.findIndex(t=>t.id===panel.tab)), n=panel.tabs.length;
            selectTab(panel.tabs[(i+dir+n)%n].id);
        },
        music:toggleMusic,
        hurry:()=>{padHurry=true;},
        dpad:d=>{const m={left:"gun",right:"board",down:"walk"}[d];if(m&&freeWalking())toys.select(m);},
        change:active=>{
            if(!active){padFiring=false;padHurry=false;if(held)buttons(virtualPointer(0));}
            if(active&&document.pointerLockElement)document.exitPointerLock();
            touchLabels();
        }
    });
    const touch=mountTouchControls({
        gesture:()=>audio.unlock(),
        action:touchAction,
        zoom:on=>{if(isPlaying())touchButtons(on?held|2:held&~2);else touch.setZoom(false);},
        reload:()=>{if(atWheel())backroad.reload();else if(isPlaying()&&!paperSelected&&!critterSelected)app.fire("crackshot:reload");},
        mode:i=>{if((critterSelected||paperSelected||atWheel())&&isPlaying()){selectedGun().setMode(i);trigger.cancel();}},
        music:toggleMusic,
        bag:()=>showLocker(),
        change:active=>{
            host.classList.toggle("touch",active);touchFiring=false;
            if(!active&&held)buttons(virtualPointer(0));
            if(active&&document.pointerLockElement)document.exitPointerLock();
            touchLabels();
        }
    });
    const leaveLabel=leave.textContent;
    function touchLabels() {
        leave.textContent=touch.active?"Step away":pad.active?"Step away · "+pad.names.b:leaveLabel;
        walkupPress.textContent=touch.active?"Tap":"Press";
        if(briefing && !panel) showCard(briefing);   // reword an open how-to-play card
    }
    host.classList.toggle("touch",touch.active);
    touchLabels();
    // Sticks: a gentle curve near the centre for fine aim, full speed at the rim.
    const curve=v=>Math.sign(v)*Math.abs(v)**1.7;
    function steerTouch(dt,playing) {
        // Touch sticks and controller sticks add up; only touch has a drag and a ZOOM toggle.
        const [dx,dy]=touch.active?touch.takeDrag():[0,0];
        if(briefing==="settings"||!menuOptions.hidden)return;
        const m={x:(touch.active?touch.move.x:0)+(pad.active?pad.move.x:0),y:(touch.active?touch.move.y:0)+(pad.active?pad.move.y:0)};
        const s={x:(touch.active?touch.look.x:0)+(pad.active?pad.look.x:0),y:(touch.active?touch.look.y:0)+(pad.active?pad.look.y:0)};
        if(!playing && touch.active && touch.zoom) {touch.setZoom(false);touchButtons(held&~2);}
        if(playing && atCounter) {
            // Either stick moves the aim, and so does a drag on the open screen or on ACTION.
            if(!pull.active&&!strokeAim){vp.x=cursor.x;vp.y=cursor.y;}
            const w=Math.max(1,canvas.clientWidth), h=Math.max(1,canvas.clientHeight);
            // While a throw is pulled back a full stick takes about a second to reach full power.
            const fine=pull.active?1:1-.55*ads, rate=(pull.active?.2:.8)*dt*fine;
            const fx=curve(s.x)+curve(m.x), fy=curve(s.y)+curve(m.y);
            if(!fx && !fy && !dx && !dy) return;
            vp.x=Math.min(1,Math.max(0,vp.x+fx*rate+dx*fine/w));
            // A throw's pull-back may run past the bottom edge, as a mouse drag can, for full power.
            vp.y=pull.active?Math.min(2,Math.max(-1,vp.y+fy*rate*w/h+dy*fine/h)):Math.min(1,Math.max(0,vp.y+fy*rate*w/h+dy*fine/h));
            pointerMove(virtualPointer(held));
        } else if(!atCounter && !approaching && !briefing) {
            panYaw=(panYaw+curve(s.x)*2.6*dt+dx*.006)%(2*Math.PI);
            panPitch=Math.max(-1.2,Math.min(1.2,panPitch-curve(s.y)*1.5*dt-dy*.006));
        }
    }
    const stepPos={x:0,z:0};let stepDist=0,stepLeft=false,prevDown=new Set(),prevReload=false;
    let ready=false, approaching=false, atCounter=false, recoil=0, flash=0, targetHit=false, walkingTime=0;
    let toyRise=0, walkupShown=false;   // the skateboard's extra eye height; whether a PLAY walk-up is on screen (midway-toys.js)
    const player=new Vec3(mallardX+3.1,1.92,14.1);
    const model=new Asset("Blender-built carnival midway","container",{url:midwayUrl,filename:"midway.glb"});
    const loader=ui.getElementById("loader"), loaderBar=ui.getElementById("loader-bar"), loaderText=ui.getElementById("loader-text");
    // The count: bytes downloaded (against models/manifest.json, so the total is known from the start)
    // fill it to 85%, each booth built after its download takes it to 97%, and the first draw of the
    // whole midway takes it to 100 at the moment OK opens the midway. The shown number never goes back.
    // Downloads start before this point, so the two functions below stay quiet until the count exists
    // (var hoists as undefined; a let here threw in the download loop and turned the bytes into a failed load).
    var loadingUi, earlyFail;
    let shownPct=0, stage="", builds=[], built=0;
    function showLoading(nextStage) {
        if(!loadingUi||allReady||loadFailed) return;
        if(nextStage) stage=nextStage;
        let loaded=0, total=0;
        for(const f of files){loaded+=f.loaded;total+=f.size||f.loaded;}
        const bytes=total?Math.min(1,loaded/total):0;
        shownPct=Math.max(shownPct,Math.min(99,Math.floor(85*bytes+12*(builds.length?built/builds.length:0)+(stage?2:0))));
        const slow=!stage&&bytes<1&&performance.now()-lastByteAt>SLOW_MS;
        const text=`${stage||(slow?"Slow connection":bytes>=1?"Building the booths":"Raising the tents")} ${shownPct}%`;
        if(loaderText.textContent!==text) loaderText.textContent=text;
        loaderBar.firstElementChild.style.width=Math.max(4,shownPct)+"%";loaderBar.setAttribute("aria-valuenow",shownPct);
        if(briefing==="welcome") {
            loader.classList.add("carded");cardOk.classList.add("loading");cardOk.disabled=true;
            cardOk.style.setProperty("--load",shownPct+"%");
            if(cardOk.textContent!==text) cardOk.textContent=text;
        }
    }
    // A failed download (after its retries) or a model that will not parse ends on a Retry button,
    // never an automatic reload. Retry reloads the page; finished files come back from the cache.
    function loadingFailed(name) {
        if(!loadingUi){earlyFail??=name??"";return;}
        if(loadFailed||allReady||download.signal.aborted) return;
        loadFailed=true;clearInterval(slowWatch);
        loaderText.textContent="The carnival could not load · Refresh to retry";
        if(briefing==="welcome") {
            cardOk.classList.remove("loading");cardOk.textContent="Retry";cardOk.disabled=false;
            setNote(`${name?`Part of the carnival (${name}) did not download. `:"The carnival did not finish loading. "}Check your connection, then press Retry.`,true);
        }
    }
    // Repaints the count once a second so a stalled line shows "Slow connection" while retries run.
    const slowWatch=setInterval(()=>showLoading(),1000);
    loadingUi=true;showLoading();if(earlyFail!==undefined)loadingFailed(earlyFail||undefined);
    app.assets.on("error",(error,asset)=>{if(!allReady)loadingFailed(asset?.file?.filename||asset?.name);});
    fitLetterBulbs(loader.querySelector("svg")).catch(()=>{});
    fetchModel(midwayUrl).then(url=>{model.file={url,filename:"midway.glb"};app.assets.add(model);app.assets.load(model);},()=>{});
    let midwayIn;
    const midwayLoaded=new Promise(resolve=>{midwayIn=resolve;});
    const nextFrame=()=>new Promise(resolve=>app.once("frameend",resolve));
    // The guest grid and the player use the same physical obstacles.
    const blockCircles=[...[-2.35,0,2.35].map(dx=>[bingo.x+dx,58.15,.46]),...signs,[25.92,42.62,.66],[FROG_X-4.81,42.6,.47],[FROG_X+4.81,42.6,.47],
        [-37.08,17.2,.42],[-44.32,17.2,.42]];   // Beat-A-Beaver potted spruces
    const blockBoxes=[[-46,39,-17,3.9],[-46,-1.9,17.6,40.4],[-46,-4.72,40.4,42.12],[-4.72,-1.9,40.4,41.86],[1.3,44,17.6,41.86],
        [hallFenceX,44,hallZ-hallW/2-.2,hallZ+hallW/2+.2],[-50.5,-45,43.48,56.12],[-46,38,58.4,70],
        ...pavilion.blockBoxes,...pusher.blockBoxes];
    const booths=[["critter",critterX,5],["darts",dartX,5],["derby",derbyX,5],["mallard",mallardX,5],
        ["paper",stallX,5],["milk",milkX,5],["basket",basketX,16.5],
        ...rings.map(b=>[b.id,b.x,b.counterZ??16.5])];
    const visitors=crowd(app,world,camera,rides,blockBoxes,blockCircles,booths,pavilion,pusher,platformHeight);
    builds=[rides.loaded,visitors.loaded,midwayLoaded,countersLoaded,dairyLoaded,paper.loaded,derby.loaded,critters.loaded,barn.loaded,...rings.map(b=>b.loaded),pusher.loaded,prizeCounter.loaded,pavilion.loaded]
        .map(loaded=>Promise.resolve(loaded).then(()=>{built++;showLoading();releaseTextureSources(app);}));
    showLoading();
    Promise.all(builds).then(async()=>{
        if(download.signal.aborted||loadFailed) return;
        // Draw every booth once with culling off, so shaders compile and textures upload
        // while the loading screen is still up, not when the player turns.
        for(const r of world.findComponents("render")){
            if(!r.entity.name.startsWith("Grand marquee chase lamps")&&!r.entity.parent?.name.startsWith("Grand marquee chase lamps"))continue;
            for(const {material} of r.meshInstances){
                const phase=/^Marquee chase lamps (\d+)$/.exec(material.name);
                if(phase)bulbs.set(material,Number(phase[1]));
            }
        }
        // Midway 2 booths: merge each booth's still parts into one draw per material (moving targets stay separate).
        // The shared prop pack's last pieces land a frame after it is ready, so wait for both first.
        const pack=midwayProps(app,fetchModel);await pack.ready.catch(()=>{});pack.release();
        await nextFrame();
        if(download.signal.aborted) return;
        rides.openPaths();
        for(const b of rings)b.still?.();
        retireEasels(world);
        for(const name of ["Midway 2 sign shop","Stadium Walk • painted passage"]){
            const r=world.findByName(name);if(r)batchStatic(app,name+" static",[...r.children]);
        }
        showLoading("Lighting the bulbs");
        await nextFrame();
        camera.camera.frustumCulling=false;
        app.fire("crackshot:warmFur",true);
        sun.light.shadowUpdateMode=SHADOWUPDATE_THISFRAME;
        for(let i=0;i<3;i++) await nextFrame();
        app.fire("crackshot:warmFur",false);
        if(download.signal.aborted) return;
        camera.camera.frustumCulling=true;
        installPassageCulling(world,camera);
        blobUrls.splice(0).forEach(url=>URL.revokeObjectURL(url));
        allReady=true;clearInterval(slowWatch);
        // Everything is merged and on the GPU: let go of the copies nothing reads again.
        const trimmed=new URLSearchParams(location.search).has("notrim")?null:trimMemory(app);if(window.__crackshot)window.__crackshot.trimmed=trimmed;
        loaderBar.firstElementChild.style.width="100%";loaderBar.setAttribute("aria-valuenow",100);loaderText.textContent="Ready 100%";
        loader.classList.add("done");scores.ready?.();
        setTimeout(()=>{loader.hidden=true;},700);
        if(briefing==="welcome") {
            cardOk.classList.remove("loading");cardOk.style.removeProperty("--load");
            cardOk.textContent=briefings.welcome.ok;cardOk.disabled=false;
            if(ui.activeElement!==handleInput) cardOk.focus({preventScroll:true});
        }
    }).catch(error=>{console.error(error);loadingFailed();});
    model.once("load",()=>{
        shareTextures(model.resource);
        const midway = model.resource.instantiateRenderEntity();
        world.addChild(midway);
        clearGrove(midway);clearRange(midway);clearCarousel(midway);shiftNorth(midway,mallardX);openGround(midway);
        const prop = midway.findByName("Handheld gallery BB gun");
        prop.reparent(gun);
        prop.setLocalPosition(0,-.058,0);
        for(const renderer of midway.findComponents("render")) {
            for(const mi of renderer.meshInstances) {
                if(mi.material.name.startsWith("Bar top French-polished walnut")) {darts.matchCounter(mi.material);dunk.matchCounter(mi.material);}
                darts.restyle(mi);
                const match=/^Marquee chase (\d+)$/.exec(mi.material.name);
                if(match) bulbs.set(mi.material,Number(match[1]));
            }
        }
        layDeck(midway,solid);
        // The 80 deck planks share five walnut materials: five draws instead of eighty.
        batchStatic(app,"Passage planks static",midway.children.filter(e=>e.name==="Passage plank"));
        hangFestoons(app.graphicsDevice,world,midway);
        ready=true;
        midwayIn();
    });
    model.once("error",()=>loadingFailed("midway.glb"));
    let critterSelected=false, basketSelected=false, milkSelected=false, dartsSelected=false, paperSelected=false, derbySelected=false;
    const adsGun=ui.getElementById("ads-gun");
    const adsPreference="carnival-crackshot.paper.showGunInAds";
    try {adsGun.checked=localStorage.getItem(adsPreference)!=="false";} catch {}
    on(adsGun,"change",()=>{
        try {localStorage.setItem(adsPreference,String(adsGun.checked));} catch {}
    });
    let lookGain=1;
    function bindGain(id,key,scale,apply) {
        const slider=ui.getElementById(id),output=ui.getElementById(id+"-value");
        try {
            const saved=localStorage.getItem(key);
            if(saved!==null&&Number.isFinite(Number(saved)))slider.value=saved;
        } catch {}
        const update=()=>{
            const gain=scale(Number(slider.value));
            output.value=gain.toFixed(2)+"×";
            slider.setAttribute("aria-valuetext",output.value);
            apply(gain);
        };
        on(slider,"input",()=>{
            update();
            try {localStorage.setItem(key,slider.value);} catch {}
        });
        update();
    }
    const ski=rings.find(b=>b.id==="ski");
    const gridBooth=prizeDarts.find(b=>b.id==="griddarts");
    bindGain("look-gain","carnival-crackshot.mouse.lookGain",value=>value,gain=>{lookGain=gain;});
    bindGain("push-gain","carnival-crackshot.ski.pushSpeed",value=>2**value,gain=>{if(ski)ski.pushGain=gain;});
    bindGain("dart-gain","carnival-crackshot.grid.pushSpeed",value=>2**value,gain=>{if(gridBooth)gridBooth.pushGain=gain;});
    const musicOn=ui.getElementById("music-on"), musicVolume=ui.getElementById("music-volume");
    const musicVolumeValue=ui.getElementById("music-volume-value");
    const ambienceVolume=ui.getElementById("ambience-volume"), ambienceValue=ui.getElementById("ambience-value");
    ambienceVolume.value=String(Math.round(audio.ambienceVolume*100));
    ambienceValue.value=ambienceVolume.value+"%";
    on(ambienceVolume,"input",()=>{
        ambienceValue.value=ambienceVolume.value+"%";
        audio.setAmbienceVolume(Number(ambienceVolume.value)/100);
    });
    function toggleMusic() {
        musicOn.checked=audio.toggleMusic();
    }
    musicVolume.value=String(Math.round(audio.musicVolume*100));
    musicVolumeValue.value=musicVolume.value+"%";
    on(musicOn,"change",()=>audio.setMusicOn(musicOn.checked));
    on(musicVolume,"input",()=>{
        musicVolumeValue.value=musicVolume.value+"%";
        audio.setMusicVolume(Number(musicVolume.value)/100);
    });
    const trigger=new PaperTrigger((x,y)=>critterSelected||atWheel()?fireCritter(x,y):firePaper(x,y),
        (...points)=>critterSelected||atWheel()?null:paperSweep(...points));
    // Critter Crack Shot holds the north row's west end, so anything north of the avenue's middle and west of
    // halfway to Sky Pop picks it. Basket Case sits in a south-row bay like the ring booths.
    const nearCritters=()=>player.x>=-45&&player.z>=3.8&&player.z<5.4 && player.x<(critterX+dartX)/2;
    const nearBarn=()=>player.z>16 && player.z<18.1 && Math.abs(player.x-basketX)<4.7;
    const nearFrontBooth=()=>player.z>=3.8&&player.z<5.4 && [dartX,derbyX,mallardX,stallX,milkX].some(x=>Math.abs(player.x-x)<4.5);
    const atWheel=()=>basketSelected&&basket===backroad;
    const selectedGun=()=>atWheel()?backroad:critterSelected?critters:paper;
    const nearHall=()=>player.x<=hallFenceX && player.x>=38 && Math.abs(player.z-hallZ)<2.4;
    // The board on the midway is redrawn from the shared tables now and then, and after every round.
    let hallAt=-Infinity;
    function refreshHall(){hallAt=performance.now();scores.fetchBoard(true).then(board=>hall.update(board,scores.online));}
    const nearestMilk=()=>player.x>(stallX+milkX)/2;
    const nearestPaper=()=>!nearestMilk() && player.x>(stallX+mallardX)/2;
    const menuAvailable=()=>!rides.active&&ready&&!approaching&&!briefing&&!pavilion.active&&!pusher.active&&!prizeCounter.active;
    const freeWalking=()=>menuAvailable()&&!atCounter&&menuOptions.hidden;
    const isPlaying=()=>atCounter && (critterSelected?critters.state:basketSelected?basket.state:milkSelected?milk.state:dartsSelected?darts.state:derbySelected?derby.state:paperSelected?paper.phase:controller.round.phase)==="playing";
    function beginRound() {
        trigger.cancel();held=0;roundLogged=resultShown=false;resultWait=0;
        scores.startRound(critterSelected?"critter":basketSelected?(basket.id||"basket"):milkSelected?"milk":dartsSelected?"darts":derbySelected?"derby":paperSelected?"paper":"mallard");
        if(critterSelected) critters.start();else if(basketSelected) basket.start();else if(milkSelected) milk.start();else if(dartsSelected) darts.start();else if(derbySelected) derby.start();else if(paperSelected) paper.start();
        else {audio.sfx("roundStart");app.fire("crackshot:start");}
    }
    let returnYaw=0,returnPitch=0;
    function leaveRide(){
        rides.leave();cancelHeldInput();panYaw=returnYaw;panPitch=returnPitch;
        audio.sfx("stepUp");touchLabels();
    }
    function start(choosePaper=atCounter?paperSelected:nearestPaper(),chooseDerby=atCounter?derbySelected:player.x<(derbyX+mallardX)/2 && player.x>=(dartX+derbyX)/2) {
        if(briefing||!menuOptions.hidden) return;
        if(rides.active){
            if(rides.active.name===TANK&&rides.stage==="running"&&!rides.driver.finished)rides.horn();
            else leaveRide();
            return;
        }
        if(freeWalking()&&rides.snacks.order.item){rides.snacks.eat();return;}
        const snack=freeWalking()&&nearSnack(player);
        if(snack){
            if(!looking&&!touch.active&&!pad.active)lockLook();
            audio.unlock();rides.snacks.buy(scores,snack);return;
        }
        const gate=freeWalking()&&nearGate(player);
        if(gate){
            if(!looking&&!touch.active&&!pad.active)lockLook();
            audio.unlock();audio.sfx("stepUp");cancelHeldInput();
            returnYaw=panYaw;returnPitch=panPitch;panYaw=panPitch=0;
            rides.board(gate);
            return;
        }
        if(pavilion.active)return;
        if(ready && !atCounter && !approaching && pavilion.near(player)){audio.unlock();keys.clear();pavilion.enter();return;}
        if(ready && !atCounter && !approaching && pusher.near(player)) {audio.unlock();pusher.enter();return;}
        if(ready && !atCounter && !approaching && player.x>=-45 && prizeCounter.near(player)) {audio.unlock();prizeCounter.enter();return;}
        if(!atCounter && (nearRing()||nearBarn()||nearCritters())){choosePaper=false;chooseDerby=false;}
        if(ready && !atCounter && !approaching && !nearRing() && nearHall()) {audio.unlock();showHall();return;}
        if(!atCounter && !nearRing() && !nearBarn() && !nearCritters() && !nearFrontBooth()) return;
        if(!ready || (chooseDerby && !derby.ready) || approaching || (paperSelected && paper.phase==="returning") || (basketSelected && basket.inspecting) || isPlaying() || (choosePaper && !paper.ready)) return;
        audio.unlock();
        dragging=false;
        if(!atCounter) {
            critterSelected=nearCritters() && !choosePaper && !chooseDerby;
            basket=nearRing()||barn;basket.pick?.(player.x);
            milkSelected=!critterSelected && basket===barn && !nearBarn() && nearestMilk() && !chooseDerby && !choosePaper;
            basketSelected=!critterSelected && (basket!==barn || nearBarn());
            dartsSelected=!critterSelected && !basketSelected && !chooseDerby && !choosePaper && player.x<(dartX+derbyX)/2;derbySelected=chooseDerby;paperSelected=choosePaper;paper.setActive(choosePaper);entryPosition.copy(player);approaching=true;
            if(document.pointerLockElement)document.exitPointerLock();
            return;
        }
        beginRound();
    }
    function stepAway() {
        if(rides.active){leaveRide();return;}
        if(briefing==="settings"){closeSettings();return;}
        strokeAim=null;
        if(briefing && briefing!=="welcome") {briefing=null;card.hidden=true;}
        if (!atCounter && !approaching) return;
        controller.round.leave();
        if(critterSelected) critters.leave();
        critterSelected=false;
        if(basketSelected)basket.leave();basket=barn;basketSelected=false;
        if(milkSelected)milk.leave();milkSelected=false;
        if(dartsSelected)darts.leave();dartsSelected=false;
        if(derbySelected) derby.leave();derbySelected=false;
        paperSelected=false;paper.setActive(false);trigger.cancel();held=0;aiming=false;pull.active=false;
        approaching=false;
        atCounter=false;
        keys.clear();
        recoil=flash=0;
        shotAge=1;
        player.copy(entryPosition);
    }
    on(leave,"click",stepAway);
    on(lockerOpen,"click",showLocker);
    function toggleMenu() {
        if(!menuAvailable())return;
        audio.sfx("cardClick");
        if(!menuOptions.hidden){setMenuOpen(false);menuToggle.focus();return;}
        cancelHeldInput();
        setMenuOpen(true);
    }
    on(menuToggle,"click",toggleMenu);
    on(menuSettings,"click",showSettings);
    on(menuHowto,"click",showHowto);
    on(howtoSkip,"change",()=>{try{howtoSkip.checked?localStorage.setItem(HOWTO_SKIP_KEY,"1"):localStorage.removeItem(HOWTO_SKIP_KEY);}catch{}});
    on(menuCredits,"click",showCredits);
    on(window,"pointerdown",e=>{
        if(!menuOptions.hidden&&!e.composedPath().includes(gameMenu))setMenuOpen(false);
    });
    on(card,"click",e=>{if(briefing==="settings"&&e.target===card)closeSettings();});
    on(cardOk,"click",closeCard);
    on(cardClose,"click",dismissResult);
    on(cardKey,"submit",async e=>{
        e.preventDefault();
        const button=cardKey.querySelector("button");if(button.disabled)return;
        if(!keyInput.value.trim()){keyNote.textContent=keyHelp;keyNote.className="";keyInput.focus();return;}
        button.disabled=true;keyNote.textContent="Opening your locker…";keyNote.className="";
        const result=await scores.useLockerKey(keyInput.value);
        button.disabled=false;
        if(!result.ok){keyNote.textContent=result.error||"That key didn't work";keyNote.className="bad";return;}
        keyInput.value="";handleInput.value=result.handle;setNote("");
        keyNote.textContent="Welcome back, "+result.handle+"! Your tickets and prizes are here.";keyNote.className="good";
        if(!cardOk.disabled)cardOk.focus({preventScroll:true});
    });
    on(handleInput,"keydown",e=>{if(e.key==="Enter"){e.preventDefault();closeCard();}});
    on(action,"click",()=>start());
    on(document,"pointerlockerror",()=>{lockPending=false;});
    on(document,"pointerlockchange",()=>{
        const hadLock=looking;
        lockPending=false;looking=document.pointerLockElement===canvas;
        if(looking){dragging=false;mouseReleased=false;}
        else if(hadLock&&(freeWalking()||rides.active))mouseReleased=true;
    });
    on(window,"keydown",e=>{
        if(briefing==="settings"){
            if(e.code==="Escape"){e.preventDefault();closeSettings();}
            if(e.code==="Tab"){
                const controls=[...card.querySelectorAll("button,input,a[href]")].filter(element=>element.getClientRects().length&&!element.disabled);
                const index=controls.indexOf(ui.activeElement);
                if(index===-1||(e.shiftKey?index===0:index===controls.length-1)){
                    e.preventDefault();
                    controls[e.shiftKey?controls.length-1:0]?.focus();
                }
            }
            return;
        }
        if(briefing) {if(e.code==="Escape")stepAway();return;}
        if(e.code==="KeyO"&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&menuAvailable()){
            e.preventDefault();toggleMenu();return;
        }
        if(!menuOptions.hidden){
            if(e.code==="Escape"){e.preventDefault();setMenuOpen(false);menuToggle.focus();}
            return;
        }
        if(!looking&&!mouseReleased&&!e.repeat&&freeWalking()&&/^(Key[WASDE]|Arrow(Up|Left|Right|Down))$/.test(e.code))lockLook();
        if(pavilion.key(e)) return;
        if(pusher.key(e)) return;
        if(prizeCounter.key(e)) return;
        if(toys.key(e,freeWalking())) return;
        if(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","ShiftLeft","ShiftRight"].includes(e.code)) {keys.add(e.code);e.preventDefault();}
        if(e.code==="Space" && freeWalking() && !toys.riding && !gameMenu.contains(ui.activeElement)) {e.preventDefault();if(!e.repeat)jumpQueued=true;}
        if(e.code==="KeyE" && !e.repeat) start();
        if(e.code==="Tab" && !e.repeat && !e.shiftKey && freeWalking() && !gameMenu.contains(ui.activeElement) && ui.activeElement!==lockerOpen) {
            e.preventDefault();showLocker();return;
        }
        if((critterSelected||paperSelected||atWheel()) && isPlaying() && ["Digit1","Digit2","Digit3"].includes(e.code)) {selectedGun().setMode(Number(e.code.slice(-1))-1);trigger.cancel();}
        if(atWheel()&&e.code==="KeyR")backroad.reload();else if(!critterSelected && !paperSelected && e.code==="KeyR") app.fire("crackshot:reload");
        if(e.code==="KeyM" && !e.repeat) toggleMusic();
        if(e.code==="Escape") stepAway();
    });
    on(window,"pointerdown",()=>audio.unlock());
    on(window,"keydown",()=>audio.unlock());
    on(window,"keyup",e=>keys.delete(e.code));on(window,"blur",()=>keys.clear());
    function aim(e) {
        const b=canvas.getBoundingClientRect();
        cursor.x=(e.clientX-b.left)/b.width;cursor.y=(e.clientY-b.top)/b.height;
    }
    let held=0;
    // Drag-to-throw: lock aim at the press and use the downward pull for power.
    const pull={active:false,x:0,y:0,dx:0,dy:0,game:null};
    function pullMove(e) {
        if(!pull.active) return;
        const pullDistance=canvas.getBoundingClientRect().height*.3;
        const samples=pull.game.setSidePull?e.getCoalescedEvents?.():null;
        const locked=!!document.pointerLockElement;
        for(const sample of samples?.length?samples:[e]){
            if(locked){pull.dx+=sample.movementX||0;pull.dy+=sample.movementY||0;}
            else{pull.dx=sample.clientX-pull.x;pull.dy=sample.clientY-pull.y;}
            pull.game.setSidePull?.(pull.dx/pullDistance);
        }
        pull.game.setPull(Math.max(0,pull.dy)/pullDistance);
    }
    // A real finger on the page only reaches here when it lands on the card or a UI button; the
    // touch layer drives the game itself, through touchButtons().
    const realTouch=e=>e.isTrusted && e.pointerType!=="mouse" && touch.active;
    function buttons(e) {
        if(realTouch(e)||briefing==="settings"||!menuOptions.hidden) return;
        const now=e.buttons??0, pressed=now&~held;
        if((held&1) && !(now&1) && (milkSelected||basketSelected&&!atWheel())){
            if(!pull.active)aim(e);
            if(basketSelected && basket.stroke)basket.moveStroke(cursor.y,e.timeStamp,cursor.x*canvas.clientWidth/canvas.clientHeight);
            pull.active=false;
            const target=(basketSelected&&basket.lockStrokeAim&&strokeAim)||camera.camera.screenToWorld(cursor.x*canvas.clientWidth,cursor.y*canvas.clientHeight,8);
            strokeAim=null;
            (basketSelected?basket:milk).release(camera.getPosition(),target,ads,e.timeStamp);
        }
        if((held&1) && !(now&1) && dartsSelected) {
            aim(e);darts.release(camera.getPosition(),camera.camera.screenToWorld(cursor.x*canvas.clientWidth,cursor.y*canvas.clientHeight,8),ads);
        }
        if((held&1) && !(now&1) && (critterSelected||paperSelected||atWheel())) {
            aim(e);trigger.move(e.timeStamp,cursor.x,cursor.y);trigger.release();
        }
        held=now;
        if(pressed&2){aiming=isPlaying()&&!(basketSelected&&basket.noZoom);if(!pull.active)aim(e);}
        if(!(now&2)) aiming=false;
        if(pressed&1) primary(e);
    }
    function pointerMove(e) {
        if(realTouch(e)||briefing==="settings"||!menuOptions.hidden) return;
        if((critterSelected||paperSelected||atWheel()) && isPlaying()) {
            const bounds=canvas.getBoundingClientRect();
            const samples=e.getCoalescedEvents?.() ?? [];
            for(const sample of samples) trigger.move(sample.timeStamp,(sample.clientX-bounds.left)/bounds.width,(sample.clientY-bounds.top)/bounds.height);
            trigger.move(e.timeStamp,(e.clientX-bounds.left)/bounds.width,(e.clientY-bounds.top)/bounds.height);
        }
        if(basketSelected && basket.stroke && basket.charging && (e.buttons&1)){
            const bounds=canvas.getBoundingClientRect();
            for(const sample of e.getCoalescedEvents?.()??[])basket.moveStroke((sample.clientY-bounds.top)/bounds.height,sample.timeStamp,(sample.clientX-bounds.left)/bounds.height);
            basket.moveStroke((e.clientY-bounds.top)/bounds.height,e.timeStamp,(e.clientX-bounds.left)/bounds.height);
        }
        if((e.buttons??0)!==held) buttons(e);
        if(pull.active) pullMove(e); else if(!strokeAim) aim(e);
        pusher.pointer(e);prizeCounter.pointer(e);
        if((looking||dragging) && !approaching && !atCounter && !briefing && !pavilion.active && !pusher.active && !prizeCounter.active) {
            const k=(looking?.0022:.003)*lookGain, d=lookDelta(e.movementX||0,e.movementY||0);
            if(d){
                panYaw=(panYaw+d[0]*k)%(2*Math.PI);
                panPitch=Math.max(-1.2,Math.min(1.2,panPitch-d[1]*k));
            }
        }
    }
    on(canvas,"pointermove",pointerMove);
    on(window,"pointermove",e=>{if(pull.active&&e.target!==canvas)pullMove(e);});
    on(canvas,"contextmenu",e=>e.preventDefault());
    on(window,"pointerup",buttons);
    function cancelHeldInput() {
        aiming=false;held=0;pull.active=false;strokeAim=null;dragging=false;touchFiring=padFiring=false;
        keys.clear();trigger.cancel();darts.cancelCharge();milk.cancelCharge();basket.cancelCharge();
    }
    on(window,"blur",cancelHeldInput);
    on(canvas,"pointerup",()=>dragging=false);
    on(canvas,"lostpointercapture",()=>dragging=false);
    on(canvas,"pointerdown",buttons);
    on(canvas,"pointercancel",()=>{pull.active=false;strokeAim=null;trigger.cancel();darts.cancelCharge();milk.cancelCharge();basket.cancelCharge();held=0;aiming=false;dragging=false;});
    function primary(e) {
        if(pavilion.active)return;
        if(pusher.active){if(!briefing){audio.unlock();pusher.click();}return;}
        if(prizeCounter.active){if(!briefing){audio.unlock();prizeCounter.click();}return;}
        if(!atCounter && !approaching && ready) {
            if(!rides.active && !briefing && !rides.snacks.order.item && looking && toys.fire()) return;
            if(briefing || looking) return;
            // Click to take the mouse for free look; dragging still works where pointer lock is refused.
            mouseReleased=false;lockLook();
            dragging=true;
            if(e.isTrusted) canvas.setPointerCapture(e.pointerId);
            return;
        }
        if(!isPlaying()) return;
        audio.unlock();
        aim(e);
        if(milkSelected||basketSelected&&!atWheel()){
            const a=basketSelected?basket:milk;
            if(basketSelected && basket.stroke){
                a.charge(cursor.y,e.timeStamp,cursor.x*canvas.clientWidth/canvas.clientHeight);
                if(a.charging&&a.lockStrokeAim)strokeAim=camera.camera.screenToWorld(cursor.x*canvas.clientWidth,cursor.y*canvas.clientHeight,8);
                if(a.charging && e.isTrusted)canvas.setPointerCapture(e.pointerId);
            }else a.charge();
            if(a.setPull&&a.charging){pull.active=true;pull.game=a;pull.x=e.clientX;pull.y=e.clientY;pull.dx=pull.dy=0;}
            return;
        }
        if(dartsSelected){
            darts.charge();
            return;
        }
        if(derbySelected)return;
        if(critterSelected||paperSelected||atWheel()) {
            if(e.isTrusted) canvas.setPointerCapture(e.pointerId);
            trigger.press(selectedGun().mode,e.timeStamp,cursor.x,cursor.y);
            return;
        }
        const r=controller.round;
        if(!r.loaded && !r.reloadLeft) {audio.sfx("emptyClick");return;}
        if(!r.loaded || r.reloadLeft) return;
        const end=camera.camera.screenToWorld(cursor.x*canvas.clientWidth,cursor.y*canvas.clientHeight,12);
        const shotDir=end.clone().sub(camera.getPosition()).normalize();
        const duck=pickDuck(ducks,camera.getPosition(),shotDir);
        const impact=duck ? camera.getPosition().clone().add(shotDir.clone().mulScalar(pickDuck.distance)) : null;
        end.sub(camera.getPosition());
        const hits=r.hits;
        app.fire("crackshot:fire",duck?.row ?? null,duck?.key);
        targetHit=r.hits>hits; recoil=1;flash=.18;
        if(targetHit && impact) sparkBurst(impact,shotDir);
        audio.fire(targetHit);
        if(targetHit){audio.sfx("tinDuck",{row:duck.row,vel:.8,delay:.05});if(r.streak>1)audio.sfx("comboPing",{streak:r.streak,delay:.18});}
        else audio.sfx("bbMiss",{delay:.04});
        const origin=camera.getPosition();
        const railZ=duck ? duck.pivot.getPosition().z : -4.44;
        shotTo.copy(origin).add(end.mulScalar((railZ-origin.z)/end.z));
        gun.getWorldTransform().transformPoint(new Vec3(0,0,-.69),shotFrom);
        shotAge=0;
    }
    function fireCritter(x,y) {
        if(!isPlaying()){trigger.cancel();return;}
        const origin=camera.getPosition();
        const dir=camera.camera.screenToWorld(x*canvas.clientWidth,y*canvas.clientHeight,10).sub(origin).normalize();
        const impact=selectedGun().fire(origin,dir);
        if(impact===undefined&&atWheel())return;
        targetHit=!!impact; recoil=1; flash=.14; audio.fire(false);
        if(impact) sparkBurst(impact,dir); else audio.sfx("bbMiss",{delay:.04});
        gun.getWorldTransform().transformPoint(new Vec3(0,0,-.69),shotFrom);
        shotTo.copy(impact||origin.clone().add(dir.mulScalar(20))); shotAge=0;
    }
    function paperSweep(x0,y0,x1,y1) {
        if(x0===x1 && y0===y1) return null;
        const eye=camera.getPosition();
        function onSheet(x,y) {
            const ray=camera.camera.screenToWorld(x*canvas.clientWidth,y*canvas.clientHeight,8).sub(eye);
            const t=(paper.sheetZ-eye.z)/ray.z;
            return [(eye.x+t*ray.x-stallX)/sheetWidth+.5,.5-(eye.y+t*ray.y-targetY)/sheetWidth];
        }
        return paperStroke(...onSheet(x0,y0),...onSheet(x1,y1));
    }
    let lastPaperSound=-Infinity;
    function firePaper(x,y) {
        if(!isPlaying()) {trigger.cancel();return;}
        const origin=camera.getPosition();
        const end=camera.camera.screenToWorld(x*canvas.clientWidth,y*canvas.clientHeight,8);
        targetHit=paper.fire(origin,end.sub(origin).normalize(),2*(origin.z-paper.sheetZ)*Math.tan(camera.camera.fov*Math.PI/360)/canvas.clientHeight);
        recoil=1;flash=.12;
        const now=performance.now();
        if(now-lastPaperSound>32) {audio.fire(false);lastPaperSound=now;}
    }
    // Gun-entity-local anchor points (before the 0.75 entity scale): the butt plate
    // and the rear sight notch, which lies on the sight line through the bead.
    const buttAnchor=new Vec3(0,-.101,.29), sightAnchor=new Vec3(0,.040,-.012), paperSightAnchor=new Vec3(0,.0445,-.012);
    const shoulder=new Vec3(.15,-.205,-.2), pivot=new Vec3(), shoulderWorld=new Vec3(), eyeDir=new Vec3(), hipDir=new Vec3(), anchor=new Vec3(), placed=new Vec3();
    function poseGun(eye,target,reloading) {
        const sway=(1-.9*ads)*.0035;
        shoulder.set(.15+Math.sin(walkingTime)*sway,-.205-.06*reloading+Math.cos(walkingTime*1.3)*sway,-.2);
        camera.getWorldTransform().transformPoint(shoulder,shoulderWorld);
        eyeDir.sub2(target,eye).normalize();
        hipDir.sub2(target,shoulderWorld).normalize();
        const dir=new Vec3().lerp(hipDir,eyeDir,ads).normalize();
        // Hip: pivot on the shoulder. Sights: pivot on a point 0.27 m along the eye ray.
        pivot.copy(eye).add(eyeDir.clone().mulScalar(.27)).lerp(shoulderWorld,pivot,ads);
        pivot.sub(dir.clone().mulScalar(recoil*(.03+.01*ads)));
        anchor.lerp(buttAnchor,paperSelected ? paperSightAnchor : sightAnchor,ads);
        gun.setPosition(pivot);
        gun.lookAt(pivot.x+dir.x,pivot.y+dir.y,pivot.z+dir.z);
        gun.rotateLocal(recoil*(4-2*ads),0,0);
        // Move the gun so its anchor lands exactly on the pivot.
        gun.getWorldTransform().transformPoint(anchor,placed);
        gun.setPosition(pivot.clone().add(pivot.clone().sub(placed)));
    }
    // On touch screens the mouse and key names in on-screen text read as the touch buttons.
    const set=(el,value)=>{if(touch.active)value=touchText(value,currentVerb());else if(pad.active)value=padText(value,pad.names);if(el.textContent!==value)el.textContent=value;};
    const noKeys=parts=>touch.active?parts.filter(p=>!/^(LMB|RMB|R|M|1 Semi) /.test(p)):parts;
    let eyeLift=0;
    // Space jumps while walking the midway: about half a metre up, a little over 0.4 s in the air. The jump
    // carries the walking velocity it left the ground with; keys held in the air steer it, let go and it coasts.
    const JUMP_SPEED=5, JUMP_GRAVITY=24;
    let jumpY=0, jumpVy=0, jumpQueued=false, airVx=0, airVz=0;
    function collideWalker(p) {
        constrainPark(p);
        for(const [x,z,rad] of blockCircles) {
            const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
            if(d<rad){p.x=x+(d?dx/d:0)*rad;p.z=z+(d?dz/d:1)*rad;}
        }
        for(const [x0,x1,z0,z1] of blockBoxes) {
            if(p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1) {
                const push=[[p.x-x0,"x",x0],[x1-p.x,"x",x1],[p.z-z0,"z",z0],[z1-p.z,"z",z1]].sort((a,b)=>a[0]-b[0])[0];
                p[push[1]]=push[2];
            }
        }
    }
    // A native cursor remains aligned with the pointer between rendered frames.
    const waterCursor='url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2718%27 height=%2718%27%3E%3Ccircle cx=%279%27 cy=%279%27 r=%276%27 fill=%27none%27 stroke=%27%232b3134%27 stroke-width=%273%27/%3E%3Ccircle cx=%279%27 cy=%279%27 r=%276%27 fill=%27none%27 stroke=%27white%27 stroke-width=%271.5%27/%3E%3C/svg%3E") 9 9, crosshair';
    function frame(dt) {
        pad.poll();
        critters.tick();barn.tick(dt);for(const b of rings)b.tick(dt);pavilion.tick(dt);pusher.tick(dt,player);prizeCounter.tick(dt,player);milk.tick(dt);paper.tick(dt);darts.tick(dt);
        // Every game ends the same way: log the round once, then pop up the end card after a beat.
        const finished=atCounter && (critterSelected?critters.state:basketSelected?basket.state:milkSelected?milk.state:dartsSelected?darts.state:derbySelected?derby.state:paperSelected?paper.phase:controller.round.phase)==="results";
        if(finished) {
            if(!roundLogged) {
                roundLogged=true;
                const c=collectRound();
                const sub=c && scores.submit(c.game,{score:c.score,stats:c.stats});
                lastResult=sub ? {...c,...sub} : null;
                if(c)roundSounds(audio.sfx,c);
                sub?.synced.then(refreshHall);
            }
            if(!resultShown && !briefing) {
                resultWait+=Math.min(dt,.1);
                if(resultWait>(basketSelected&&basket===bingo?2.8:derbySelected?1.8:1.1)) {resultShown=true;showResult();}
            }
        } else {roundLogged=resultShown=false;resultWait=0;}
        const r=controller.round, playing=isPlaying();
        if(touch.active||pad.active) steerTouch(dt,playing);
        if((paperSelected||critterSelected||atWheel()) && playing) trigger.move(performance.now(),cursor.x,cursor.y);
        const focusX=critterSelected?critterX:basketSelected?(basket.standX??basket.x??basketX):milkSelected?milkX:dartsSelected?dartX:derbySelected?derbyX:paperSelected?stallX:atCounter||approaching?mallardX:Math.max(derbyX,Math.min(stallX,player.x-3.1));
        const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
        if(!playing) aiming=false;
        audio.musicDuck(playing||pavilion.active||pusher.active);
        // Footsteps: one step per stride walked, on the surface underfoot. Muted for now (2026-12-07,
        // user request); flip FOOTSTEPS to bring them back.
        if(FOOTSTEPS&&!briefing){
            const moved=Math.hypot(player.x-stepPos.x,player.z-stepPos.z);
            stepPos.x=player.x;stepPos.z=player.z;
            if(moved<1.2&&(!playing)){
                stepDist+=moved;
                if(stepDist>(moved/Math.max(dt,1e-3)>4.5?.95:.72)){
                    stepDist=0;stepLeft=!stepLeft;
                    const h=platformHeight(player.x,player.z),surface=h>.02&&h<.68?"stairs":approaching||atCounter?"wood":"dirt";
                    audio.sfx("footstep",{surface,vel:moved/Math.max(dt,1e-3)>4.5?1:.7,pitch:stepLeft?.95:1.06,force:true});
                }
            }
        }
        // Mallard Lake: rail chain clinks, ducks springing back up, the reload.
        if(playing&&!(critterSelected||basketSelected||milkSelected||dartsSelected||derbySelected||paperSelected)){
            if(Math.random()<dt*2)audio.sfx("railClink",{vel:.5});
            for(const key of prevDown)if(!r.down.has(key))audio.sfx("duckPop",{vel:.6});
            if(r.reloadLeft>0&&!prevReload)audio.sfx("reloadClicks");
        }
        prevDown=new Set(r.down.keys());prevReload=r.reloadLeft>0;
        const axis=(a,b,c,d)=>Number(keys.has(a)||keys.has(b))-Number(keys.has(c)||keys.has(d));
        const throttle=axis("KeyW","ArrowUp","KeyS","ArrowDown")-touch.move.y-pad.move.y;
        const steer=axis("KeyD","ArrowRight","KeyA","ArrowLeft")+touch.move.x+pad.move.x;
        if(rides.tick(Math.min(dt,.1),throttle,steer,player)){
            returnYaw=rides.active.heading*Math.PI/180+Math.PI;returnPitch=-.08;
            leaveRide();
        }
        timers.tick(dt);

        ads+=((aiming&&!r.reloadLeft?1:0)-ads)*Math.min(1,dt*11);
        if(ads<.001) ads=0;else if(ads>.999) ads=1;
        if(approaching) {


            const destination=new Vec3(focusX+(derbySelected ? -.73 : 0),1.72,critterSelected?5.05:basketSelected&&basket===barn?17.2:basket.counterZ??(basket.id?16.7:dartsSelected?6.5:4.3)), delta=destination.clone().sub(player);
            if(delta.length()<.08) {player.copy(destination);approaching=false;atCounter=true;showCard(critterSelected?"critter":basketSelected?(basket.id||"basket"):milkSelected?"milk":dartsSelected?"darts":derbySelected?"derby":paperSelected?"paper":"mallard");}
            else {player.add(delta.normalize().mulScalar(Math.min(dt*5.2,destination.distance(player))));walkingTime+=dt*9;}
        } else if(!playing && freeWalking()) {
            // Walk where you look: W/S along the facing, A/D strafe, anywhere on the lot.
            // The touch move stick adds in: a part push walks slowly, pushed to the rim it hurries.
            // On touch: a push within 15° of straight goes straight, half a push already walks at
            // close to full pace, and walking forward at an angle turns the view to follow, so you
            // steer like a car instead of crab-walking off line.
            let {x:sx,y:sy}=touch.move;
            const push=Math.hypot(sx,sy);
            if(push) {
                const snap=Math.PI/4, a=Math.atan2(sy,sx), near=Math.round(a/snap)*snap;
                const ang=Math.abs(a-near)<Math.PI/12?near:a, pace=Math.min(1,push*1.6);
                sx=Math.cos(ang)*pace;sy=Math.sin(ang)*pace;
                if(sy<-.3) panYaw=(panYaw+sx*1.4*dt)%(2*Math.PI);
            }
            // A controller's left stick walks at the pace of the push; clicking it in (L3) hurries
            // until the stick is let go.
            const px=pad.active?pad.move.x:0, pz=pad.active?pad.move.y:0;
            if(!px&&!pz) padHurry=false;
            const dx=Number(keys.has("KeyD")||keys.has("ArrowRight"))-Number(keys.has("KeyA")||keys.has("ArrowLeft"))+sx+px;
            const dz=Number(keys.has("KeyS")||keys.has("ArrowDown"))-Number(keys.has("KeyW")||keys.has("ArrowUp"))+sy+pz;
            const hurry=keys.has("ShiftLeft")||keys.has("ShiftRight")||padHurry;
            if(toys.riding) {
                // On the skateboard: push toward where you steer, coast when you let go (midway-toys.js).
                const n=Math.max(1,Math.hypot(dx,dz)), bx=player.x, bz=player.z;
                const [mx,mz]=toys.glide(dt,(dx*Math.cos(panYaw)-dz*Math.sin(panYaw))/n,(dx*Math.sin(panYaw)+dz*Math.cos(panYaw))/n,hurry);
                player.x+=mx;player.z+=mz;
                collideWalker(player);
                toys.settle(player.x-bx,player.z-bz,dt);
            } else {
            const run=hurry ? 6.5 : push>.9 ? 8 : push ? 5.5 : 4;
            const pace=run/Math.max(1,Math.hypot(dx,dz));
            let vx=(dx*Math.cos(panYaw)-dz*Math.sin(panYaw))*pace, vz=(dx*Math.sin(panYaw)+dz*Math.cos(panYaw))*pace;
            if(jumpQueued&&jumpY===0&&jumpVy===0){jumpVy=JUMP_SPEED;airVx=vx;airVz=vz;}   // take off with the walking velocity
            const airborne=jumpY>0||jumpVy>0;
            if(airborne) {
                if(dx||dz){const k=Math.min(1,dt*3);airVx+=(vx-airVx)*k;airVz+=(vz-airVz)*k;}
                vx=airVx;vz=airVz;
            }
            player.x+=vx*dt;player.z+=vz*dt;
            collideWalker(player);
            if((dx||dz)&&!airborne)walkingTime+=dt*(run>4?12:9);
            }
        }
        jumpQueued=false;
        if(jumpY>0||jumpVy>0) {
            jumpVy-=JUMP_GRAVITY*dt;jumpY+=jumpVy*dt;
            if(jumpY<=0||!freeWalking()){jumpY=0;jumpVy=0;}
        }
        eyeLift+=(platformHeight(player.x,player.z)-eyeLift)*Math.min(1,dt*9);
        toyRise+=((freeWalking()?toys.rise:0)-toyRise)*Math.min(1,dt*8);
        camera.setPosition(player.x,player.y+eyeLift+toyRise+jumpY,player.z);
        if(critterSelected && (atCounter || approaching)) camera.lookAt(critterX,1.48,-8);
        else if(basketSelected && basket.eye && atCounter){camera.setPosition(basket.eye);camera.lookAt(basket.look);}
        else if(basketSelected && basket.viewZ && atCounter)camera.lookAt(basket.x,basket.viewY,basket.viewZ);
        else if(basketSelected && basket.id && atCounter)camera.lookAt(basket.x,basket.id==="fish"?.75:basket.id==="peg"?2.35:.71,basket.id==="fish"?19.87:basket.id==="peg"?22.2:21.2);
        else if(basketSelected && atCounter) camera.lookAt(basketX,1.46,23.13);
        else if(milkSelected && atCounter) camera.lookAt(milkX,2.08,-2.6);
        else if(dartsSelected && atCounter) camera.lookAt(dartX,2.65,-6.75);
        else if(derbySelected && atCounter) camera.lookAt(derbyX-.73*ads,2.25-.77*ads,-3.5+1.704*ads);
        else if(paperSelected && atCounter) camera.lookAt(stallX,targetY,paper.sheetZ);
        else if(ads>0) {
            // Leaning into the sights: the view drifts toward the aimed point so the bead stays near centre.
            const reach=6.9, half=Math.tan(camera.camera.fov*Math.PI/360)*reach;
            camera.lookAt(focusX+(cursor.x-.5)*2*half*aspect*.55*ads,2.14-(cursor.y-.5)*2*half*.5*ads,-3.15);
        } else camera.lookAt(focusX,atCounter?2.14:2.72,atCounter&&!paperSelected?-3.15:0);
        if(!atCounter && !approaching) {
            const horizontal=Math.cos(panPitch);
            camera.lookAt(player.x+Math.sin(panYaw)*horizontal,player.y+eyeLift+toyRise+jumpY+Math.sin(panPitch),player.z-Math.cos(panYaw)*horizontal);
        }
        chaseTime=(chaseTime+dt)%1.55;
        for(const [mat,phase] of bulbs) {
            const wave=.5+.5*Math.cos(2*Math.PI*(phase/6-chaseTime/1.55));
            mat.emissiveIntensity=steadyLights.matches ? 2.4 : .52+4.4*wave*wave;
            mat.update();
        }
        camera.camera.fov=Math.min(96,Math.max(atCounter?(basketSelected&&basket.fov||(derbySelected?55:47)):50,2*Math.atan((atCounter ? .68 : .56)/Math.max(.45,aspect))*180/Math.PI))*(1-(paperSelected ? .89 : derbySelected ? .61 : .4)*ads);
        pusher.view(camera);
        prizeCounter.view(camera);
        pavilion.view(camera);
        // Keep the walk-up on its authored bearing; do not wind up the
        // seated camera with mouse deltas from pointer capture on entry.
        if(rides.stage==="walking")panYaw=panPitch=0;
        rides.view(panYaw,panPitch);
        const listener=camera.getPosition();
        audio.listen(listener.x,listener.z);
        visitors.tick(dt,atCounter||approaching||pavilion.active||pusher.active||prizeCounter.active);
        rides.snacks.tick(dt,freeWalking());
        toys.tick(dt,{free:freeWalking()&&!rides.snacks.order.item,player,bob:walkingTime,touch:touch.active,pad:pad.active});
        // Ski Slopes: the cursor slides the waiting ball across the deck, and drags it once grabbed.
        if(basketSelected && atCounter && basket.point)basket.point(camera.getPosition(),camera.camera.screenToWorld(cursor.x*canvas.clientWidth,cursor.y*canvas.clientHeight,8));
        if(derbySelected && atCounter){
            const eye=camera.getPosition();const ray=camera.camera.screenToWorld(cursor.x*canvas.clientWidth,cursor.y*canvas.clientHeight,8).sub(eye).normalize();
            derby.update(dt,eye,ray,!!(held&1));
        }
        audio.water(derbySelected&&atCounter&&derby.state==="playing"&&derby.spraying,derby.onTarget,derby.progress);
        const elapsed=(r.rules.duration-(r.remaining??r.rules.duration));
        for(const duck of ducks) {
            const extent=layout.turnX, span=2*extent;
            // The two carriers are half a belt apart. The hidden return runs
            // behind the scenery; neither duck crosses the other in the opening.
            const distance=elapsed*layout.rows[duck.row].speed+span*(.18+duck.row*.13+duck.slot*.5);
            const linearX=(distance%span)-extent;
            const edgeDistance=extent-Math.abs(linearX);
            const u=Math.min(1,edgeDistance/.32);
            const x=(duck.row%2===0 ? 1 : -1)*Math.sign(linearX)*(extent-edgeDistance*u*(2-u));
            const recovery=r.down.get(duck.key);
            duck.available=!recovery;
            // The bottom row rides lower so its heads clear the second shelf.
            duck.pivot.setLocalPosition(x+mallardX,.98+.78*duck.row-(duck.row?0:.06),-2.9);
            const fall=recovery ? Math.min(1,(recovery.duration-recovery.remaining)/.24,recovery.remaining/.22) : 0;
            duck.pivot.setLocalEulerAngles(-88*fall,0,0);
        }
        const clearAds=paperSelected && !adsGun.checked;
        gun.enabled=playing && (!basketSelected||atWheel()) && !milkSelected && !dartsSelected && !derbySelected && !(clearAds && ads>.82);
        const gunScale=paperSelected ? .75-.675*ads : .75;
        gun.setLocalScale(gunScale,gunScale,gunScale);
        if(playing) {
            if(recoil===1&&pad.active) pad.rumble(.35,.6,70);   // a shot just went off: a short kick in the hands
            recoil=Math.max(0,recoil-dt*6);flash=Math.max(0,flash-dt);
            const aimPoint=camera.camera.screenToWorld(cursor.x*canvas.clientWidth,cursor.y*canvas.clientHeight,8);
            const origin=camera.getPosition();
            const ray=aimPoint.sub(origin);
            aimPoint.mulScalar(((critterSelected ? -8 : paperSelected ? targetZ : -2.9)-origin.z)/ray.z).add(origin);
            walkingTime+=dt*1.7;
            if((!basketSelected||atWheel()) && !milkSelected && !dartsSelected && !derbySelected) poseGun(origin,aimPoint,r.reloadLeft?1:0);
            sight.style.left=cursor.x*100+"%";sight.style.top=cursor.y*100+"%";
            // A booth with shot spread (Broadside) sizes the circle to cover where the shot can land.
            const spread=basketSelected&&basket.spread||0;
            sight.style.width=sight.style.height=(spread?Math.max(10,2*spread/Math.tan(camera.camera.fov*Math.PI/360)*canvas.clientHeight/2):10)+"px";
            sight.style.opacity=String(clearAds || basketSelected || milkSelected || dartsSelected ? 1 : 1-ads);
            scope.style.opacity=String(ads);
            scope.style.setProperty("--x",cursor.x*100+"%");scope.style.setProperty("--y",cursor.y*100+"%");
            sight.className=flash>0 && targetHit?"hit":"";
        }
        updateSparks(dt);
        shotAge+=dt;
        bead.enabled=playing && shotAge<.085;
        if(bead.enabled) bead.setPosition(new Vec3().lerp(shotFrom,shotTo,shotAge/.085));
        canvas.style.cursor=playing?(derbySelected?waterCursor:"none"):dragging?"grabbing":"grab";
        sight.hidden=!playing||derbySelected;scope.hidden=!playing||basketSelected||milkSelected||derbySelected||dartsSelected;hud.hidden=!playing&&!(basketSelected&&basket.inspecting);
        power.hidden=!(playing && (basketSelected&&!atWheel()&&basket.id!=="beaver"||dartsSelected||milkSelected));
        if(!power.hidden) {
            const pitcher=basketSelected?basket:milkSelected?milk:darts;
            powerRest.style.width=(100-pitcher.power*100).toFixed(1)+"%";
            // Hoopin' paints the live green window for the aimed shot instead of a fixed sweet spot.
            const hoop=basketSelected&&basket.id==="hoops", g=(hoop||pitcher.lockStrokeAim||pitcher.showGreen)&&pitcher.green;
            power.classList.toggle("hoop",hoop||!!pitcher.lockStrokeAim||!!pitcher.showGreen);
            powerGreen.hidden=!g;
            if(g){powerGreen.style.left=(g[0]*100).toFixed(1)+"%";powerGreen.style.width=((g[1]-g[0])*100).toFixed(1)+"%";}
            const p=pitcher.power;
            set(powerLabel,pitcher.powerLabel??(basketSelected?(pitcher.charging?"Release to lob":"Hold LMB for power"):!pitcher.charging?"Hold LMB · drag back for power · release":p<.5?"Weak…":p<=.8?(p>=.72?"Perfect · let go!":"Good"):"Too hard!"));
        }
        message.hidden=playing||!!briefing||pavilion.active||pusher.active||prizeCounter.active;
        gameMenu.hidden=!menuAvailable();
        if(gameMenu.hidden&&!menuOptions.hidden)setMenuOpen(false);
        lockerOpen.hidden=!freeWalking();
        reticle.hidden=!(looking||pad.active)||atCounter||approaching||!!briefing||pavilion.active||pusher.active||prizeCounter.active;
        leave.hidden=!atCounter && !approaching && !rides.active;
        if(rides.active){
            const tank=rides.active.name===TANK&&rides.stage==="running", d=rides.driver;
            walkup.hidden=reticle.hidden=action.hidden=true;
            set(leave,touch.active?"Exit ride":pad.active?"Exit ride · "+pad.names.b:"Exit ride · E / Esc");
            if(tank&&!touch.active&&!pad.active)set(leave,"Exit ride · Esc");
            const hint=touch.active?"Drag to look":pad.active?"Right stick to look":"Mouse to look";
            const gas=touch.active||pad.active?"Left stick to drive":"W/S drive · A/D steer";
            set(prompt,tank?(d.finished?"Finish!   "+d.time.toFixed(2)+" s   ·   "+(touch.active?"Tap EXIT":"Exit to ride again"):
                gas+"   ·   "+(touch.active?"Tap HORN":pad.active?pad.names.a+" horn":"E horn")+"   ·   "+Math.max(0,Math.floor(d.progress*50/Math.PI))+"%"):
                rides.active.name+"   ·   "+(rides.boarding||rides.stage==="leaving"?rides.boardingText:hint));
            touch.update({show:true,verb:tank&&!d.finished?"HORN":"EXIT",music:audio.musicOn});
            return;
        }
        // Standing in front of a booth pops up its invitation. E picks the same booth start() does.
        const nearBooth=nearCritters() || nearRing() || nearBarn() || nearFrontBooth();
        const showTop=ready&&!atCounter&&!approaching&&!briefing&&pavilion.near(player);
        const showPusherUp=showTop||ready && !atCounter && !approaching && !briefing && pusher.near(player);
        const showPrizeUp=ready && !atCounter && !approaching && !briefing && !showPusherUp && player.x>=-45 && prizeCounter.near(player);
        const showHallUp=ready && !nearRing() && nearHall() && !atCounter && !approaching && !briefing && !showPusherUp && !showPrizeUp;
        if(ready && !atCounter && !briefing && nearHall() && performance.now()-hallAt>45000) refreshHall();
        const order=rides.snacks.order,snack=freeWalking()&&nearSnack(player),eating=freeWalking()&&order.item;
        const rideGate=freeWalking()&&nearGate(player);
        const showWalkup=ready && !eating && (snack||rideGate||nearBooth||showHallUp||showPusherUp||showPrizeUp) && !atCounter && !approaching && !briefing;
        set(walkupVerb,snack?"to buy":rideGate?"to ride":showHallUp?"to read":showPrizeUp?"to trade":"to play");
        set(walkupKey,touch.active?(snack?"BUY":rideGate?"RIDE":showHallUp?"READ":showPrizeUp?"TRADE":"PLAY"):pad.active?pad.names.a:"E");
        walkup.style.top=snack?(touch.active?"37%":"74%"):"";
        if(snack)set(walkupBooth,snack.name+" · 1 ticket");
        else if(rideGate)set(walkupBooth,rideGate.name);
        else if(showHallUp) set(walkupBooth,"Hall of Fame");
        else if(showPusherUp) set(walkupBooth,showTop?pavilion.stationTitle:pusher.stationTitle);
        else if(showPrizeUp) set(walkupBooth,prizeCounter.stationTitle);
        else if(showWalkup) set(walkupBooth,nearCritters()?"Critter Crack Shot":nearRing()?(nearRing().stationName?.(player.x)??nearRing().title):nearBarn()?"Basket Case":player.x<(dartX+derbyX)/2?"Sky Pop":player.x<(derbyX+mallardX)/2?"Splash & Dash":nearestMilk()?"Spilled Milk":nearestPaper()?"Paper Punch":"Mallard Lake");
        walkup.hidden=!showWalkup||pavilion.active||pusher.active||prizeCounter.active;
        // After a round, Play again sits under the results at the counter.
        action.hidden=!ready||!atCounter||playing||!!briefing||(paperSelected && paper.phase==="returning");
        set(hud,critterSelected&&playing?critters.hud:basketSelected&&(playing||basket.inspecting)?basket.hud:milkSelected && playing?milk.hud:dartsSelected && playing?darts.hud:derbySelected && playing ? derby.hud : paperSelected&&playing?noKeys(["Target · "+paper.targetName,paper.percent+"% red punched",paper.seconds.toFixed(1)+"s",paper.ammo+" BBs",(adsGun.checked?"RMB · Iron sights":"RMB · Zoom"),"1 Semi · 2 Burst · 3 Automatic",["Semi","Burst","Automatic"][paper.mode]]).join("   |   "):playing?noKeys([r.score+" pts",Math.ceil(r.remaining)+"s",r.reloadLeft?"Reloading…":r.loaded+" loaded",r.reserve+" spare","LMB · Fire","RMB · Aim","R · Reload","M · Music"]).join("    |    "):"");
        // ACTION reads PLAY (or READ) at a booth's walk-up and after a round, FIRE / SPRAY / THROW in play.
        const touchVerb=eating?"EAT":snack?"BUY":rideGate?"RIDE":playing?currentVerb():atCounter?(action.hidden?null:"PLAY"):showHallUp?"READ":showWalkup?"PLAY":toys.carrying&&freeWalking()?"FIRE":null;
        walkupShown=showWalkup||!!eating;
        touch.update({show:allReady&&!briefing,verb:touchVerb,zoom:playing&&!(basketSelected&&basket.noZoom),reload:playing&&!critterSelected&&!paperSelected&&(!basketSelected||atWheel())&&!milkSelected&&!dartsSelected&&!derbySelected,
            mode:(paperSelected||critterSelected||atWheel())&&playing?selectedGun().mode:null,music:audio.musicOn});
        if(!ready)return;
        if(eating){
            set(prompt,order.item.name+"   ·   "+(touch.active?"Tap EAT":pad.active?pad.names.a+" to eat":"E to eat")+"   ·   "+order.bites+(order.bites===1?" bite":" bites")+" left");return;
        }
        if(snack){
            const balance=scores.account?.wallet.balance;
            set(prompt,order.message||(balance==null?"One ticket per snack":balance+" tickets left"));return;
        }
        if(rideGate){set(prompt,rideGate.duration?"Ride free · Look around from your seat":rideGate.name===TANK?"Drive one lap · Stay between the striped kerbs":"Front seat reserved · Walk straight on");return;}
        set(prompt,critterSelected&&critters.state==="results"?"Time up · E to play again":basketSelected&&basket.state==="results"?basket.result+" · E to play again":milkSelected && milk.state==="results"?milk.result+" · E to play again":dartsSelected && darts.state==="results"?darts.result+" · E to play again":derbySelected && derby.state==="results" ? derby.result+" · E to race again · Esc to step away" : paperSelected && paper.phase==="returning"?"Returning your target…":paperSelected && atCounter && paper.phase==="results"?
            (paper.won?"Winner! "+paper.targetName+" punched clean":paper.paid?"Nice shooting":"No prize this time")+" · "+paper.score+" pts · "+paper.percent+"% red punched"+(paper.lostPercent?" · "+paper.lostPercent+"% fell away":"")+" · "+paper.tickets+" tickets"+" · "+paper.used+" BBs used · "+paper.ammo+" left · E to play again":approaching?"Walking to the counter…":r.phase==="results" && atCounter?
            (r.reason==="ammo"?"Out of ammunition":"Time up")+" · "+r.score+" points · "+r.hits+"/"+r.shots+" hits · Best "+controller.best+" · E to play again":
            pad.active&&!touch.active?(nearHall()?pad.names.a+" to read the Hall of Fame":showWalkup?pad.names.a+" to step up to "+walkupBooth.textContent:"Left stick walks · right stick looks around · walk up to a booth to play")+" · "+pad.names.view+(audio.musicOn?" mutes music":" plays music"):
            touch.active?(nearHall()?"Tap READ for the Hall of Fame":showWalkup?"Tap PLAY to step up to "+walkupBooth.textContent:"Left stick walks · right stick or a drag looks around · walk up to a booth to play"):
            !showWalkup&&!atCounter?"WASD to walk · Approach a booth to play · Follow the lamps to the rides":
            (nearHall()?"E to read the Hall of Fame · WASD to walk · "+(audio.musicOn?"M mutes music":"M plays music"):looking?"Mouse to look · WASD to walk · Shift to hurry · Esc frees the mouse · E to play ":"Click to look around · WASD to walk · E to play ")+(nearCritters()?"Critter Crack Shot":nearRing()?nearRing().title:nearBarn()?"Basket Case":player.x<(dartX+derbyX)/2?"Sky Pop":player.x<(derbyX+mallardX)/2?"Splash & Dash":nearestMilk()?"Spilled Milk":nearestPaper()?"Paper Punch":"Mallard Lake")+(audio.musicOn?" · M mutes music":" · M plays music"));
    }
    // Developer hook for automated browser checks (?debug only): screen positions of live ducks.
    if(new URLSearchParams(location.search).has("debug")) window.__crackshot={
        ducks:()=>ducks.filter(d=>d.available).map(d=>{const p=camera.camera.worldToScreen(d.hits[0].getPosition());return {row:d.row,x:p.x/canvas.clientWidth,y:p.y/canvas.clientHeight};}),
        sparks:()=>sparks.filter(s=>s.e.enabled).length,
        player,critters,derby,paper,firePaper,milk,basket,rings,hall,fourth,pavilion,pusher,prizeCounter,toys,
        look:(yaw,pitch=.055)=>{panYaw=yaw;panPitch=pitch;},
        app,optics,sun,pacer,audio,scores,rides,visitors,collideWalker,
        skipWelcome:()=>{if(briefing==="welcome"||briefing==="howto"){briefing=null;panel=null;card.hidden=true;howtoSkipRow.hidden=true;}}   // tests only: walk the midway without signing in
    };
    const handle=app.on("update",frame);
    frame(0);
    showCard("welcome");
    return ()=>{
        handle.off();download.abort();blobUrls.splice(0).forEach(url=>URL.revokeObjectURL(url));visitors.destroy();rides.destroy();timers.destroy();removeDetails();removePassage();removeWalkups();removeMilkField();app.assets.remove(dairyAsset);dairyAsset.unload();critters.destroy();barn.destroy();for(const b of rings)b.destroy();darts.destroy();derby.destroy();paper.destroy();hall.destroy();pavilion.destroy();pusher.destroy();prizeCounter.destroy();toys.destroy();audio.destroy();input.abort();touch.destroy();pad.destroy();host.remove();canvas.style.cursor="";
        pacer.destroy();lighting.shadowsEnabled=previousLighting.shadows;lighting.cells=previousLighting.cells;optics.destroy();app.scene.ambientLight.copy(previousAmbient);world.destroy();model.off();app.assets.remove(model);model.unload();clearSky();
        Object.values(palette).forEach(mat=>mat.destroy());sparkMat.destroy();
    };
}















