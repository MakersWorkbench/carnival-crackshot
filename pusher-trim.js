// Printed inserts on the existing cabinet. Coordinates are in artwork pixels.
export const inks = { 3: "#00b372", 5: "#1472f9", 10: "#b331ea", 20: "#ffac05" };

function disc(g,x,y,r,color) {
    g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.fillStyle=color; g.fill();
}
function star(g,x,y,r) {
    g.beginPath();
    for (let i=0;i<10;i++) {
        const a=i*Math.PI/5-Math.PI/2, d=i%2?r*.46:r;
        g.lineTo(x+d*Math.cos(a),y+d*Math.sin(a));
    }
    g.closePath(); g.fillStyle="#ffea94"; g.fill();
    g.strokeStyle="#ad530f"; g.lineWidth=2; g.stroke();
}
export function marquee(g,w,h) {
    // Scalloped velvet curtains with bullion fringe framing the balloon bouquet.
    for (const side of [-1,1]) {
        g.save(); g.translate(side<0?0:w,0); g.scale(-side,1);
        for (let i=0;i<3;i++) {
            g.beginPath(); g.moveTo(0,320-i*46);
            g.bezierCurveTo(100,270-i*55,76,86,202-i*14,0);
            g.lineTo(0,0); g.closePath();
            g.fillStyle=["#970c32","#f5263d","#aa0f29"][i]; g.fill();
            g.strokeStyle="#ffc449"; g.lineWidth=6; g.stroke();
        }
        for (let i=0;i<5;i++) star(g,56+i*21,335-i*11, i%2?8:13);
        g.restore();
    }
    for(let i=0;i<=32;i++) {
        const a=Math.PI*i/32;
        disc(g,256+242*Math.cos(a),220-204*Math.sin(a),6,"#fff0a6");
    }
    for (let y=240;y<h-46;y+=22) for (const x of [14,w-14]) disc(g,x,y,6,"#fff0a6");
    for(let i=0;i<28;i++) {
        const a=Math.PI*i/14;
        disc(g,256+106*Math.cos(a),280+106*Math.sin(a),4,"#ffc654");
    }
}

export function sidePrint(g,w,h) {
    g.fillStyle="#100e3b"; g.fillRect(0,0,w,h);
    for(let i=0;i<36;i++) {
        g.beginPath(); g.moveTo(256,256);
        g.arc(256,256,390,i*Math.PI/18,(i+1)*Math.PI/18);
        g.fillStyle=i%2?"#1058a9":"#132665"; g.fill();
    }
    for (const [r,c] of [[149,"#7f1225"],[143,"#ffc64d"],[133,"#a90828"],[114,"#fe2840"]]) disc(g,256,256,r,c);
    star(g,256,256,109);
    for (let i=0;i<24;i++) {
        const a=Math.PI*i/12;
        disc(g,256+124*Math.cos(a),256+124*Math.sin(a),5,"#fff5bb");
    }
    for (const y of [0,h-85]) {
        g.fillStyle="#ffbd32"; g.fillRect(0,y,w,85);
        g.fillStyle="#ac0723"; g.fillRect(0,y+6,w,73);
        for(let x=0;x<w;x+=64) {
            g.fillStyle="#ffefd0"; g.fillRect(x,y+6,32,73);
        }
    }
    for(const x of [38,474]) {
        g.fillStyle="#efb031"; g.fillRect(x-32,0,64,h);
        g.fillStyle="#160c35"; g.fillRect(x-26,0,52,h);
    }
}

export function payPanel(g,w,h) {
    g.fillStyle="#101633"; g.fillRect(0,0,w,h);
    g.strokeStyle="#ffcd55"; g.lineWidth=9; g.strokeRect(5,5,w-10,h-10);
    g.textAlign="center"; g.textBaseline="middle";
    g.fillStyle="#b51228"; g.fillRect(12,12,w-24,100);
    g.font="900 50px Georgia"; g.fillStyle="#ffe6a4"; g.fillText("TICKETS",w/2,65);
    for (const [i,v] of [20,"50¢",10,5,3,1,0].entries()) {
        const y=173+i*124;
        g.fillStyle="#684d38"; g.fillRect(24,y+61,w-48,3);
        disc(g,80,y,54,"#ffe19e"); disc(g,80,y,48,"#341331");
        disc(g,80,y,43,inks[v] || (v?"#c2ccdf":"#d31a35"));
        if (!v) star(g,80,y,36);
        if (v==="50¢") {
            disc(g,80,y,46,"#69eeff"); g.fillStyle="#102454"; g.font="900 44px Arial"; g.fillText(v,80,y);
        }
        if (v===1) {
            g.fillStyle="#162048"; g.font="900 44px Arial"; g.fillText("×4",80,y);
        }
        g.fillStyle="#fff1cc"; g.font=v?"900 80px Arial":"900 42px Arial";
        g.fillText(v==="50¢" ? 10 : v || "SPIN",207,y+3);
    }
}

