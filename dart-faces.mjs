export const sectors=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
export const diameter=.56;

const step=Math.PI/10;
export function pubPoints(x,y){
    const r=Math.hypot(x,y)*450/diameter;
    if(r>170)return 0;
    if(r<=6.35)return 50;
    if(r<=15.9)return 25;
    const index=Math.floor((Math.atan2(x,y)/step+20.5))%20;
    return sectors[index]*(r>=162?2:r>=99.4&&r<=107.4?3:1);
}
export function drawPub(ctx){
    ctx.translate(512,512);ctx.scale(512/225,512/225);
    function region(r,start,end,fill){
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,start,end);ctx.closePath();
        ctx.fillStyle=fill;ctx.fill();
    }
    region(225,0,2*Math.PI,"#201f1d");
    sectors.forEach((n,i)=>{
        const angle=i*step-Math.PI/2,a=angle-step/2,b=angle+step/2;
        const single=i%2?"#e6cfaa":"#292623", multi=i%2?"#287d58":"#a92e37";
        for(const [r,fill] of [[170,multi],[162,single],[107.4,multi],[99.4,single]])region(r,a,b,fill);
        ctx.strokeStyle="#b7b5ab";ctx.lineWidth=.75;
        ctx.beginPath();ctx.moveTo(16*Math.cos(a),16*Math.sin(a));ctx.lineTo(170*Math.cos(a),170*Math.sin(a));ctx.stroke();
        ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="23px sans-serif";ctx.fillStyle="#f3eee0";
        ctx.fillText(n,196*Math.cos(angle),196*Math.sin(angle));
    });
    region(15.9,0,2*Math.PI,"#287d58");region(6.35,0,2*Math.PI,"#a92e37");
    for(const r of [6.35,15.9,99.4,107.4,162,170]){
        ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.stroke();
    }
}

