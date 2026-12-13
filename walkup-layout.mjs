import { FROG_X, PUB_X } from "./football-pass.mjs";
import bottle from "./bottle-layout.json" with {type:"json"};
import fish from "./fish-layout.json" with {type:"json"};

// Positions are on the plank decks, inside the timber kerbs and clear of the straw.
const mat=(x,z,yaw,bg,thread,ink,width=6.87,depth=2.35)=>({x,z,yaw,width,depth,colors:[bg,thread,ink]});
const north=(x,bg,thread,ink,width=6.12)=>mat(x-5,4.99,0,bg,thread,ink,width,1.96);
const south=(x,bg,thread,ink,width=6.6)=>mat(x,16.24,180,bg,thread,ink,width,2.24);
export const entrances={
    dunk:mat(31.5,5,0,"#9d1e33","#ffdf89","#162749",9.7,1.96),
    critter:north(-36.3,"#345238","#e9bb72","#46291d"),
    darts:north(-24,"#28568a","#ffdb87","#993449",5.98),
    derby:north(-12,"#155b6a","#ffa275","#492440"),
    mallard:north(0,"#124d40","#f2ca78","#792625"),
    paper:north(11.9,"#922839","#fee3aa","#202e49"),
    milk:north(24,"#1c7371","#ffebc2","#ab3032",6.78),
    beaver:south(-40.7,"#6b3726","#edb576","#203f32",6.04),
    peg:south(-30.2,"#522844","#f9ca6c","#1e5051",5.96),
    hoops:south(-7.1,"#49276f","#ffab45","#1b1334",4.87),
    ski:south(6.5,"#2e536f","#e9e9d6","#8c3034",4.93),
    basket:south(17.65,"#824226","#edc276","#343c22"),
    frogbog:mat(FROG_X,43.02,0,"#315931","#ecd16e","#153936"),
    targetdarts:mat(PUB_X,43.02,0,"#104638","#f3cc82","#78242b"),
    football:mat(30.2,43.02,0,"#1d365b","#eeb950","#683021",5.34),
    luckyducks:mat(32.2,56.81,180,"#10605b","#ffe4a0","#98381c"),
    onpoint:mat(16.75,56.81,180,"#752238","#fcd886","#123b28",5.06),
    axemarks:mat(-39.9,56.81,180,"#8e3226","#f5cc84","#1f392e"),
    soccerpunch:mat(-29.6,56.81,180,"#216342","#ffeabd","#182e45"),
    duckpin:mat(-19.3,56.81,180,"#156275","#f9df9b","#962b36"),
    bingo:mat(1.3,56.81,180,"#642244","#ffe58b","#167575",8.6),
    broadside:mat(-9,56.81,180,"#182f4a","#ecc17c","#792e2b")
};
export const stairs={
    fish:{...fish.platform,x:-17.65},
    bottle:{x:30.2+bottle.platformX,front:3.98,width:bottle.platformWidth,steps:bottle.steps,
        rise:bottle.rise,tread:bottle.tread,landingDepth:bottle.landingDepth}
};