// A little midway panorama behind the carriage, with a dark sky along the aim rail.
export function midwayPrint(g,w,h) {
    const sky = g.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,"#100e3c"); sky.addColorStop(.48,"#223584");
    sky.addColorStop(.85,"#b33778"); sky.addColorStop(1,"#ff9650");
    g.fillStyle=sky; g.fillRect(0,0,w,h);
    for(let i=0;i<85;i++) {
        const x=(i*137)%w,y=(i*i*31+13*i)%h;
        if (y<100 || y>286) star(g,x,y,3+i%6);
    }
    const line=(x,y,u,v,color,width)=>{
        g.beginPath(); g.moveTo(x,y); g.lineTo(u,v);
        g.strokeStyle=color; g.lineWidth=width; g.stroke();
    };
    for (const s of [-1,1]) {
        g.save();
        if (s===-1) { g.translate(w,0); g.scale(-1,1); }
        // Strings of pennants hang just above the chrome rail.
        for(let i=0;i<12;i++) {
            const x=i*42, y=12+56*Math.sin(Math.PI*i/12);
            line(x,y,x+42,12+56*Math.sin(Math.PI*(i+1)/12),"#ffd68d",4);
            g.fillStyle=["#ff3643","#ffd049","#28cccd"][i%3];
            g.beginPath(); g.moveTo(x,y); g.lineTo(x+39,12+56*Math.sin(Math.PI*(i+1)/12));
            g.lineTo(x+20,y+38); g.closePath(); g.fill();
        }
        // Firework sprays and satin balloons flank the canvas roof.
        for(let i=0;i<18;i++) {
            const a=i*Math.PI/9, r=i%2?64:86;
            const x=265+Math.cos(a)*r,y=344+Math.sin(a)*r;
            line(265+Math.cos(a)*27,344+Math.sin(a)*27,x,y,i%2?"#ff8ec0":"#ffd977",4);
            disc(g,x,y,5,"#fff6a1");
        }
        for(const [x,y,c] of [[56,312,"#ff2543"],[156,332,"#11dacc"],[98,385,"#ffbc14"]]) {
            line(x,y+53,125,550,"#fbe1c1",3);
            const paint=g.createRadialGradient(x-15,y-22,2,x,y,62);
            paint.addColorStop(0,"#fff0d0"); paint.addColorStop(.32,c); paint.addColorStop(.73,c); paint.addColorStop(1,"#800c45");
            g.fillStyle=paint; g.beginPath(); g.ellipse(x,y,46,61,-.18,0,Math.PI*2); g.fill();
            disc(g,x-14,y-27,8,"#ffffff");
        }
        g.restore();
    }
    const tent=(x,y,r)=>{
        line(x,y-50,x,y+8,"#ffdc73",5);
        g.fillStyle="#ff343a"; g.beginPath(); g.moveTo(x,y-50); g.lineTo(x+54,y-36); g.lineTo(x,y-20); g.fill();
        disc(g,x,y-53,7,"#ffe386");
        const base=y+r*.64;
        g.fillStyle="#641139"; g.fillRect(x-r*.86,base,r*1.72,h-base);
        for(let i=0;i<10;i++) {
            const a=x-r+i*r/5,b=a+r/5;
            const color=i%2?"#fa233d":"#fff1b9";
            g.fillStyle=color; g.beginPath(); g.moveTo(x,y);
            g.quadraticCurveTo(x+(a-x)*.36,base-22,a,base);
            g.lineTo(b,base); g.quadraticCurveTo(x+(b-x)*.36,base-22,x,y); g.fill();
            g.fillRect(a,base,b-a+1,11);
            disc(g,(a+b)/2,base+9,r/10,color);
            disc(g,(a+b)/2,base+11,5,"#ffd343");
        }
        line(x-r,base,x+r,base,"#ffbc39",6);
        star(g,x,base-27,22);
    };
    tent(260,418,141); tent(764,418,141); tent(512,302,265);
    line(0,h-12,w,h-12,"#571130",24);
    for(let x=12;x<w;x+=26) disc(g,x,h-12,6,"#ffe482");
}
