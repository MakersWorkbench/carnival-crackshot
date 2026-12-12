export const signs=["STOP","30","!","XING","STOP","55","!","XING"];
export function insideSign(j,x,y){
    const u=Math.abs(x),v=Math.abs(y);
    if(j%4===0)return Math.max(u,v)<=.2772&&u+v<=.392;
    if(j%4===1)return u<=.214&&v<=.28;
    return u+v<=.3;
}
export function roadArt(c,j){
    const type=j%4;
    c.translate(256,256);c.beginPath();
    if(type===1)c.roundRect(-182,-238,364,476,22);
    else {
        const sides=type===0?8:4;
        for(let i=0;i<sides;i++){
            const a=(i+(type===0?.5:0))*Math.PI*2/sides;
            c.lineTo(251*Math.sin(a),251*Math.cos(a));
        }
    }
    c.closePath();c.fillStyle=["#c71f1e","#f4ebcf","#ffbd09","#ffca13"][type];c.fill();
    c.strokeStyle=type===0?"white":"#211d19";c.lineWidth=13;c.stroke();
    c.fillStyle=c.strokeStyle;c.textAlign="center";c.textBaseline="middle";
    if(type===1){c.font="900 54px Arial";c.fillText("SPEED",0,-183);c.fillText("LIMIT",0,-126);}
    c.font="900 "+[133,157,198,71][type]+"px Arial";
    if(type===3){
        c.fillText("XING",0,75);c.beginPath();c.arc(12,-111,23,0,7);c.fill();
        c.lineWidth=24;c.lineCap="round";
        for(const [x,y] of [[-59,-31],[52,-46],[-43,18],[43,18]]){
            c.beginPath();c.moveTo(0,y>0?-36:-81);c.lineTo(x,y);c.stroke();
        }
    }else c.fillText(signs[j],0,type===1?48:9);
    c.beginPath();c.arc(0,0,78,0,Math.PI*2);c.lineWidth=5;c.strokeStyle="#fff5d4";c.stroke();
    c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.fillStyle="#fa4525";c.fill();c.stroke();
}
