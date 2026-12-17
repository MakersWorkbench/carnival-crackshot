import {onTrail} from "./park-map.mjs";

const TAU=Math.PI*2;
export function seedForest(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// Keep roots, crowns and branches outside the whole swept ride volume.
// These are deliberately conservative around the coasters' banked track.
const clearings=[
    [-62,-2.4,6,16],[-63,23,11,11],[-69,51,15,15],[-31,-40,24,11],
    [57,10.75,6,18],[60,31,9.1,9.1],[69,-12,19,14.7],
    [-32,88,7,7],[-12,92,10,10],[14,100,6.6,6.6],[39,76.6,16,5.5],
    [20,-44,31,13],[-66.5,91.5,26.5,18.5],
    [-4,30,42,42.5],[16.75,77,11,8.5],[55,49.8,17.1,9.6]
];
export function canPlant(x,z,r){
    if(onTrail(x,z,r+2.25))return false;
    return !clearings.some(([u,v,w,d])=>Math.abs(x-u)<w+r&&Math.abs(z-v)<d+r);
}

// The old grove included nearly coincident trunks and boughs across the
// turntable, wheel and swings. These deciduous groups now frame the entrances.
export const broadleaf=[
    [-73,-11],[-75,3],[-81,16],[-79,30],[-89,49],[-84,70],
    [-28,101],[-23,97],[2,104],[26,100],[36,92],[51,96],[62,84],
    [54,68],[49,63],[19,-15.8],[10,-15.8],[1,-16.5],[-8,-17],[-53.5,-18],
    [47,-21],[69,-34],[86,-32],[92,-11],[85,11],[74,17],[76,26],[80,40],
    [79,52],[70,65],[-57,-26],[-51,-52],[-14,-57]
].filter(([x,z])=>canPlant(x,z,2.7));

export function spruceGrove(){
    const rng=seedForest(42587),trees=[];
    function plant(x,z,h){
        const width=.81+rng()*.39,r=.284*h*width;
        if(!canPlant(x,z,r)||Math.hypot(x,z-26)>120)return;
        if(broadleaf.some(([u,v])=>Math.hypot(u-x,v-z)<2.05+r*.75))return;
        if(trees.some(t=>(t.x-x)**2+(t.z-z)**2<((t.radius+r)*.74)**2))return;
        trees.push({x,z,h,width,radius:r,angle:rng()*TAU,hue:rng()});
    }
    // Offset clusters leave sight lines to the lights in the valley.
    for(let i=0;i<78;i++){
        const a=i/78*TAU,r=93+22*rng(),x=Math.cos(a)*r,z=26+Math.sin(a)*r;
        const max=7+8*rng();
        for(let j=0;j<12;j++)plant(x+18*rng()-9,z+18*rng()-9,j?4+rng()*(max-4):max);
    }
    for(const [x,z] of [[-78,-20],[-82,9],[-82,33],[78,12],[80,35],
        [0,107],[25,112],[50,88],[55,69],[44,-29],[-62,-31],[-62,-57],
        [74,-38],[90,-20],[78,69],[78,56],[-97,61],[-36,105]]){
        for(let i=0;i<9;i++)plant(x+rng()*13-6.5,z+rng()*13-6.5,4+rng()*7.8);
    }
    return trees;
}
