// Independent crowd rounds. All positions are in the visitor's frame (+Z
// into the game, right hand on -X). Convert metre-accurate targets into this
// frame so a shorter guest, or one on a raised platform, still hits the mark.
import pins from "./bottle-layout.json" with {type:"json"};
import {patterns,deckY,slope} from "./drop-zone.mjs";
import {STADIUM} from "./football-pass.mjs";
const {PI,sin,cos,atan2,hypot}=Math,degrees=180/PI;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const blend=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
const add=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z];
const aim=(p,q)=>{
    const x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2];
    return [-atan2(y,hypot(x,z))*degrees,atan2(x,z)*degrees,0];
};
function line(emit,kind,p,q){
    const len=hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);
    if(len>.002)emit(kind,p,aim(p,q),[1,1,len]);
}
function arc(from,to,f,seconds){
    const p=blend(from,to,f);
    p[1]+=4.905*seconds*seconds*f*(1-f);
    return p;
}
function burst(emit,p,t,kind="glint"){
    if(t<0||t>.28)return;
    for(let i=0;i<6;i++){
        const a=i*PI/3;
        emit(kind,add(p,cos(a)*t*1.41,sin(a)*t*1.28+t*.6-3*t*t,-t*(1+.4*sin(3.42*i))),[t*720,i*32,42*i+t*320],1-t/.28);
    }
}
const rifleGames=["mallard","paper","critter","backroad"];
const motions={
    milk:["baseball","over",.71],dunk:["baseball","over",.82],dinedash:["baseball","over",.72],
    football:["football","pass",.784],basket:["baseball","under",.933],fish:["pong","under",.92],
    darts:["dart","dart",.592],griddarts:["dart","dart",.604],targetdarts:["dart","dart",.293],
    peg:["ring","ring",.86],bottle:["hoop","ring",1.01],bombsaway:["bag","under",1.18],
    axemarks:["axe","axe",.879],hoops:["basketball","basket",1.02],
    ski:["skee","roll",.95],duckpin:["ball","roll",1.84]
};

// Approach actual lanes, rather than always facing the centre divider.
export function gameSpot(id,x,z){
    const facing=z<10||z>40&&z<48?-1:1;
    const offsets={hoops:-1.36,axemarks:1.15,targetdarts:1.15,derby:-.73,
        beaver:.022,duckpin:.22,football:.12,soccerpunch:.158,griddarts:.05};
    const depth={derby:4.62,mallard:4.415,critter:4.48,paper:4.45,backroad:42.52,
        beaver:17.011,fish:16.867,bottle:16.881,ski:16.94,basket:16.97,peg:16.94,hoops:16.89,
        frogbog:42.411,bingo:57.408,football:42.42,dunk:4.72};
    return {id,x:x+(offsets[id]??0),z:depth[id]??z,yaw:facing<0?PI:0,boothX:x,facing,game:true,
        action:rifleGames.includes(id)?2:id==="soccerpunch"?4:motions[id]?1:3,
        weight:2.55,count:0};
}

function target(s,seq){
    const dx=sin(seq*2.36),dy=cos(seq*3.47);
    const x=s.boothX;
    switch(s.id){
        case "hoops":return [x-1.36,3.185,21.65];
        case "axemarks":return [x+1.15+.22*dx,1.92+.176*dy,69.106];
        case "soccerpunch":return [x+dx*2.57,1.44+.72*dy,68.36];
        case "duckpin":return [x+.13*dx,.2625,71.645];
        case "ski":return [x+.12*dx,1.604,22.017];
        case "football":return [x+dx*.44,2.053,STADIUM.targetZ];
        case "milk":return [x+.157*dx,1.452+.17*dy,-2.576];
        case "basket":return [x,1.347,23.21];
        case "dinedash":return [x+.613*Math.round(dx*4),2.174+.527*Math.round(dy*2),34.22];
        case "darts":return [x+dx*2.679,2.608+dy,-6.407];
        case "griddarts":return [x+dx*2.771,2.65+dy,33.637];
        case "targetdarts":return [x+1.15+dx*.166,1.73+.17*dy,39.717];
        case "dunk":return [x+1.33,2.219,-5.914];
        case "fish":return [x+dx*.66,.783+.12*dy,21.2+dy*.493];
        case "peg":{
            const p=pins.peg.pegs[seq%pins.peg.pegs.length];
            return [x-p.x,p.y+pins.peg.rise,21.5-pins.peg.tipZ];
        }
        case "bottle":return [x+dx*.35,.825,21.2+dy*.35];
        case "bombsaway":{
            const p=patterns[1][seq%patterns[1].length];
            return [x+p.x,deckY-slope*p.z+.053,STADIUM.z-3.55+p.z];
        }
        case "onpoint":return [x+.109*dx,1.87+.09*dy,68.038];
        case "paper":return [x+.105*dx,1.8+.108*dy,-1.161];
        case "critter":return [x+1.17,1.22,-8.156];
        case "backroad":return [x+1.42*dx,2.24+.72*dy,34.34];
        case "mallard":return [x+dx*2.4,1.91+.834*dy,-2.832];
        default:return [x,1.4,s.z+5*s.facing];
    }
}

