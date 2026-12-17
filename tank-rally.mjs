import {brass as sun,iron} from "./ride-materials.js";
// A forgiving bumper track. The driver's heading is free, the rubber kerbs
// catch sideways slides. Only forward crossings through all arches count.
const {PI,sin,cos,atan2,hypot}=Math;
export const TANK="Tiny Tank Rally";
export const point=(a,r=1)=>[69+14*r*cos(a),0,-12+10*r*sin(a)];
const clamp=(v,n)=>Math.max(-n,Math.min(n,v));
export function newDriver(){return {x:55,z:-12,speed:0,yaw:0,progress:0,time:0,finished:false};}
export function drive(d,dt,throttle,steer){
    if(d.finished)return;
    d.time+=dt;
    d.speed+=(clamp(throttle,1)*6.8-d.speed)*(1-Math.exp(-dt*3.2));
    const angle=Math.atan2((d.z+12)/10,(d.x-69)/14);
    const tangent=atan2(-14*sin(angle),-10*cos(angle));
    // Follow the bend automatically. Steering changes lane without ever
    // turning the kart across the track, even with full lock held down.
    const delta=tangent+clamp(steer,1)*.52-d.yaw;
    d.yaw+=atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*12));
    let x=d.x+sin(d.yaw)*d.speed*dt,z=d.z-cos(d.yaw)*d.speed*dt;
    const u=(x-69)/14,v=(z+12)/10,r=hypot(u,v),a=atan2(v,u);
    if(Math.abs(r-1)>.125){
        [x,,z]=point(a,1+clamp(r-1,.125));
        d.speed*=Math.exp(-dt*.55);
    }
    const da=a-atan2((d.z+12)/10,(d.x-69)/14);
    d.progress+=atan2(sin(da),cos(da));
    d.x=x;d.z=z;
    d.finished=d.progress>=2*PI;
}

const cherry=[.9,.05,.035],teal=[.025,.49,.5],ivory=[1,.83,.5],ink=[.04,.025,.048];
export function circuit(g){
    const n=96;
    const at=(i,r,h)=>{const [x,,z]=point(2*PI*i/n,r);return [x,h,z];};
    for(let i=0;i<n;i++){
        const a=(r,h)=>at(i,r,h),b=(r,h)=>at(i+1,r,h);
        g.quad(a(.76,.032),b(.76,.032),b(1.24,.032),a(1.24,.032),[.14,.11,.14]);
        for(const r of [.76,1.24]){
            g.beam(a(r,.18),b(r,.18),.32,i%2?ivory:cherry);
            if(i%3===0)g.lamp(a(r,.42),sun,i/24,.105);
        }
        if(i%4===0){
            g.quad(a(.94,.05),a(1.06,.05),b(1,.05),b(1,.05),sun);
        }
        if(i%24===0){
            for(const r of [.76,1.24]){
                g.beam(a(r,.2),a(r,3.3),.2,teal);
                for(let j=1;j<=6;j++)g.lamp(a(r,.5*j),sun,j/6,.14);
            }
            for(let j=0;j<12;j++){
                const r=.76+j*.04;
                g.beam(a(r,3.35),a(r+.04,3.35),.45,j%2?ink:ivory);
                if(i===48)g.quad(a(r,.055),a(r+.04,.055),b(r+.04,.055),b(r,.055),j%2?ink:ivory);
            }
        }
    }
    // A little striped tent and pennants on the centre island.
    for(let i=0;i<16;i++){
        const p=(j,h)=>[69+4*cos(j*PI/8),h,-12+4*sin(j*PI/8)];
        g.quad(p(i,0),p(i,2.1),p(i+1,2.1),p(i+1,0),i%2?teal:ivory);
        g.quad(p(i,2.1),p(i+1,2.1),[69,4,-12],[69,4,-12],i%2?cherry:ivory);
        g.lamp(p(i,2.17),sun,i/4,.14);
    }
    g.box([69,4.7,-12],.06,1.6,.06,ivory);
    g.quad([69,5.6,-12],[71,5.1,-12],[69,4.7,-12],[69,4.7,-12],cherry);
}

