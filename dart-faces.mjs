export const sectors=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
export const diameter=.56;
export const width=6.9,height=3.06,lineWidth=.0127;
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

// A fixed seed keeps the painted wall and score map identical for every station.
export const columns=27, rows=12, cellSize=height/rows;
const fieldWidth=columns*cellSize;
function makeWall(){
    let seed=0x3218ca;
    function shuffled(items){
        for(let i=items.length-1;i>0;i--){
            seed=(Math.imul(1664525,seed)+1013904223)>>>0;
            const j=Math.floor(seed/4294967296*(i+1));
            [items[i],items[j]]=[items[j],items[i]];
        }
        return items;
    }
    const wall=Array(columns*rows).fill(null);
    // Offset the open rows along the wall. The high squares have space for
    // low-value neighbours on all eight sides, including across band seams.
    const prizes=shuffled([...Array(26).fill(100),...Array(39).fill(50)]);
    const guarded=new Set();
    const highSites=[
        [0,[0,2,4,6,8,10,12,14,16,18,20,22,24,26]],
        [2,[0,2,4,6,8,10,12,14,16,24,26]],
        [4,[0,2,4,6,8,10,12,14,16,24,26]],
        [7,[0,2,12,14,16,24,26]],
        [9,[0,2,10,12,14,16,24,26]],
        [11,[0,2,4,6,8,10,12,14,16,18,20,22,24,26]]
    ];
    for(const [row,spots] of highSites){
        for(const col of spots){
            wall[row*columns+col]=prizes.pop();
            for(let r=Math.max(0,row-1);r<=Math.min(rows-1,row+1);r++)
                for(let c=Math.max(0,col-1);c<=Math.min(columns-1,col+1);c++)
                    guarded.add(r*columns+c);
        }
    }
    const open=shuffled(wall.flatMap((v,i)=>v===null&&!guarded.has(i)?[i]:[]));
    // Prefer cells with the fewest touching 35s. The shuffled order breaks ties.
    function touching(index){
        const c=index%columns;
        return [index-columns,index+columns,c>0?index-1:-1,c+1<columns?index+1:-1]
            .filter(i=>wall[i]===35).length;
    }
    for(let i=0;i<49;i++){
        const best=open.reduce((a,b)=>touching(a)<=touching(b)?a:b);
        wall[best]=35;open.splice(open.indexOf(best),1);
    }
    open.forEach((index,i)=>wall[index]=i%2?25:15);
    const low=shuffled(wall.flatMap((v,i)=>v===null?[i]:[]));
    low.forEach((index,i)=>wall[index]=[0,5,10][i%3]);
    return wall;
}
export const grid=makeWall();
export function gridCellAt(x,y){
    const across=x+fieldWidth/2,down=height/2-y;
    if(across<0||across>=fieldWidth||down<0||down>=height)return -1;
    const col=Math.floor(across/cellSize),row=Math.floor(down/cellSize);
    const dx=across-col*cellSize,dy=down-row*cellSize;
    if(Math.min(dx,dy,cellSize-dx,cellSize-dy)<=lineWidth/2)return -1;
    return row*columns+col;
}
export function drawGrid(ctx){
    ctx.scale(ctx.canvas.width/width,ctx.canvas.height/height);
    ctx.fillStyle="#272422";ctx.fillRect(0,0,width,height);
    ctx.translate((width-fieldWidth)/2,0);
    ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold .115px monospace";
    const colors={0:"#d8cfc0",5:"#b9cbd3",10:"#ebcd92",15:"#eea979",25:"#c7acd0",35:"#475a80",50:"#25645c",100:"#9c3f36"};
    grid.forEach((value,i)=>{
        const left=(i%columns)*cellSize,top=Math.floor(i/columns)*cellSize;
        ctx.fillStyle=colors[value];
        ctx.fillRect(left+lineWidth/2,top+lineWidth/2,cellSize-lineWidth,cellSize-lineWidth);
        ctx.fillStyle=value>=35?"#fff1d8":"#252320";
        ctx.fillText(value,left+cellSize/2,top+cellSize/2);
    });
}

export function gridPoints(x,y){return grid[gridCellAt(x,y)]??0;}

// Remove the printed face within this cell and reveal a ragged opening at the dart tip.
export function tearCell(ctx,index,x,y){
    const col=index%columns,row=Math.floor(index/columns);
    const left=col*cellSize-fieldWidth/2,top=row*cellSize-height/2;
    ctx.save();
    ctx.scale(ctx.canvas.width/width,ctx.canvas.height/height);
    ctx.translate(width/2,height/2);
    ctx.beginPath();ctx.rect(left+lineWidth/2,top+lineWidth/2,cellSize-lineWidth,cellSize-lineWidth);ctx.clip();
    ctx.fillStyle="#786951";ctx.fillRect(left,top,cellSize,cellSize);
    ctx.translate(x,-y);ctx.beginPath();
    for(let i=0;i<22;i++){
        const a=i*Math.PI/11,r=cellSize*(i%2?.16:.46+.09*Math.sin(i+index));
        const px=Math.cos(a)*r,py=Math.sin(a)*r;
        if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.closePath();ctx.fillStyle="#302921";ctx.fill();
    ctx.strokeStyle="#f0dfbe";ctx.lineWidth=.009;ctx.stroke();ctx.restore();
}