function shot(s,t,seq,hit,emit){
    const [kind,technique,flight]=motions[s.id];
    const over=technique==="over"||technique==="pass",dart=technique==="dart",axe=technique==="axe";
    const hoop=technique==="basket",roll=technique==="roll",ring=technique==="ring";
    const pull=ease((t-.23)/.714),snap=ease((t-1.123)/.342),follow=ease((t-1.465)/.293),rest=ease((t-1.83)/.58);
    const age=t-1.465,off=sin(seq*1.835);
    let load=[-.228,1.025,.322],wind=[-.302,1.023,-.163],release=[-.227,1.157,.531],finish=[-.242,1.591,.517];
    if(over){
        load=[-.185,1.148,.331];wind=[-.411,1.56,-.108];release=[-.173,1.713,.477];finish=[.127,1.16,.437];
    }else if(dart){
        load=[-.23,1.255,.303];wind=[-.168,1.576,.191];release=[-.189,1.66,.541];finish=[-.183,1.443,.624];
    }else if(hoop){
        load=[-.012,1.058,.351];wind=[-.048,1.614,.356];release=[-.073,1.901,.386];finish=[-.082,1.787,.433];
    }else if(axe){
        load=[-.226,1.136,.334];wind=[-.312,1.737,-.017];release=[-.215,1.619,.478];finish=[.054,1.316,.477];
    }else if(roll){
        load=[-.244,1.047,.33];wind=[-.341,.85,.092];release=[-.224,.593,.406];finish=[-.163,1.066,.666];
        if(s.id==="ski"){wind=[-.326,.916,-.123];release=[-.211,1.119,.516];finish=[-.091,1.251,.593];}
    }else if(ring){
        load=[-.264,1.106,.379];wind=[-.423,1.077,.074];release=[-.178,1.328,.574];
    }
    const a=blend(blend(load,wind,pull),release,snap);
    if(!over&&!hoop&&!dart&&!axe)a[1]-=(roll?.087:.137)*sin(PI*snap);
    if(over||axe)a[1]+=.22*sin(PI*snap);
    const hand=blend(blend(a,finish,follow),load,rest);
    const palm=over||axe?-72-41*(pull-snap):dart?-111:roll?-49:-71;
    const pose={
        right:[...hand,.78,palm],lean:roll?.102+.604*(snap-rest):.063+.152*(snap-rest),
        crouch:roll?.127*(pull-rest)+.134*(snap-rest):hoop?.139*(pull-snap):.068*(pull-snap),
        twist:(over||axe?.499:.239)*(pull-snap)-.193*(snap-rest),
        shift:-.053*(pull-rest),forward:.03+.077*(snap-rest),
        look:atan2(hit[0],hit[2])*.7,pitch:hoop?.273:roll?-.142:.065
    };
    if(hoop){
        pose.left=[...add(hand,.111,.025,.013-.26*follow),.034,-93];
        pose.right=[...add(hand,-.066,-.071,-.056),.06,-88-55*pull];
    }else{
        const elbow=clamp(pull-rest);
        pose.left=[.213+.194*elbow,1.04+.151*elbow,.195+.17*(pull-snap),.15,-41];
    }
    const spin=technique==="pass"?[0,0,t*44]:[0,0,0];
    const offset=hoop?[0,0,0]:dart?[0,.019,.018]:ring?[.04,0,.068]:axe?[0,.336,.125]:[0,.021,.022];
    if(technique==="pass")offset[1]=.055;
    const from=add(release,...offset);
    const ratio=kind==="skee"?1.25:1;
    if(age<0){
        if(t<.09)return pose;
        const held=add(a,...offset);
        if(axe){
            const angle=-.402-.921*pull+1.36*snap;
            held[1]=a[1]+.328*cos(angle)-.117*sin(angle);
            held[2]=a[2]+.328*sin(angle)+.117*cos(angle);
            spin[0]=-angle*degrees;spin[1]=180;
        }else if(dart)spin[0]=-9;
        else if(ring)spin[0]=21-21*snap;
        emit(kind,held,spin,ratio*ease((t-.09)/.14));
        return pose;
    }
    const f=clamp(age/flight),after=age-flight;
    let ball=arc(from,hit,f,flight);
    if(roll){
        const lane=s.id==="ski";
        const along=clamp((f-.057)/.943);
        ball=blend(from,hit,f);
        if(lane){
            const h=1.054+.326*clamp((along-.2)/.577)+.318*ease((along-.747)*4);
            ball[1]=mix(from[1],h,ease(f*4));
        }else ball[1]=mix(from[1],hit[1],ease(f*8));
        spin[0]=age*1400;
    }else if(dart){
        const velocity=aim(ball,arc(from,hit,f+.008,flight));spin[0]=velocity[0];spin[1]=velocity[1];
    }else if(axe){
        spin[0]=3-360*f;spin[1]=180;
    }else if(ring){
        spin[1]=f*389;spin[0]=s.id==="peg"?66*f:6*sin(8*f);
    }else if(technique==="pass"){
        spin[2]=age*1640;spin[0]=5-11*(1-f);
    }else spin[0]=-f*353;
    if(after>0){
        if(hoop){
            ball[1]-=after*(3.74+4.91*after);
            if(after>.48)return pose;
        }else if(dart||axe){
            spin[0]+=sin(after*46)*6*Math.exp(-10*after);
            if(after>.88)return pose;
        }else if(s.id==="bombsaway"||ring){
            ball[2]+=after*.176;ball[1]-=after*(ring?.39:.041);
            if(after>.66)return pose;
        }else{
            const drop=technique==="pass";
            ball[0]+=off*after*.88;ball[2]+=after*(drop?6.75:-1.41);
            ball[1]+=after*(.27-4.9*after);
            if(after>.47)return pose;
        }
    }
    emit(kind,ball,spin,ratio);
    if(s.id==="darts")burst(emit,hit,after,"fleck");
    else if(!roll)burst(emit,hit,after);
    return pose;
}
const mix=(a,b,f)=>a+(b-a)*f;


