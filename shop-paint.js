// Flat painted scenery and woven floor runners, seeded so the wear stays put.
export function brushes(c,seed){
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    function patch(fill,...v){
        c.beginPath();c.moveTo(v[0],v[1]);
        for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
        c.closePath();c.fillStyle=fill;c.fill();
    }
    function oval(color,x,y,rx,ry){
        c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fill();
    }
    function wear(w,h){
        for(let j=0;j<130;j++){
            const x=rand()*w,y=rand()*h;
            const g=c.createRadialGradient(x,y,0,x,y,7+rand()*75);
            g.addColorStop(0,"#371e0e31");g.addColorStop(1,"#2f210e00");
            c.fillStyle=g;c.fillRect(x-84,y-84,168,168);
        }
        for(let i=0;i<21000;i++){
            c.fillStyle=i%3?"#fff2b51e":"#200f0b38";
            c.fillRect(rand()*w,rand()*h,i%43===0?rand()*30:rand()*4,rand()*2);
        }
    }
    // A back-alley rug: sun-bleached, the pile flattened and faded where feet go, drink and oil stains
    // with dried rims, grime packed into the edges, scuffs and a couple of patches worn to the backing.
    function grime(w,h){
        c.fillStyle="#a39a7a2e";c.fillRect(0,0,w,h);
        const t=c.createRadialGradient(w/2,h/2,10,w/2,h/2,w*.46);
        t.addColorStop(0,"#d1c7a040");t.addColorStop(.7,"#c2b8902a");t.addColorStop(1,"#c2b89000");
        c.save();c.scale(1,h/w*1.6);c.fillStyle=t;c.fillRect(0,0,w,w/1.6);c.restore();
        // Each stain is a few overlapping blots; y is squashed because the rug stretches this canvas about
        // twice as far front to back as side to side.
        for(let j=0;j<7;j++){
            const x=rand()*w,y=rand()*h;
            for(let k=0;k<4;k++){
                const r=7+rand()*20;
                c.save();c.translate(x+(rand()-.5)*34,y+(rand()-.5)*16);c.scale(.8+rand()*.5,.42+rand()*.16);
                const g=c.createRadialGradient(0,0,0,0,0,r);
                g.addColorStop(0,"#140c0626");g.addColorStop(.82,"#140c061c");g.addColorStop(.94,"#140c0638");g.addColorStop(1,"#140c0600");
                c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fill();c.restore();
            }
        }
        for(const [x0,y0,x1,y1] of [[0,0,0,46],[0,h,0,h-46],[0,0,46,0],[w,0,w-46,0]]){
            const e=c.createLinearGradient(x0,y0,x1,y1);e.addColorStop(0,"#120b0670");e.addColorStop(1,"#120b0600");
            c.fillStyle=e;c.fillRect(0,0,w,h);
        }
        c.lineCap="round";
        for(let i=0;i<90;i++){
            const x=rand()*w,y=rand()*h,a=rand()*6.283,l=8+rand()*46;
            c.strokeStyle=i%4?"#1a110a1c":"#e8dcb018";c.lineWidth=1+rand()*1.6;
            c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke();
        }
        for(let j=0;j<4;j++){
            const x=60+rand()*(w-120),y=50+rand()*(h-100),r=6+rand()*12,v=[];
            for(let k=0;k<9;k++){const a=k*.698,q=r*(.55+rand()*.6);v.push(x+Math.cos(a)*q*1.4,y+Math.sin(a)*q);}
            patch("#6e5f45c8",...v);
            for(let k=0;k<40;k++){c.fillStyle="#8a7a5a90";c.fillRect(x+(rand()-.5)*r*3.4,y+(rand()-.5)*r*2.2,1,3+rand()*4);}
        }
    }
    return {rand,patch,oval,wear,grime};
}
export function countryside(c,w,h){
    const {rand,patch,oval,wear}=brushes(c,73);
    const sky=c.createLinearGradient(0,0,0,610);
    for(const [y,col] of [[0,"#397386"],[.45,"#85b3ad"],[.78,"#ffe0a3"],[1,"#e79456"]])sky.addColorStop(y,col);
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    oval("#ffedb4",1370,326,86,86);
    for(let j=0;j<14;j++){
        const x=rand()*w,y=50+rand()*312;
        for(let k=0;k<21;k++)oval("#ffeace51",x+rand()*304,y+rand()*32,23+rand()*73,4+rand()*17);
    }
    for(let j=0;j<4;j++){
        const edge=[],color=["#778b92","#547775","#3e6253","#9c994f"][j];
        for(let x=0;x<=w;x+=8){
            const y=407+j*69+Math.sin(x*.009+j*1.9)*51+Math.sin(x*.024+j)*16+rand()*12;
            edge.push(x,y);
            if(j===2)oval(color,x,y-rand()*17,10+rand()*16,9+rand()*25);
        }
        patch(color,...edge,w,h,0,h);
    }
    for(let i=0;i<2300;i++){
        const x=rand()*w,y=682+rand()*342;
        c.fillStyle=i%2?"#ead28957":"#4d4f2655";c.fillRect(x,y,rand()*35,rand()*4);
    }
    // Curving gravel road with two rutted tracks.
    for(let y=590;y<=1024;y++){
        const t=(y-590)/434,x=1070+167*Math.sin(t*4.6)-208*t,r=6+493*t**1.7;
        c.fillStyle="#cbac76";c.fillRect(x-r,y,2*r,1);
        for(const s of [-1,1]){
            c.fillStyle="#ac855d";c.fillRect(x+s*r*.57,y,r*.18,1);
        }
    }
    for(const [x,y,k] of [[341,652,1],[1589,613,.66]]){
        c.save();c.translate(x,y);c.scale(k,k);
        c.fillStyle="#ae4734";c.fillRect(-95,-115,200,116);
        patch("#7f3025",105,-115,196,-118,196,-6,105,1);
        patch("#b9472f",-96,-114,0,-205,107,-114);
        patch("#41444a",0,-205,107,-111,215,-116,100,-200);
        c.fillStyle="#4b3024";c.fillRect(-46,-89,92,90);
        c.strokeStyle="#f3daa5";c.lineWidth=7;c.strokeRect(-46,-89,92,90);
        c.beginPath();c.moveTo(-45,0);c.lineTo(44,-88);c.moveTo(44,0);c.lineTo(-45,-88);c.stroke();
        c.fillStyle="#c1b598";c.fillRect(-178,-177,68,174);oval("#484955",-144,-176,36,23);
        c.restore();
    }
    for(const x of [46,592,768,1480,1872,2010]){
        const y=680+rand()*91,k=.65+rand()*.75;
        patch("#513527",x-13,y,x,y-310*k,x+17,y);
        for(let i=0;i<144;i++){
            const a=rand()*6.28,r=rand()*111*k;
            oval(["#284639","#35583c","#58703d","#798540"][Math.floor(i/36)],x+Math.cos(a)*r,y-253*k+Math.sin(a)*r-i*.41,14+rand()*27,14+rand()*21);
        }
    }
    for(let x=0;x<w;x+=194){
        if(x>718&&x<1280)continue;
        c.fillStyle="#573f32";c.fillRect(x,727,17,185);
        c.fillRect(x,760,195,14);c.fillRect(x,834,195,13);
    }
    wear(w,h);
}
export function runner(id,c,w,h,colors,badge){
    const {patch,oval,wear,grime}=brushes(c,322);
    const [bg,border,ink]=colors??{
        dinedash:["#8c1b27","#f3d4aa","#241e20"],griddarts:["#163e39","#d6a95c","#121d20"],
        backroad:["#464644","#ffb425","#2b2a27"],bombsaway:["#49533c","#dfcf9a","#223443"]
    }[id];
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    for(const d of [12,31,48]){
        c.lineWidth=d===31?10:4;c.strokeStyle=border;c.strokeRect(d,d,w-2*d,h-2*d);
    }
    for(let i=0;i<26;i++){
        const x=70+i*34;
        for(const y of [66,h-66]){
            c.fillStyle=i%2?ink:border;c.fillRect(x,y-11,33,22);
        }
    }
    c.save();c.translate(w/2,h/2);
    for(const s of [-1,1]){
        for(let j=0;j<3;j++){
            c.fillStyle=border;c.fillRect(s*257-87+j*12,j*29-39,174-j*24,14);
        }
    }
    if(id==="backroad"){
        for(let j=-1;j<=1;j++){
            const x=j*108;
            patch(border,x-46,-83,x+5,-83,x+60,0,x+5,83,x-46,83,x+9,0);
        }
    }else{
        oval(border,0,0,119,119);oval(ink,0,0,108,108);
        if(badge)badge(id,c,border,ink);
        else if(id==="dinedash"){
            c.fillStyle=border;c.textAlign="center";c.font="italic bold 140px Georgia";c.fillText("O",0,48);
        }else if(id==="griddarts"){
            oval(border,0,23,48,36);
            for(const s of [-1,1]){oval(border,s*21,-34,15,22);oval(border,s*54,-16,13,18);}
        }else{
            const pts=[];for(let i=0;i<10;i++){const r=i%2?42:100;pts.push(Math.sin(i*.6283)*r,-Math.cos(i*.6283)*r);}
            patch(border,...pts);
        }
    }
    c.restore();
    c.fillStyle="#11090030";for(let j=0;j<h;j+=3)c.fillRect(0,j,w,1);
    wear(w,h);
    if(id==="griddarts")grime(w,h);
}