// Enamel fairground toy with chunky treads, a padded hatch and a squeeze horn.
export function tank(g,index){
    const body=[teal,cherry,sun][index];
    // A bulbous stamped-metal nose, two bumper rails and a gold racing stripe.
    const nose=(u,a,b)=>[a,b+.58,u];
    g.lathe(nose,[[-1.055,0,0],[-1.02,.37,.191],[-.91,.558,.26],[-.57,.64,.31],
        [.66,.638,.31],[.92,.557,.24],[.985,0,0]],body,20);
    g.box([0,.52,0],1.22,.59,1.58,body);
    g.box([0,.876,-.681],.26,.036,.39,ivory);
    g.box([0,.897,-.681],.108,.014,.39,cherry);
    g.box([0,.31,-.973],1.44,.115,.127,ink);
    g.box([0,.4,-.973],1.28,.045,.089,sun);
    for(let i=-3;i<=3;i++)g.box([i*.059,.572,-1.042],.028,.19,.04,ink);
    g.box([0,.78,0],1.28,.07,1.74,sun);
    for(const s of [-1,1]){
        g.box([s*.65,.31,0],.32,.56,1.66,ink);
        g.box([s*.65,.697,0],.423,.089,1.78,body);
        for(const z of [-.88,.88]){
            g.beam([s*.65,.697,z],[s*.65,.55,z*1.14],.09,body,.42);
            g.ball([s*.65,.695,z],.05,.05,.05,sun,8);
        }
        for(let i=-3;i<=3;i++){
            g.box([s*.65,.31,i*.246],.37,.6,.095,[.1,.08,.105]);
            if(i%2!==0){
                const hub=(u,a,b)=>[s*u,.31+a,i*.21+b];
                g.lathe(hub,[[.824,.189],[.851,.194],[.873,.164],[.878,0]],body,16);
                g.lathe(hub,[[.878,.102],[.884,.091],[.887,0]],sun,14);
                g.ball([s*.89,.31,i*.21],.021,.045,.045,ink,8);
            }
        }
        g.box([s*.52,.96,.08],.2,.35,1.12,body);
        g.box([s*.52,1.14,.08],.21,.06,1.14,ink);
        g.ball([s*.385,.627,-.928],.168,.168,.143,ink);
        g.ball([s*.385,.627,-.985],.135,.135,.11,sun);
        g.lamp([s*.385,.627,-1.041],ivory,.1,.116);
        g.ball([s*.39,.64,.907],.108,.108,.096,cherry);
        for(let j=0;j<5;j++)g.ball([s*.624,.95,j*.187-.32],.023,.024,.024,sun,6);
        g.box([s*.32,1.08,-.51],.05,.38,.05,iron);
        g.lathe((u,x,y)=>[x+s*.32,1.27+y,u],[[-.67,0],[-.65,.052],[-.38,.05],[-.363,0]],ink);
        for(let i=0;i<5;i++)g.lathe((u,x,y)=>[x+s*.32,1.27+y,u],[[i*.041-.619,.054],[i*.041-.604,.054]],i===0?sun:[.11,.061,.052]);
        g.ball([s*.32,1.27,-.368],.036,.036,.016,cherry,8);
    }
    g.box([0,1,-.42],1,.42,.29,body);
    g.box([0,1,.62],1,.42,.28,body);
    // Twin cream dial faces and curved trumpet, no weapon or firing input.
    for(const s of [-1,1]){
        const face=(u,x,y)=>[s*.116+x,1.151+y,u];
        g.lathe(face,[[-.374,.112],[-.255,.115],[-.244,.101],[-.244,0]],ink,20);
        g.lathe(face,[[-.241,.092],[-.24,0]],ivory,20);
        for(let i=0;i<9;i++){
            const a=i*.51-.45;
            g.beam(face(-.235,.066*cos(a),.066*sin(a)),face(-.235,.082*cos(a),.082*sin(a)),.007,ink);
        }
        g.beam(face(-.233,0,0),face(-.233,s*.043,.055),.012,cherry);
        g.ball(face(-.225,0,0),.015,.015,.006,ink,8);
    }
    g.box([.405,1.17,-.69],.048,.25,.056,iron);
    const horn=(u,x,y)=>[.405+x,1.253+y,u];
    g.lathe(horn,[[-1.012,.122],[-.989,.127],[-.944,.074],[-.858,.033],[-.66,.038]],sun,16);
    g.lathe(horn,[[-1.015,.113],[-.97,.052],[-.942,0]],ink);
    g.ball(horn(-.618,0,0),.075,.075,.102,cherry,12);
    g.box([-.57,1.55,.62],.035,1.66,.035,ivory);
    g.quad([-.57,2.4,.62],[-.57,2.1,.62],[-.57,2.22,1.32],[-.57,2.22,1.32],sun);
    if(index){
        // Smiling tin pilot with aviator goggles, integrated into the kart.
        g.ball([0,1.22,0],.29,.34,.207,ivory);
        g.ball([0,1.596,0],.204,.215,.21,[.864,.429,.186]);
        g.ball([0,1.685,.018],.237,.193,.24,body,16);
        g.ball([0,1.689,-.114],.259,.044,.192,sun);
        for(const s of [-1,1]){
            g.ball([s*.218,1.56,0],.055,.111,.091,ink);
            g.ball([s*.089,1.586,-.19],.105,.084,.058,ink);
            g.ball([s*.089,1.586,-.207],.085,.067,.053,[.054,.29,.45]);
            g.ball([s*.089-.029,1.606,-.255],.018,.012,.009,ivory);
            g.beam([s*.216,1.31,0],[s*.32,1.24,-.4],.121,ivory);
        }
    }
}