function gallery(t,hit,emit){
    const lift=ease((t-.05)/.55)-ease((t-2.37)/.61);
    const fire=t-1.397,recoil=fire>=0?Math.exp(-fire*18):0;
    const raised=[-.141,1.396-.031*recoil,.357-.041*recoil];
    const c=blend([-.15,1.136,.343],raised,lift);
    const [pitch,yaw]=aim(c,hit);
    const theta=(-pitch*lift+recoil*3-18*(1-lift))/degrees;
    const phi=(yaw*lift+2.6*sin(t*4.5)*(1-lift*ease(t/1.26)))/degrees;
    const grip=(d,y)=>[c[0]+sin(phi)*(d*cos(theta)-y*sin(theta)),
        c[1]+d*sin(theta)+y*cos(theta),c[2]+cos(phi)*(d*cos(theta)-y*sin(theta))];
    emit("rifle",c,[theta*degrees,180+phi*degrees,0]);
    if(fire>=0&&fire<.095){
        const bore=grip(.69,.069);
        emit("glint",bore,[],.49);
        emit("mist",blend(bore,hit,fire/.095),[],.75);
    }
    burst(emit,hit,fire-.095);
    return {
        right:[...grip(-.098,-.041),.75,-98],left:[...grip(.157,-.023),.79,-82],
        twist:-.48,forward:.074,lean:.184*lift,shift:-.045,look:phi-.08,pitch:theta*.7,crouch:.044*lift
    };
}

