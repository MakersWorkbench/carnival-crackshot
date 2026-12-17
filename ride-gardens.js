import {Texture} from "playcanvas";
import {brass,iron,lacqueredWood as wood} from "./ride-materials.js";
import {clearFront} from "./park-stops.mjs";
import {gates,onTrail} from "./park-map.mjs";

const {PI,cos,sin,hypot}=Math,turn=PI*2;
const warm=[1,.72,.28],ivory=[.95,.79,.51],red=[.64,.029,.028],aqua=[.012,.29,.34],navy=[.019,.051,.131],
    rose=[.94,.07,.29],leaf=[.065,.183,.041],sun=[1,.49,.027],ink=[.034,.021,.022];
const petals=[rose,ivory,sun,[.89,.076,.028],[.46,.11,.73]];
function sequence(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// Tile a hand-shaped privet leaf, including a lighter sunward half and
// a midrib. Mipmaps keep the hedge from sparkling past the train windows.
export function hedgeMap(device){
    const c=document.createElement("canvas"),n=512;c.width=c.height=n;
    const ctx=c.getContext("2d"),rng=sequence(83);
    ctx.fillStyle="#13271c";ctx.fillRect(0,0,n,n);
    for(let i=0;i<6900;i++){
        const x=rng()*n,y=rng()*n,a=rng()*turn,w=4+7*rng(),l=7+rng()*12;
        const hue=74+rng()*65,light=17+rng()*26;
        for(const u of [x,x<30?x+n:x-n])for(const v of [y,y<30?y+n:y-n]){
            if(u< -24||u>n+24||v< -24||v>n+24)continue;
            ctx.save();ctx.translate(u,v);ctx.rotate(a);
            for(const sign of [-1,1]){
                ctx.beginPath();ctx.moveTo(-l,0);ctx.quadraticCurveTo(-l*.3,w*sign*1.72,l,0);ctx.closePath();
                ctx.fillStyle="hsl("+hue+" 49% "+(light+sign*5)+"%)";ctx.fill();
            }
            ctx.beginPath();ctx.moveTo(-l,0);ctx.lineTo(l*.71,0);
            ctx.strokeStyle="#efffa159";ctx.lineWidth=.85;ctx.stroke();ctx.restore();
        }
    }
    const texture=new Texture(device,{name:"Privet leaf",srgb:true,mipmaps:true,anisotropy:4});
    texture.setSource(c);return texture;
}
function frame(x,z,a=0){
    const u=cos(a),v=sin(a);
    return (dx,h,dz=0)=>[x+dx*u-dz*v,h,z+dx*v+dz*u];
}
const rotate=(x,z,r,a,y)=>[x+cos(a)*r,y,z+sin(a)*r];

// A clipped row has a chamfered crown and uneven top shoots. Short spans
// with shared end rings turn naturally around the ride pads.
function hedge(g,line,h=.95){
    const rng=sequence(811);
    let last;
    line.forEach(([x,z],i)=>{
        const [u,v]=line[Math.max(0,i-1)],[s,t]=line[Math.min(line.length-1,i+1)];
        const p=frame(x,z,Math.atan2(t-v,s-u));
        const top=h+.08*rng(),r=.37+.08*rng();
        const section=[p(0,-.16,-r),p(0,top-.21,-r),p(0,top,-r+.15),p(0,top,r-.15),p(0,top-.21,r),p(0,-.16,r)];
        if(last){
            for(let j=0;j<5;j++){
                const k=[.63,.88,1.05,.91,.7][j];
                g.quad(last[j],section[j],section[j+1],last[j+1],[k,k,k],5);
            }
        }
        if(!i||i===line.length-1)g.quad(section[0],section[2],section[3],section[5],[.76,.76,.76],5);
        last=section;
    });
}
function fence(g,x,z,u,v,height=.81){
    const length=hypot(u-x,v-z),p=frame(x,z,Math.atan2(v-z,u-x));
    for(const y of [.22,height*.76])g.beam(p(0,y),p(length,y),.072,ivory);
    const count=Math.ceil(length/.255);
    for(let j=0;j<count;j++){
        const k=length*(j+.5)/count;
        for(const side of [-.04,.04]){
            g.quad(p(k-.075,-.12,side),p(k+.075,-.12,side),p(k+.075,height,side),p(k-.075,height,side),ivory);
            g.quad(p(k-.075,height,side),p(k+.075,height,side),p(k,height+.097,side),p(k,height+.097,side),ivory);
        }
        g.quad(p(k-.075,-.11,-.04),p(k-.075,height,-.04),p(k-.075,height,.04),p(k-.075,-.11,.04),[.53,.39,.2]);
    }
    const n=Math.ceil(length/3.15);
    for(let j=0;j<=n;j++){
        const k=length*j/n;
        g.beam(p(k,-.12),p(k,height+.21),.139,aqua);
        g.beam(p(k,height+.15),p(k,height+.23),.19,brass);
        g.lamp(p(k,height+.33),warm,j/7,.105);
    }
}

// Geraniums and daisies in banded ceramic crocks.
function planter(g,x,z,i){
    const wall=[red,aqua,navy][i%3],p=(y,u,v)=>[x+u,y,z+v];
    g.lathe(p,[[-.11,.284],[.012,.282],[.41,.379],[.465,.413],[.528,.409],[.524,0]],wall,14);
    for(const [h,r] of [[.06,.308],[.372,.379],[.457,.417]])g.lathe(p,[[h,r],[h+.032,r+.003]],brass,14);
    g.lathe(p,[[.529,.351],[.53,0]],ink,14);
    for(let j=0;j<20;j++){
        const a=j*2.4,r=j%2?.13:.24,b=a+.21;
        const tip=rotate(x,z,j%2?.39:.49,b,j%2?.77:.605);
        g.quad(rotate(x,z,r,a,.53),rotate(x,z,.35,b-.27,.76),tip,rotate(x,z,.32,b+.17,.706),j%3?leaf:[.19,.39,.061]);
    }
    for(let j=0;j<11;j++){
        const a=j*2.4,r=.31*Math.sqrt(j/10),h=1.025-.27*r+.073*sin(j*6.92+i);
        const [u,,v]=rotate(x,z,r,a,h),color=petals[(i+(j%3?0:1))%5];
        g.beam(rotate(x,z,r*.55,a,.538),[u,h,v],.014,leaf);
        const f=(t,d,y)=>[u+cos(t)*d,h+y+.42*cos(t-a)*d,v+sin(t)*d];
        for(let k=0;k<6;k++){
            const t=k*turn/6;
            g.quad(f(t,.011,0),f(t-.48,.076,.032),f(t,.109,.016),f(t+.48,.076,.032),color);
        }
        g.ball([u,h+.018,v],.037,.035,.037,sun,5);
    }
}
function balloons(g,x,z,i){
    const colors=[aqua,rose,sun,red,[.05,.48,.95],ivory];
    for(let j=0;j<7;j++){
        const a=j*2.4+i,r=j===0?.025:.395;
        const [u,h,v]=rotate(x,z,r,a,2.52+(j===0?.71:j%2*.392));
        const color=colors[(j+i)%6];
        g.beam([x,.72,z],[u,h-.29,v],.012,ivory);
        g.lathe((d,x,z)=>[u+x,h+d,v+z],[[-.36,.047],[-.317,.017],[-.19,.157],[-.04,.234],[.08,.246],[.194,.197],[.262,.12],[.294,0]],color,10);
        g.ball([u-.078,h+.147,v+.195],.026,.041,.016,ivory,5);
    }
}

// Midway colour overhead, with the low point at least 3.8 m above the path.
function pennants(g,x,z,a,span=7.6){
    const p=frame(x,z,a),r=span/2;
    const cable=t=>p(span*(t-.5),4.97-.72*sin(t*PI));
    for(const s of [-1,1]){
        g.beam(p(s*r,-.12),p(s*r,5.19),.091,aqua);
        g.beam(p(s*r,-.12),p(s*r,.51),.21,brass);
        g.lamp(p(s*r,5.25),warm,s,.144);
    }
    const n=Math.floor(span/.49);
    for(let j=0;j<n;j++){
        const a=j/n,b=(j+1)/n,top=cable(a),right=cable(b);
        g.beam(top,right,.021,ink);
        const tip=cable((a+b)/2);tip[1]-=.46;tip[2]+=.085;
        g.quad(cable(a+.006),cable(b-.006),tip,tip,[red,sun,aqua,ivory][j%4]);
        g.lamp(top,warm,j/7,.066);
    }
}

// Painted wagon wheels, striped valance and a display of candy apples.
function cart(g,x,z,a,i){
    const p=frame(x,z,a),paint=[red,aqua,navy][i%3];
    for(const side of [-.54,.54])for(const offset of [-.84,.84]){
        const hub=p(offset,.38,side);
        const at=t=>p(offset+.42*cos(t),.38+.42*sin(t),side);
        for(let j=0;j<14;j++){
            g.beam(at(j*turn/14),at((j+1)*turn/14),.061,paint);
            if(j%2===0)g.beam(at(j*turn/14),hub,.026,brass);
        }
        g.ball(hub,.103,.103,.104,brass,8);
    }
    for(let j=0;j<12;j++){
        const u=(j-5.5)*.181;
        for(const s of [-.492,.492])g.quad(p(u-.088,.5,s),p(u+.088,.5,s),p(u+.088,1.175,s),p(u-.088,1.175,s),paint);
    }
    for(const s of [-1,1])g.quad(p(s*1.082,.5,-.49),p(s*1.082,.5,.49),p(s*1.082,1.175,.49),p(s*1.082,1.175,-.49),paint);
    for(const y of [.5,.58,1.08,1.175]){
        g.quad(p(-1.16,y,-.55),p(1.16,y,-.55),p(1.16,y,.55),p(-1.16,y,.55),wood);
        for(const s of [-.552,.552])g.beam(p(-1.16,y,s),p(1.16,y,s),.061,brass);
    }
    for(const s of [-1,1]){
        for(const d of [-1,1])g.beam(p(s*1.013,1.16,d*.455),p(s*1.013,2.28,d*.455),.065,brass);
        for(let k=0;k<10;k++){
            const u=-1.38+k*.276,v=u+.276,c=k%2?paint:ivory;
            g.quad(p(u,2.54),p(v,2.54),p(v,2.22,s*.858),p(u,2.22,s*.858),c);
            g.quad(p(u,2.22,s*.858),p(v,2.22,s*.858),p(v,2.03,s*.858),p(u,2.03,s*.858),c);
            g.lamp(p((u+v)/2,2.05,s*.88),warm,k/5,.045);
        }
        for(let k=0;k<6;k++){
            const u=(k-2.5)*.295;
            g.ball(p(u,1.349,s*.216),.127,.14,.121,k%2?red:rose,8);
            g.beam(p(u,1.41,s*.216),p(u,1.636,s*.216),.021,ivory);
        }
    }
    balloons(g,x+1.04*cos(a),z+1.04*sin(a),i);
}

function picnic(g,x,z,c){
    const p=(a,r,y)=>rotate(x,z,r,a,y);
    g.beam([x,-.12,z],[x,3.31,z],.086,brass);
    g.lathe((y,u,v)=>[x+u,y,z+v],[[.7,0],[.7,1],[.79,1],[.79,0]],wood,20);
    for(let i=0;i<16;i++){
        const a=i*turn/16,b=(i+1)*turn/16,col=i%2?c:ivory;
        g.quad(p(a,2.15,2.51),p(b,2.15,2.51),p(b,.01,3.24),p(a,.01,3.24),col);
        g.quad(p(a,2.15,2.51),p(b,2.15,2.51),p(b,2.15,2.28),p(a,2.15,2.28),col);
        g.lamp(p(a,2.14,2.27),warm,i/5,.054);
        if(i%4===0){
            g.beam(p(a,1.27,-.11),p(a,1.27,.45),.086,iron);
            const [u,,v]=p(a,1.27,.44);
            g.lathe((y,x,z)=>[u+x,y,v+z],[[.4,0],[.4,.32],[.51,.32],[.51,0]],c,12);
        }
    }
}

// Short, culled sections. Leave the entire walking surface open at every fork,
// plus space behind the ropes to reach benches and face the boarding platforms.
function border(g,points,height=1,pickets=false){
    for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],[u,v]=points[i],n=Math.ceil(hypot(u-x,v-z)/.64);
        let run=[];
        function finish(){
            if(run.length>1){
                if(pickets)fence(g,...run[0],...run.at(-1),height);
                else hedge(g,run,height);
            }
            run=[];
        }
        for(let j=0;j<=n;j++){
            const a=x+(u-x)*j/n,b=z+(v-z)*j/n;
            if(!clearFront(a,b,.31)||onTrail(a,b,pickets?2.16:2.73)||gates.some(s=>hypot(a-s.x,b-s.z)<2.78))finish();
            else run.push([a,b]);
        }
        finish();
    }
}