function archery(t,hit,emit){
    const lift=ease(t/.56)-ease((t-2.39)/.599),draw=ease((t-.58)/1.13);
    const after=t-1.861,loose=ease(after/.093);
    const v=1.169+.311*lift;
    const bow=[.036,v,.441+.178*lift];
    const pull=[-.096,v+.071,bow[2]-.215-.328*(draw-loose)];
    const string=blend(pull,[.036,v+.061,bow[2]-.238],loose);
    emit("bow",bow);
    for(const sign of [-1,1])line(emit,"string",add(bow,0,sign*.736,-.205),string);
    if(after<0)emit("arrow",pull,aim(pull,add(bow,0,.068,0)));
    else{
        const p=arc(pull,add(hit,0,0,-.755),clamp(after/.465),.465);
        emit("arrow",p,aim(p,hit));
        burst(emit,hit,after-.465);
    }
    return {
        left:[...bow,.76,-93],right:[...blend(pull,[-.216,1.492,-.011],loose),.61,-78],
        twist:-.94*lift,lean:.035,forward:.045,look:-.033,pitch:.022
    };
}
function hammer(t,seq,frog,local,emit){
    const raise=ease((t-.128)/.714),down=ease((t-.936)/.213),back=ease((t-1.253)/.506);
    const angle=(.31+.68*raise-.91*down+.23*back);
    const hit=local(frog?0:.79,frog?.904:1.291,frog?40.947:18.385);
    const hand=[-.171,1.201+.288*raise-.373*down+.085*back,.336+.118*down-.118*back];
    const end=add(hit,0,.159,0);
    const swing=down-back;
    hand[1]=mix(hand[1],end[1],swing);
    const dx=end[0]-hand[0],dz=end[2]-hand[2];
    const length=mix(.96,Math.hypot(dx,dz)/.9,swing);
    emit("mallet",hand,[-angle*degrees,atan2(dx,dz)*degrees,0],[.96,1,length]);
    const after=t-1.135;
    burst(emit,hit,after);
    if(frog&&after>0){
        const start=local(0,.964,40),to=local(.57*sin(seq),.565,35.42);
        if(after<1.17)emit("frog",arc(start,to,after/1.17,1.17),[after*309,176,0]);
        burst(emit,to,after-1.17,"mist");
    }
    return {right:[...hand,.87,-86],left:[.157,1.16,.33,.31],forward:.097*swing,
        lean:.112+.298*swing,crouch:.168*swing,twist:.2*swing,pitch:-.265};
}
function kick(t,hit,emit){
    const wind=ease((t-.127)/.56),drive=ease((t-.749)/.34),fall=ease((t-1.238)/.602);
    const foot=blend(blend([-.155,.08,.041],[-.182,.323,-.428],wind),[-.17,.476,.657],drive);
    const after=t-.952,spot=[-.172,.165,.424];
    if(after<=0)emit("soccer",spot,[0,t*2,0],.326);
    else if(after<.833)emit("soccer",arc(spot,hit,after/.833,.833),[after*913,after*278,0],.326);
    burst(emit,hit,after-.833);
    const balance=wind-fall;
    return {rightFoot:[...blend(foot,[-.154,.076,.088],fall),.31*(wind-drive)],
        left:[.282+balance*.39,1.011+balance*.193,.097,.03],right:[-.334,1.112,-.127,.19],
        shift:.098*balance,lean:.153*balance,twist:-.28*balance,roll:.097*balance,pitch:-.29*(wind-drive)};
}

function fishing(t,seq,local,emit){
    const lower=ease((t-.45)/1.1)-ease((t-2.1)/1.273),back=ease((t-3.116)/.966);
    const hand=[-.173,1.363-.17*lower,.342];
    const angle=.561-.587*lower-.25*back,yaw=.255*sin(t+seq)+.33*back;
    emit("rod",hand,[-angle*degrees,yaw*degrees,0]);
    const tip=add(hand,1.84*sin(yaw)*cos(angle),1.84*sin(angle),1.84*cos(yaw)*cos(angle));
    const hook=[tip[0],mix(tip[1]-.59,local(0,.92,0)[1],lower),tip[2]];
    line(emit,"string",tip,hook);
    emit("hook",hook);
    if(t>2.094&&t<4.131){
        emit("duck",add(hook,0,-.332,0),[0,146+sin(t*3)*25,0],.577);
        burst(emit,hook,t-2.094,"mist");
    }
    return {right:[...hand,.82],left:[...add(hand,.012,.034,.169),.61],lean:.169,forward:.051,
        twist:.177,look:yaw*.69,pitch:angle*.347-.206};
}

export const periods={
    derby:4.7,beaver:2.08,frogbog:2.767,duckpin:4.489,luckyducks:4.688,bingo:3.983,
    broadside:3.987,onpoint:3.752,axemarks:3.578,hoops:3.86,soccerpunch:3.53,
    darts:2.663,targetdarts:2.702,griddarts:2.737
};
export function playGame(s,time,scale,height,emit){
    const period=periods[s.id]??3.29,t=time%period,seq=Math.floor(time/period)+1;
    const local=(u,y,z)=>[(s.boothX+u-s.x)*s.facing/scale,(y-height)/scale,(z-s.z)*s.facing/scale];
    const [x,y,z]=target(s,seq);
    const hit=local(x-s.boothX,y,z);
    if(motions[s.id])return shot(s,t,seq,hit,emit);
    if(rifleGames.includes(s.id))return gallery(t,hit,emit);
    switch(s.id){
        case "soccerpunch":return kick(t,hit,emit);
        case "onpoint":return archery(t,hit,emit);
        case "luckyducks":return fishing(t,seq,local,emit);
        case "beaver":case "frogbog":return hammer(t,seq,s.id==="frogbog",local,emit);
        case "derby":{
            const nozzle=local(-.73,1.455,1.07),target=local(-.73+.119*sin(3*t),1.48+.134*cos(t*4),-1.796);
            const c=local(-.73,1.44,1.695),lever=[0,.744,.509];
            line(emit,"grip",c,lever);
            line(emit,"grip",add(lever,-.202,0,0),add(lever,.202,0,0));
            if(t>.437&&t<4.108){
                line(emit,"jet",nozzle,target);
                burst(emit,target,t%.28,"mist");
            }
            return {right:[-.149,.744,.509,.896],left:[.149,.744,.509,.896],pitch:.023,lean:.216,forward:.071};
        }
        case "bingo":{
            const release=[.03,.473,.492],drop=local(0,1.192,58.8);
            const push=ease((t-.551)/.537),after=t-1.081;
            const hand=blend([-.193,.374,.205],release,push);
            if(after<0)emit("ball",hand);
            else if(after<2.77){
                const k=clamp(after/.258),v=clamp((after-.258)/1.164);
                const p=blend(blend(release,drop,k),local(.25*sin(seq),1.108,62.487),v);
                p[1]+=.259*sin(v*PI);emit("ball",p,[t*446,0,0]);
            }
            return {right:[...hand,.25,-81],left:[.226,.363,.264,.17],lean:.187+.234*push,pitch:-.254};
        }
        case "broadside":{
            const aim=local(0,1.546,60.9),dest=local(sin(seq)*2,1.41,66.55),fire=t-1.52;
            const pull=ease((t-.88)/.65)-ease((t-1.6)/.498);
            const hand=[-.189,1.24+.026*pull,.446-.129*pull];
            line(emit,"string",local(0,1.53,59.86),hand);
            if(fire>0&&fire<.915)emit("cannonball",arc(aim,dest,fire/.915,.915));
            burst(emit,aim,fire);burst(emit,dest,fire-.915,"mist");
            return {right:[...hand,.82],left:[.267,1.182,.409,.28],lean:.151-.166*pull,twist:.166*pull};
        }
        default:throw Error("Unknown guest game "+s.id);
    }
}