export function gardens(g,area){
    const row=(points,h)=>border(g,points,h);
    const rail=(points,h=.78)=>border(g,points,h,true);
    const pots=list=>list.forEach(([x,z],i)=>{
        if(!clearFront(x,z,.37)||onTrail(x,z,2.1))return;
        planter(g,x,z,i);
        if(i%5===1)balloons(g,x,z,i);
    });
    const flags=list=>list.forEach(([x,z,a,w])=>pennants(g,x,z,a,w));
    if(area===0){
        // West gate, the swing circle and the narrow return by the Prize Counter.
        rail([[-55,-9],[-55,-5],[-54,1],[-54,9],[-55,14],[-55,19]]);
        row([[-56,1],[-56,10],[-58,14]],1.3);
        row([[-53.7,14],[-53.7,20]],.84);
        rail([[-55,25],[-55,31],[-58,34],[-65,34]]);
        row([[-54,28],[-54,34],[-55.5,42],[-55.5,47]],1.14);
        rail([[-56.55,43],[-56.55,57],[-61,60.8],[-70,62],[-80,60.4]]);
        row([[-55.5,54],[-54,58],[-52,62]],.87);
        row([[-47.36,20],[-47.55,32],[-48,38],[-48,41]],1.17);
        rail([[-47,1],[-47,-15],[-47,-19]]);
        rail([[-56,7],[-59,7],[-59,14],[-56,14]]);
        cart(g,-55.8,36.8,PI/2,1);
        picnic(g,-62,6,aqua);
        pots([[-53,6],[-53,15],[-52.6,18],[-47.55,22],[-47.9,30.75],[-53.8,32],[-48.55,34],[-54.14,40],[-54.38,46.8],[-54.35,54],[-46.2,60.9],[-47.5,-8],[-53.5,-7],[-52.7,-14],[-47.6,-14]]);
        flags([[-50,6.6,0,6.45],[-50,16,0,6.4],[-50.5,32,0,6.7],[-51.6,39,0,6.4],[-49,63,0,6.1],[-50.4,-9,0,6.3]]);
    }else if(area===1){
        // Coaster plaza. A garden screen in front of the plain backs of the shops.
        row([[-44,-20.3],[-38,-20.3],[-34,-20.6],[-27,-20.6],[-19,-22],[-12,-21],[-5,-20],[5,-17],[16,-17],[29,-17],[37,-17]],1.44);
        row([[-46,-28],[-37,-29],[-34,-30]],.84);
        rail([[-31,-33],[-28,-31],[-17,-34],[-5,-30],[6,-26],[14,-26]]);
        row([[3,-28],[12,-28],[17,-28]]);
        row([[23,-26.4],[32,-26.4],[39,-25]],1.04);
        rail([[26,-24],[36,-25],[43,-23],[47,-19]]);
        row([[38,-18],[40,-14],[40,-9],[40,-5]],1.12);
        cart(g,-34,-22,0,2);cart(g,7,-18,0,0);
        picnic(g,-16,-24,red);picnic(g,-8,-21.5,aqua);
        picnic(g,34,-16,red);
        pots([[-46,-21],[-44,-26.9],[-38,-23],[-36,-28],[-27,-25],[-24,-30.8],[-19,-26],[-11,-25],[-7,-23],[0,-21],[4,-24.4],[11,-23.9],[14,-18.45],[17,-23.7],[23,-23.8],[26,-18.9],[32,-23.6],[38,-23],[41.4,-18.6],[38.8,-13.1]]);
        flags([[-43,-24.65,PI/2],[-25,-27.65,1.34],[-14,-29,1.92],[-2,-24.3,1.83],[11.3,-20.88,PI/2],[30,-20.86,PI/2],[39,-17,2.54]]);
    }else if(area===2){
        // Close off the kart course and plant the edge of its central tent.
        const ring=(rx,rz)=>Array.from({length:37},(_,i)=>[69+rx*cos(i*turn/36),-12+rz*sin(i*turn/36)]);
        row(ring(19.75,14.4),1.01);rail(ring(18.47,13.43),.71);
        row(ring(7.85,5.94),.76);
        for(let j=0;j<12;j++){
            const a=j*PI/6;
            planter(g,69+8.9*cos(a),-12+6.84*sin(a),j);
            if(j%3===1)balloons(g,69+8.9*cos(a),-12+6.84*sin(a),j);
        }
        row([[42,-6],[43,2],[43,3.3]],1.53);
        row([[51,2],[51.8,6],[52.3,9]],.92);
        rail([[51,13.5],[51,19],[53,23]]);
        row([[43,19],[43,26],[43,32],[44,36],[45,36]],1.21);
        row([[50,19],[51,22],[51,27]],.77);
        rail([[51.2,33.7],[51.2,36.9],[53,38.2],[65,39.6]]);
        picnic(g,48,36,red);

        cart(g,42.51,-1.7,PI/2,1);
        pots([[42,-8],[47.6,-4],[43.2,-4.5],[48.9,.8],[50.2,4.9],[42.4,3.55],[44.5,8.52],[44.5,12.88],[49.61,18.3],[44.51,20.8],[49.6,22],[44.65,24.5],[50.2,26.8],[44.39,29],[46.09,33.5],[51.2,33.1]]);
        flags([[45.33,-3,0,6.85],[47,20,0,6.28],[47,27.7,0,6.18]]);
    }else if(area===3){
        // The timber coaster and the south towers.
        row([[-79,63],[-70,61.8],[-60,64.4],[-51,65.6]],.86);
        rail([[-78,68.3],[-81,69.5],[-84,76]]);
        row([[-71,71.9],[-60,72.25],[-52,72.48],[-49,74]],1.06);
        rail([[-71,70.6],[-61,71],[-56,71.2]]);
        row([[-45.9,76.4],[-37,79.7]],1.21);
        row([[-39,73.2],[-30,73.2],[-23,74.9],[-16,76.3],[-6,79.6]],1.29);
        rail([[-29,80.8],[-20,82],[-15,84.8]]);
        row([[-24,84.3],[-16,86.6]],.91);
        cart(g,-64,71.02,.08,0);
        picnic(g,-40,79.4,red);picnic(g,-12.5,75.2,aqua);
        pots([[-76.46,65.35],[-71.36,67.49],[-63,65.26],[-58,70.9],[-56.4,66],[-53.5,71.2],[-46,65.5],[-45.77,75.8],[-40.3,77.65],[-35,74.47],[-29.4,79.95],[-24,75.7],[-18,76.8],[-16,82.96],[-11,78.7]]);
        flags([[-69.5,64.8,1.85,6.26],[-57,68.3,PI/2,6.42],[-42,74,.43+PI/2,6],[-27,77.4,PI/2,6.45],[-17,79.67,1.86,6.45]]);
    }else{
        // Moon Diver end garden and a pair of striped picnic shades.
        row([[-9,86.8],[-1,91.6],[8,94.1],[11,95.3]],1);
        row([[-6,79],[1,84],[6,85.8],[22,86.5],[28,85]],1.24);
        rail([[17,93.3],[27,93.3],[37,89],[42,85]]);
        row([[16,95],[26,95],[39,89.3],[45,83.8]],.95);
        picnic(g,4,94,red);picnic(g,29,95.7,aqua);
        cart(g,-2,89.6,.24,2);cart(g,25,93,.03,0);
        pots([[-8,85.8],[-4,82.1],[1,84.65],[6,91.12],[11,92.6],[14,87.6],[19,92.6],[23,87.46],[29.5,91.86],[33,83.5],[37,87.9],[41.5,83]]);
        flags([[-5,84.5,2.05],[5,88.1,1.82],[20,90,PI/2,6],[32,87.2,1.04]]);
    }
}
